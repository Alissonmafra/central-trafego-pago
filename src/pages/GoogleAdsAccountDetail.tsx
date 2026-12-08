import { useMemo, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { getGoogleAdsAccountHealth, getGoogleCampaignDaily, getGoogleCampaignsPeriodSummary } from '@/lib/api'
import { GOOGLE_CAMPAIGN_TAGS, GOOGLE_CAMPAIGN_TAG_LABEL, GOOGLE_CAMPAIGN_TAG_CLASS } from '@/lib/googleAds/campaignTags'
import { campaignStatusLabel } from '@/lib/googleAds/labels'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import type { GoogleCampaignTag } from '@/types'
import { formatMetricValue, METRICS } from '@/lib/metrics'
import { AdSituationBadge } from '@/components/AdSituationBadge'
import { StatusBadge, StatusReasons } from '@/components/StatusBadge'
import { GoogleResult } from '@/components/googleAds/GoogleResult'
import { GOOGLE_SITUATION } from '@/lib/googleAds/situation'
import { MetricCard } from '@/components/MetricCard'
import { formatRelativeTime, previousPeriod, resolvePreset, type DateRange, type PeriodPreset } from '@/lib/period'
import { PeriodPicker } from '@/components/PeriodPicker'
import {
  biddingStrategyLabel,
  campaignSubtypeLabel,
  campaignTypeLabel,
  classifyCampaignObjective,
  classifyCampaignType,
  type GoogleCampaignType,
} from '@/lib/googleAds/classifier'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Skeleton } from '@/components/ui/skeleton'
import { GoogleAdGroupsTab } from '@/components/googleAds/GoogleAdGroupsTab'
import { GoogleKeywordsTab } from '@/components/googleAds/GoogleKeywordsTab'
import { GoogleSearchTermsTab } from '@/components/googleAds/GoogleSearchTermsTab'
import { GoogleAdsTab } from '@/components/googleAds/GoogleAdsTab'
import { GoogleSegmentsTab } from '@/components/googleAds/GoogleSegmentsTab'
import { GoogleYoutubeTab } from '@/components/googleAds/GoogleYoutubeTab'
import { GoogleShoppingTab } from '@/components/googleAds/GoogleShoppingTab'
import { GooglePMaxTab } from '@/components/googleAds/GooglePMaxTab'
import { GoogleFinancialTab } from '@/components/googleAds/GoogleFinancialTab'
import { GoogleChangeHistoryTab } from '@/components/googleAds/GoogleChangeHistoryTab'
import { GoogleDiagnosticoTab } from '@/components/googleAds/GoogleDiagnosticoTab'
import { RecommendationSection } from '@/components/RecommendationSection'
import type { GoogleCampaignDailyRow, GoogleCampaignPeriodSummary } from '@/types'

interface CampaignAgg {
  campaign_id: number
  campaign_name: string
  status: string | null
  channelType: GoogleCampaignType
  bidding_strategy_type: string | null
  budget_amount: number | null
  budget_type: string | null
  spend: number
  impressions: number
  clicks: number
  conversions: number
  conversions_value: number
  // médias ponderadas por impressão — participação de impressão só existe pra Search
  search_top_impression_share: number | null
  search_absolute_top_impression_share: number | null
  search_rank_lost_top_impression_share: number | null
  search_budget_lost_top_impression_share: number | null
  tag: GoogleCampaignTag
  // Display — só se aplica a campanhas DISPLAY
  content_impression_share: number | null
  content_rank_lost_impression_share: number | null
  content_budget_lost_impression_share: number | null
  // vídeo — só se aplica a campanhas VIDEO
  unique_users: number | null
  avg_impression_frequency: number | null
  active_view_cpm: number | null
  engagements: number
  video_quartile_p25_rate: number | null
  video_quartile_p50_rate: number | null
  video_quartile_p75_rate: number | null
  video_quartile_p100_rate: number | null
}

function aggregateByCampaign(rows: GoogleCampaignDailyRow[]): CampaignAgg[] {
  const map = new Map<number, CampaignAgg & { _isImprWeight: number; _videoImprWeight: number }>()
  for (const r of rows) {
    const cur =
      map.get(r.campaign_id) ??
      ({
        campaign_id: r.campaign_id,
        campaign_name: r.campaign_name,
        status: r.status,
        channelType: classifyCampaignType(r.advertising_channel_type),
        bidding_strategy_type: r.bidding_strategy_type,
        budget_amount: r.budget_amount,
        budget_type: r.budget_type,
        tag: r.tag,
        spend: 0,
        impressions: 0,
        clicks: 0,
        conversions: 0,
        conversions_value: 0,
        search_top_impression_share: 0,
        search_absolute_top_impression_share: 0,
        search_rank_lost_top_impression_share: 0,
        search_budget_lost_top_impression_share: 0,
        content_impression_share: 0,
        content_rank_lost_impression_share: 0,
        content_budget_lost_impression_share: 0,
        unique_users: null,
        avg_impression_frequency: 0,
        active_view_cpm: 0,
        engagements: 0,
        video_quartile_p25_rate: 0,
        video_quartile_p50_rate: 0,
        video_quartile_p75_rate: 0,
        video_quartile_p100_rate: 0,
        _isImprWeight: 0,
        _videoImprWeight: 0,
      } satisfies CampaignAgg & { _isImprWeight: number; _videoImprWeight: number })
    cur.spend += Number(r.spend) || 0
    cur.impressions += Number(r.impressions) || 0
    cur.clicks += Number(r.clicks) || 0
    cur.conversions += Number(r.conversions) || 0
    cur.conversions_value += Number(r.conversions_value) || 0
    cur.engagements += Number(r.engagements) || 0
    // campos que não variam por dia — pega o valor mais recente não nulo
    if (r.bidding_strategy_type) cur.bidding_strategy_type = r.bidding_strategy_type
    if (r.budget_amount != null) cur.budget_amount = r.budget_amount
    if (r.budget_type) cur.budget_type = r.budget_type
    if (r.tag) cur.tag = r.tag
    if (r.unique_users != null) cur.unique_users = (cur.unique_users ?? 0) + r.unique_users
    const w = Number(r.impressions) || 0
    if (w > 0) {
      cur.search_top_impression_share = (cur.search_top_impression_share ?? 0) + (r.search_top_impression_share ?? 0) * w
      cur.search_absolute_top_impression_share =
        (cur.search_absolute_top_impression_share ?? 0) + (r.search_absolute_top_impression_share ?? 0) * w
      cur.search_rank_lost_top_impression_share =
        (cur.search_rank_lost_top_impression_share ?? 0) + (r.search_rank_lost_top_impression_share ?? 0) * w
      cur.search_budget_lost_top_impression_share =
        (cur.search_budget_lost_top_impression_share ?? 0) + (r.search_budget_lost_top_impression_share ?? 0) * w
      cur.content_impression_share = (cur.content_impression_share ?? 0) + (r.content_impression_share ?? 0) * w
      cur.content_rank_lost_impression_share = (cur.content_rank_lost_impression_share ?? 0) + (r.content_rank_lost_impression_share ?? 0) * w
      cur.content_budget_lost_impression_share =
        (cur.content_budget_lost_impression_share ?? 0) + (r.content_budget_lost_impression_share ?? 0) * w
      cur._isImprWeight += w
      cur.avg_impression_frequency = (cur.avg_impression_frequency ?? 0) + (r.avg_impression_frequency ?? 0) * w
      cur.active_view_cpm = (cur.active_view_cpm ?? 0) + (r.active_view_cpm ?? 0) * w
      cur.video_quartile_p25_rate = (cur.video_quartile_p25_rate ?? 0) + (r.video_quartile_p25_rate ?? 0) * w
      cur.video_quartile_p50_rate = (cur.video_quartile_p50_rate ?? 0) + (r.video_quartile_p50_rate ?? 0) * w
      cur.video_quartile_p75_rate = (cur.video_quartile_p75_rate ?? 0) + (r.video_quartile_p75_rate ?? 0) * w
      cur.video_quartile_p100_rate = (cur.video_quartile_p100_rate ?? 0) + (r.video_quartile_p100_rate ?? 0) * w
      cur._videoImprWeight += w
    }
    map.set(r.campaign_id, cur)
  }
  return [...map.values()]
    .map((c) => ({
      ...c,
      search_top_impression_share: c._isImprWeight > 0 ? c.search_top_impression_share! / c._isImprWeight : null,
      search_absolute_top_impression_share: c._isImprWeight > 0 ? c.search_absolute_top_impression_share! / c._isImprWeight : null,
      search_rank_lost_top_impression_share: c._isImprWeight > 0 ? c.search_rank_lost_top_impression_share! / c._isImprWeight : null,
      search_budget_lost_top_impression_share: c._isImprWeight > 0 ? c.search_budget_lost_top_impression_share! / c._isImprWeight : null,
      content_impression_share: c._isImprWeight > 0 ? c.content_impression_share! / c._isImprWeight : null,
      content_rank_lost_impression_share: c._isImprWeight > 0 ? c.content_rank_lost_impression_share! / c._isImprWeight : null,
      content_budget_lost_impression_share: c._isImprWeight > 0 ? c.content_budget_lost_impression_share! / c._isImprWeight : null,
      avg_impression_frequency: c._videoImprWeight > 0 ? c.avg_impression_frequency! / c._videoImprWeight : null,
      active_view_cpm: c._videoImprWeight > 0 ? c.active_view_cpm! / c._videoImprWeight : null,
      video_quartile_p25_rate: c._videoImprWeight > 0 ? c.video_quartile_p25_rate! / c._videoImprWeight : null,
      video_quartile_p50_rate: c._videoImprWeight > 0 ? c.video_quartile_p50_rate! / c._videoImprWeight : null,
      video_quartile_p75_rate: c._videoImprWeight > 0 ? c.video_quartile_p75_rate! / c._videoImprWeight : null,
      video_quartile_p100_rate: c._videoImprWeight > 0 ? c.video_quartile_p100_rate! / c._videoImprWeight : null,
    }))
    .sort((a, b) => b.spend - a.spend)
}

function sumTotals(rows: GoogleCampaignDailyRow[]) {
  return rows.reduce(
    (acc, r) => {
      acc.spend += Number(r.spend) || 0
      acc.clicks += Number(r.clicks) || 0
      acc.impressions += Number(r.impressions) || 0
      acc.conversions += Number(r.conversions) || 0
      acc.conversions_value += Number(r.conversions_value) || 0
      return acc
    },
    { spend: 0, clicks: 0, impressions: 0, conversions: 0, conversions_value: 0 },
  )
}

export default function GoogleAdsAccountDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const accountId = Number(id)

  const [preset, setPreset] = useState<PeriodPreset>('last7')
  const [customRange, setCustomRange] = useState<DateRange>()
  const [compare, setCompare] = useState(false)
  const [selectedAdGroupId, setSelectedAdGroupId] = useState<number | null>(null)
  // filtro de tag — nunca filtra linhas, só troca quais colunas extras aparecem (mesmo
  // mecanismo corrigido do Meta). Compartilhado entre Visão Geral, Grupos e Anúncios.
  const [tagFilter, setTagFilter] = useState<'all' | NonNullable<GoogleCampaignTag>>('all')
  const period = resolvePreset(preset, customRange)
  const prevPeriod = previousPeriod(period)

  const accountQuery = useQuery({
    queryKey: ['google-ads-account-health', accountId],
    queryFn: () => getGoogleAdsAccountHealth(accountId),
    enabled: Number.isFinite(accountId),
  })
  const account = accountQuery.data?.[0]

  const dailyQuery = useQuery({
    queryKey: ['google-campaign-daily', accountId, period.start, period.end],
    queryFn: () => getGoogleCampaignDaily(accountId, period.start, period.end),
    enabled: Number.isFinite(accountId),
  })

  const summaryQuery = useQuery({
    queryKey: ['google-campaigns-period-summary', period.start, period.end],
    queryFn: () => getGoogleCampaignsPeriodSummary(period.start, period.end),
  })
  const summary = useMemo(() => new Map((summaryQuery.data ?? []).map((c) => [c.campaign_id, c])), [summaryQuery.data])

  const prevDailyQuery = useQuery({
    queryKey: ['google-campaign-daily', accountId, prevPeriod.start, prevPeriod.end],
    queryFn: () => getGoogleCampaignDaily(accountId, prevPeriod.start, prevPeriod.end),
    enabled: Number.isFinite(accountId) && compare,
  })

  const campaigns = useMemo(() => aggregateByCampaign(dailyQuery.data ?? []), [dailyQuery.data])
  const videoCampaigns = useMemo(() => campaigns.filter((c) => c.channelType === 'VIDEO'), [campaigns])
  const shoppingCampaigns = useMemo(() => campaigns.filter((c) => c.channelType === 'SHOPPING'), [campaigns])
  const pmaxCampaigns = useMemo(() => campaigns.filter((c) => c.channelType === 'PERFORMANCE_MAX'), [campaigns])

  const totals = useMemo(() => sumTotals(dailyQuery.data ?? []), [dailyQuery.data])
  const prevTotals = useMemo(() => sumTotals(prevDailyQuery.data ?? []), [prevDailyQuery.data])

  const ctr = totals.impressions > 0 ? (totals.clicks / totals.impressions) * 100 : null
  const prevCtr = prevTotals.impressions > 0 ? (prevTotals.clicks / prevTotals.impressions) * 100 : null
  const cpc = totals.clicks > 0 ? totals.spend / totals.clicks : null
  const prevCpc = prevTotals.clicks > 0 ? prevTotals.spend / prevTotals.clicks : null
  const cpm = totals.impressions > 0 ? (totals.spend / totals.impressions) * 1000 : null
  const prevCpm = prevTotals.impressions > 0 ? (prevTotals.spend / prevTotals.impressions) * 1000 : null
  const costPerConversion = totals.conversions > 0 ? totals.spend / totals.conversions : null
  const prevCostPerConversion = prevTotals.conversions > 0 ? prevTotals.spend / prevTotals.conversions : null
  const hasConversionValue = totals.conversions_value > 0 || prevTotals.conversions_value > 0
  const roas = hasConversionValue && totals.spend > 0 ? totals.conversions_value / totals.spend : null
  const prevRoas = hasConversionValue && prevTotals.spend > 0 ? prevTotals.conversions_value / prevTotals.spend : null

  return (
    <AppShell
      title={account?.account_name ?? 'Conta Google Ads'}
      subtitle={account ? `Customer ID ${account.customer_id} · MCC AGENCIA ADS` : undefined}
    >
      <Button variant="ghost" size="sm" className="mb-4 -ml-2" onClick={() => navigate('/google-ads')}>
        <ArrowLeft className="mr-1 size-4" /> Voltar
      </Button>

      {accountQuery.isLoading ? (
        <Skeleton className="mb-6 h-16 w-full rounded-lg" />
      ) : account ? (
        <div className="mb-6 flex flex-wrap items-center gap-3 rounded-lg border bg-card p-4 text-sm">
          <div>
            <StatusBadge status={account.health} />
            <StatusReasons reasons={account.status_reasons} />
          </div>
          <span className="text-muted-foreground">
            {account.campanhas_ativas} campanha(s), {account.grupos_ativos} grupo(s) e {account.anuncios_ativos} anúncio(s) ativos
          </span>
          <span className="text-muted-foreground">Moeda: {account.currency ?? '—'}</span>
          <span className="text-muted-foreground">
            Última sincronização: {account.last_synced_at ? formatRelativeTime(account.last_synced_at) : 'nunca'}
          </span>
        </div>
      ) : (
        <p className="mb-6 text-sm text-muted-foreground">Conta não encontrada.</p>
      )}

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <PeriodPicker
          value={preset}
          onChange={setPreset}
          showCompare
          compare={compare}
          onCompareChange={setCompare}
          customRange={customRange}
          onCustomRangeChange={setCustomRange}
        />
        <Select value={tagFilter} onValueChange={(v) => setTagFilter((v as typeof tagFilter) ?? 'all')}>
          <SelectTrigger className="w-56">
            <SelectValue>
              {(v: string) => (v === 'all' ? 'Colunas padrão' : GOOGLE_CAMPAIGN_TAG_LABEL[v as NonNullable<GoogleCampaignTag>])}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Colunas padrão</SelectItem>
            {GOOGLE_CAMPAIGN_TAGS.map((t) => (
              <SelectItem key={t} value={t}>
                {GOOGLE_CAMPAIGN_TAG_LABEL[t]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {account?.latest_recommendation && (
        <div className="mb-6 rounded-lg border border-indigo-200 bg-indigo-50 p-4 text-sm text-indigo-950">
          <div className="mb-2 text-xs font-semibold text-indigo-700">
            🤖 Última análise da IA {account.latest_recommendation_date ? `(${account.latest_recommendation_date})` : ''}
          </div>
          <div>
            <p className="mb-0.5 text-[11px] font-semibold uppercase tracking-wide text-indigo-500">Resumo executivo</p>
            <p>{account.latest_recommendation}</p>
          </div>
          {Array.isArray(account.latest_recommendation_items) ? (
            // formato antigo (antes da Fase G) — lista simples, sem seções
            account.latest_recommendation_items.length > 0 && (
              <ul className="mt-3 list-disc space-y-1 pl-5">
                {account.latest_recommendation_items.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            )
          ) : (
            account.latest_recommendation_items && (
              <div className="mt-3 space-y-3">
                <RecommendationSection title="Melhores resultados" items={account.latest_recommendation_items.melhores_resultados} />
                <RecommendationSection title="Pontos de atenção" items={account.latest_recommendation_items.pontos_atencao} />
                <RecommendationSection title="Oportunidades" items={account.latest_recommendation_items.oportunidades} />
                <RecommendationSection title="Prioridades" items={account.latest_recommendation_items.prioridades} ordered />
              </div>
            )
          )}
        </div>
      )}

      <Tabs defaultValue="geral">
        <TabsList className="mb-4 flex-wrap">
          <TabsTrigger value="geral">Visão Geral</TabsTrigger>
          <TabsTrigger value="diagnostico">Diagnóstico</TabsTrigger>
          <TabsTrigger value="grupos">Grupos de anúncios</TabsTrigger>
          <TabsTrigger value="palavras">Palavras-chave</TabsTrigger>
          <TabsTrigger value="termos">Termos de pesquisa</TabsTrigger>
          <TabsTrigger value="anuncios">Anúncios</TabsTrigger>
          <TabsTrigger value="segmentos">Segmentação</TabsTrigger>
          {videoCampaigns.length > 0 && <TabsTrigger value="youtube">YouTube</TabsTrigger>}
          {shoppingCampaigns.length > 0 && <TabsTrigger value="shopping">Shopping</TabsTrigger>}
          {pmaxCampaigns.length > 0 && <TabsTrigger value="pmax">Performance Max</TabsTrigger>}
          <TabsTrigger value="financeiro">Financeiro</TabsTrigger>
          <TabsTrigger value="historico">Histórico de Otimizações</TabsTrigger>
        </TabsList>

        <TabsContent value="geral">
          <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
            <MetricCard definition={METRICS.spend} value={totals.spend} previousValue={prevTotals.spend} currency={account?.currency ?? undefined} showComparison={compare} />
            <MetricCard definition={METRICS.clicks} value={totals.clicks} previousValue={prevTotals.clicks} showComparison={compare} />
            <MetricCard definition={METRICS.ctr} value={ctr} previousValue={prevCtr} showComparison={compare} />
            <MetricCard definition={METRICS.cpc} value={cpc} previousValue={prevCpc} currency={account?.currency ?? undefined} showComparison={compare} />
            <MetricCard definition={METRICS.cpm} value={cpm} previousValue={prevCpm} currency={account?.currency ?? undefined} showComparison={compare} />
            <MetricCard
              definition={METRICS.google_conversions}
              value={totals.conversions}
              previousValue={prevTotals.conversions}
              showComparison={compare}
            />
            <MetricCard
              definition={METRICS.google_cost_per_conversion}
              value={costPerConversion}
              previousValue={prevCostPerConversion}
              currency={account?.currency ?? undefined}
              showComparison={compare}
            />
            {hasConversionValue && (
              <>
                <MetricCard
                  definition={METRICS.google_conversions_value}
                  value={totals.conversions_value}
                  previousValue={prevTotals.conversions_value}
                  currency={account?.currency ?? undefined}
                  showComparison={compare}
                />
                <MetricCard definition={METRICS.google_roas} value={roas} previousValue={prevRoas} showComparison={compare} />
              </>
            )}
          </div>

          <CampaignsTable summary={summary} rows={campaigns} currency={account?.currency ?? undefined} isLoading={dailyQuery.isLoading} tagFilter={tagFilter} />

          {!dailyQuery.isLoading && campaigns.length === 0 && (
            <p className="py-12 text-center text-sm text-muted-foreground">Sem campanhas com dados nesse período.</p>
          )}
        </TabsContent>

        <TabsContent value="diagnostico">
          <GoogleDiagnosticoTab accountId={accountId} start={period.start} end={period.end} currency={account?.currency ?? undefined} />
        </TabsContent>

        <TabsContent value="grupos">
          <GoogleAdGroupsTab
            accountId={accountId}
            start={period.start}
            end={period.end}
            currency={account?.currency ?? undefined}
            selectedAdGroupId={selectedAdGroupId}
            onSelectAdGroup={setSelectedAdGroupId}
            tagFilter={tagFilter}
          />
        </TabsContent>

        <TabsContent value="palavras">
          <GoogleKeywordsTab
            accountId={accountId}
            start={period.start}
            end={period.end}
            currency={account?.currency ?? undefined}
            adGroupId={selectedAdGroupId}
          />
        </TabsContent>

        <TabsContent value="termos">
          <GoogleSearchTermsTab
            accountId={accountId}
            start={period.start}
            end={period.end}
            currency={account?.currency ?? undefined}
            adGroupId={selectedAdGroupId}
          />
        </TabsContent>

        <TabsContent value="anuncios">
          <GoogleAdsTab
            accountId={accountId}
            start={period.start}
            end={period.end}
            currency={account?.currency ?? undefined}
            adGroupId={selectedAdGroupId}
            tagFilter={tagFilter}
          />
        </TabsContent>

        <TabsContent value="segmentos">
          <GoogleSegmentsTab accountId={accountId} start={period.start} end={period.end} currency={account?.currency ?? undefined} />
        </TabsContent>

        {videoCampaigns.length > 0 && (
          <TabsContent value="youtube">
            <GoogleYoutubeTab accountId={accountId} start={period.start} end={period.end} currency={account?.currency ?? undefined} />
          </TabsContent>
        )}

        {shoppingCampaigns.length > 0 && (
          <TabsContent value="shopping">
            <GoogleShoppingTab accountId={accountId} start={period.start} end={period.end} currency={account?.currency ?? undefined} />
          </TabsContent>
        )}

        {pmaxCampaigns.length > 0 && (
          <TabsContent value="pmax">
            <GooglePMaxTab accountId={accountId} />
          </TabsContent>
        )}

        <TabsContent value="financeiro">
          <GoogleFinancialTab accountId={accountId} />
        </TabsContent>

        <TabsContent value="historico">
          <GoogleChangeHistoryTab accountId={accountId} />
        </TabsContent>
      </Tabs>
    </AppShell>
  )
}

/**
 * Tabela única de campanhas — mostra SEMPRE todas as campanhas, independente do tipo/objetivo
 * (seção corrigida, mesmo mecanismo do Meta). O filtro de tag no topo da página só troca quais
 * colunas extras aparecem; nunca filtra linhas. Colunas extras por tag:
 *  - search: taxa de conversão + participação de impressão de Pesquisa
 *  - display: participação de impressão de Display (content_impression_share)
 *  - distribuicao_conteudo: métricas de vídeo/alcance (perfil CONTENT_DISTRIBUTION usa as
 *    mesmas métricas de VIDEO_VIEWS — ver lib/googleAds/classifier.ts)
 *  - ecommerce: valor de conversão + ROAS (funil completo de ecommerce fica no módulo GA4)
 */
function CampaignsTable({
  rows,
  currency,
  isLoading,
  tagFilter,
  summary,
}: {
  rows: CampaignAgg[]
  summary: Map<number, GoogleCampaignPeriodSummary>
  currency?: string
  isLoading: boolean
  tagFilter: 'all' | NonNullable<GoogleCampaignTag>
}) {
  const showSearch = tagFilter === 'search'
  const showDisplay = tagFilter === 'display'
  const showContent = tagFilter === 'distribuicao_conteudo'
  const showEcommerce = tagFilter === 'ecommerce'
  const extraCols = showSearch ? 5 : showDisplay ? 3 : showContent ? 5 : showEcommerce ? 2 : 0
  const colCount = 13 + extraCols

  return (
    <div className="rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Campanha</TableHead>
            <TableHead>Orçamento</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Tipo</TableHead>
            <TableHead>Estratégia de lances</TableHead>
            <TableHead className="text-right">Custo</TableHead>
            <TableHead className="text-right">Conversões</TableHead>
            <TableHead className="text-right">Custo / conv.</TableHead>
            <TableHead className="text-right">Impr.</TableHead>
            <TableHead className="text-right">CPM</TableHead>
            <TableHead className="text-right">Cliques</TableHead>
            <TableHead className="text-right">CTR</TableHead>
            <TableHead className="text-right">CPC Médio</TableHead>
            {showSearch && (
              <>
                <TableHead className="text-right">Taxa de conv. (cliques)</TableHead>
                <HeaderWithTooltip label="IS parte sup. pesq." tooltip="Parcela de impressões na parte superior da Pesquisa." />
                <HeaderWithTooltip label="IS 1ª posição pesq." tooltip="Parcela de impressões na primeira posição absoluta da Pesquisa." />
                <HeaderWithTooltip
                  label="IS perd. parte sup. pesq. (class.)"
                  tooltip="Oportunidades de exibição na parte superior perdidas por classificação/Ad Rank."
                />
                <HeaderWithTooltip
                  label="IS perd. parte sup. pesq. (orçam.)"
                  tooltip="Oportunidades de exibição na parte superior perdidas por limitação de orçamento."
                />
              </>
            )}
            {showDisplay && (
              <>
                <HeaderWithTooltip label="Parcela impr. Display" tooltip="Parcela de impressões na Rede de Display — só se aplica a campanhas Display." />
                <HeaderWithTooltip label="Perd. Display (class.)" tooltip="Impressões na Rede de Display perdidas por classificação/Ad Rank." />
                <HeaderWithTooltip label="Perd. Display (orçam.)" tooltip="Impressões na Rede de Display perdidas por limitação de orçamento." />
              </>
            )}
            {showContent && (
              <>
                <TableHead className="text-right">{METRICS.google_active_view_cpm.label}</TableHead>
                <TableHead className="text-right">{METRICS.google_avg_frequency.label}</TableHead>
                <TableHead className="text-right">{METRICS.google_views.label}</TableHead>
                <TableHead className="text-right">{METRICS.google_cpv.label}</TableHead>
                <HeaderWithTooltip label="Vídeo assistido 100%" tooltip="Taxa de visualização completa do vídeo (quartil 100%)." />
              </>
            )}
            {showEcommerce && (
              <>
                <TableHead className="text-right">Valor de conversão</TableHead>
                <TableHead className="text-right">ROAS</TableHead>
              </>
            )}
          </TableRow>
        </TableHeader>
        <TableBody>
          {isLoading &&
            Array.from({ length: 3 }).map((_, i) => (
              <TableRow key={i}>
                <TableCell colSpan={colCount}>
                  <Skeleton className="h-6 w-full" />
                </TableCell>
              </TableRow>
            ))}
          {!isLoading && rows.length === 0 && (
            <TableRow>
              <TableCell colSpan={colCount} className="py-10 text-center text-sm text-muted-foreground">
                Sem campanhas com dados nesse período.
              </TableCell>
            </TableRow>
          )}
          {!isLoading &&
            rows.map((c) => {
              const info = summary.get(c.campaign_id)
              const ctr = c.impressions > 0 ? (c.clicks / c.impressions) * 100 : null
              const cpc = c.clicks > 0 ? c.spend / c.clicks : null
              const cpm = c.impressions > 0 ? (c.spend / c.impressions) * 1000 : null
              const costPerConv = c.conversions > 0 ? c.spend / c.conversions : null
              const convRate = c.clicks > 0 ? (c.conversions / c.clicks) * 100 : null
              const cpv = c.engagements > 0 ? c.spend / c.engagements : null
              const roas = c.conversions_value > 0 && c.spend > 0 ? c.conversions_value / c.spend : null
              return (
                <TableRow key={c.campaign_id}>
                  <TableCell className="font-medium">
                    {c.campaign_name}
                    <ObjectiveBadge campaign={c} />
                    <ReadOnlyTagBadge tag={c.tag} />
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-xs">
                    {c.budget_amount != null ? `${formatMetricValue(c.budget_amount, 'currency', currency)}/dia` : '—'}
                  </TableCell>
                  <TableCell className="text-xs">
                    {info ? <AdSituationBadge situation={info.situacao} labels={GOOGLE_SITUATION} /> : campaignStatusLabel(c.status)}
                    {info?.situacao_motivos.map((m) => <span key={m} className="mt-0.5 block text-[11px] text-muted-foreground">{m}</span>)}
                  </TableCell>
                  <TableCell className="text-xs">{campaignTypeLabel(c.channelType)}</TableCell>
                  <TableCell className="whitespace-nowrap text-xs">{biddingStrategyLabel(c.bidding_strategy_type)}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatMetricValue(c.spend, 'currency', currency)}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    <GoogleResult value={c.conversions} label={info?.conversion_breakdown?.length === 1 ? info.conversion_breakdown[0].label : 'Conversões'} breakdown={info?.conversion_breakdown ?? null} hasData />
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{formatMetricValue(costPerConv, 'currency', currency)}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatMetricValue(c.impressions, 'integer')}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatMetricValue(cpm, 'currency', currency)}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatMetricValue(c.clicks, 'integer')}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatMetricValue(ctr, 'percentage')}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatMetricValue(cpc, 'currency', currency)}</TableCell>
                  {showSearch && (
                    <>
                      <TableCell className="text-right tabular-nums">{formatMetricValue(convRate, 'percentage')}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {c.channelType === 'SEARCH' ? formatMetricValue(c.search_top_impression_share, 'percentage') : '—'}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {c.channelType === 'SEARCH' ? formatMetricValue(c.search_absolute_top_impression_share, 'percentage') : '—'}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {c.channelType === 'SEARCH' ? formatMetricValue(c.search_rank_lost_top_impression_share, 'percentage') : '—'}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {c.channelType === 'SEARCH' ? formatMetricValue(c.search_budget_lost_top_impression_share, 'percentage') : '—'}
                      </TableCell>
                    </>
                  )}
                  {showDisplay && (
                    <>
                      <TableCell className="text-right tabular-nums">
                        {c.channelType === 'DISPLAY' ? formatMetricValue(c.content_impression_share, 'percentage') : '—'}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {c.channelType === 'DISPLAY' ? formatMetricValue(c.content_rank_lost_impression_share, 'percentage') : '—'}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {c.channelType === 'DISPLAY' ? formatMetricValue(c.content_budget_lost_impression_share, 'percentage') : '—'}
                      </TableCell>
                    </>
                  )}
                  {showContent && (
                    <>
                      <TableCell className="text-right tabular-nums">
                        {c.channelType === 'VIDEO' ? formatMetricValue(c.active_view_cpm, 'currency', currency) : '—'}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {c.channelType === 'VIDEO' ? formatMetricValue(c.avg_impression_frequency, 'decimal') : '—'}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {c.channelType === 'VIDEO' ? formatMetricValue(c.engagements, 'integer') : '—'}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {c.channelType === 'VIDEO' ? formatMetricValue(cpv, 'currency', currency) : '—'}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {c.channelType === 'VIDEO' ? formatMetricValue(c.video_quartile_p100_rate, 'percentage') : '—'}
                      </TableCell>
                    </>
                  )}
                  {showEcommerce && (
                    <>
                      <TableCell className="text-right tabular-nums">
                        {c.conversions_value > 0 ? formatMetricValue(c.conversions_value, 'currency', currency) : '—'}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{roas != null ? formatMetricValue(roas, 'decimal') : '—'}</TableCell>
                    </>
                  )}
                </TableRow>
              )
            })}
        </TableBody>
      </Table>
    </div>
  )
}

/** Selo somente-leitura — a tag agora é atribuída na tela "Campanhas" (todas as contas),
 * igual ao Meta. Aqui é só herdada/exibida, nunca editável. */
function ReadOnlyTagBadge({ tag }: { tag: GoogleCampaignTag }) {
  if (!tag) return null
  return (
    <span className={`ml-1.5 inline-flex rounded-full border px-1.5 py-0 align-middle text-[10px] font-medium ${GOOGLE_CAMPAIGN_TAG_CLASS[tag]}`}>
      {GOOGLE_CAMPAIGN_TAG_LABEL[tag]}
    </span>
  )
}

function HeaderWithTooltip({ label, tooltip }: { label: string; tooltip: string }) {
  return (
    <TableHead className="text-right">
      <Tooltip>
        <TooltipTrigger render={<span className="cursor-default underline decoration-dotted underline-offset-2" />}>{label}</TooltipTrigger>
        <TooltipContent side="top" className="max-w-64">
          {tooltip}
        </TooltipContent>
      </Tooltip>
    </TableHead>
  )
}

/** Selo de objetivo real (CONVERSION/BRANDING + subtipo) — nunca decidido pelo nome da campanha. */
function ObjectiveBadge({ campaign }: { campaign: CampaignAgg }) {
  const objective = classifyCampaignObjective(campaign.channelType, campaign.bidding_strategy_type, campaign.conversions_value > 0)
  if (objective.category === 'UNKNOWN') {
    return (
      <Tooltip>
        <TooltipTrigger
          render={
            <span className="ml-1.5 inline-flex rounded-full border border-gray-200 bg-gray-50 px-1.5 py-0 align-middle text-[10px] font-medium text-gray-500" />
          }
        >
          Objetivo não identificado
        </TooltipTrigger>
        <TooltipContent side="top" className="max-w-56">
          Sinais insuficientes (estratégia de lances otimizada por clique) pra identificar se é conversão ou marca com confiança.
        </TooltipContent>
      </Tooltip>
    )
  }
  const colorClass =
    objective.category === 'CONVERSION' ? 'border-indigo-200 bg-indigo-50 text-indigo-700' : 'border-fuchsia-200 bg-fuchsia-50 text-fuchsia-700'
  return (
    <Tooltip>
      <TooltipTrigger render={<span className={`ml-1.5 inline-flex rounded-full border px-1.5 py-0 align-middle text-[10px] font-medium ${colorClass}`} />}>
        {campaignSubtypeLabel(objective.subtype)}
      </TooltipTrigger>
      <TooltipContent side="top" className="max-w-56">
        Objetivo classificado a partir do tipo de campanha e da estratégia de lances reais — confiança {objective.confidence}.
      </TooltipContent>
    </Tooltip>
  )
}
