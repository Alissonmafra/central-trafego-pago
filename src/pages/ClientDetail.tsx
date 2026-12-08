import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQueries, useQuery } from '@tanstack/react-query'
import { ArrowLeft, Search, AlertTriangle } from 'lucide-react'
import { metaAccountStatusLabel } from '@/lib/metaStatus'
import { AppShell } from '@/components/layout/AppShell'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Skeleton } from '@/components/ui/skeleton'
import { StatusBadge } from '@/components/StatusBadge'
import { MetricCard } from '@/components/MetricCard'
import { PeriodPicker } from '@/components/PeriodPicker'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { EntityMetricsTable } from '@/components/EntityMetricsTable'
import { AudienceTab } from '@/components/AudienceTab'
import { CreativesTab } from '@/components/CreativesTab'
import { VideosTab } from '@/components/VideosTab'
import { FinancialTab } from '@/components/FinancialTab'
import { DiagnosticoTab } from '@/components/DiagnosticoTab'
import { ReportTab } from '@/components/ReportTab'
import { PERIOD_LABELS } from '@/lib/period'
import {
  getAccountHealth,
  getAccountOfficialResults,
  getAccountPeriodMetrics,
  getAdsDaily,
  getAdsetsDaily,
  getCampaignDaily,
  getCampaignReachCache,
  getCreativesDaily,
  getEntityReachCache,
} from '@/lib/api'
import { AccountActivityPanel } from '@/components/AccountActivityPanel'
import { OptimizationHistoryTab } from '@/components/OptimizationHistoryTab'
import { FunilTab } from '@/components/FunilTab'
import { RankingHighlight } from '@/components/RankingHighlight'
import { FollowerGrowthCard } from '@/components/FollowerGrowthCard'
import { rankEntities } from '@/lib/analysis/rankingAnalysis'
import { aggregateByEntity, aggregateCreatives, type ReachOverride } from '@/lib/aggregate'
import { METRICS, type MetricDefinition } from '@/lib/metrics'
import { CHANNEL_INFO } from '@/lib/objective'
import type { CampaignTag } from '@/types'
import { previousPeriod, resolvePreset, type DateRange, type PeriodPreset } from '@/lib/period'
import { CAMPAIGN_TAG_LABEL, CAMPAIGN_TAGS } from '@/lib/campaignTags'

const READY_TABS = new Set([
  'geral',
  'campanhas',
  'conjuntos',
  'anuncios',
  'criativos',
  'publico',
  'funil',
  'videos',
  'financeiro',
  'diagnostico',
  'otimizacoes',
  'relatorio',
])
const TABS = [
  { value: 'geral', label: 'Visão Geral' },
  { value: 'campanhas', label: 'Campanhas' },
  { value: 'conjuntos', label: 'Conjuntos' },
  { value: 'anuncios', label: 'Anúncios' },
  { value: 'criativos', label: 'Criativos' },
  { value: 'publico', label: 'Público' },
  { value: 'funil', label: 'Funil' },
  { value: 'videos', label: 'Vídeos' },
  { value: 'diagnostico', label: 'Diagnóstico' },
  { value: 'otimizacoes', label: 'Histórico de otimizações' },
  { value: 'financeiro', label: 'Financeiro' },
  { value: 'relatorio', label: 'Relatório' },
]

export default function ClientDetail() {
  const { id } = useParams<{ id: string }>()
  const accountId = Number(id)
  const navigate = useNavigate()

  const [preset, setPreset] = useState<PeriodPreset>('last7')
  const [compare, setCompare] = useState(true)
  const [customRange, setCustomRange] = useState<DateRange>()
  // filtro por tag de padronização (Captura Leads/WhatsApp/Distribuição de Conteúdo/Ecommerce)
  // — compartilhado entre as abas Campanhas/Conjuntos/Anúncios, já que a tag é sempre da campanha
  const [tagFilter, setTagFilter] = useState<string>('all')
  // busca por nome na aba Conjuntos — filtra só a tabela, não afeta o destaque de ranking (que
  // reflete sempre a conta inteira no período)
  const [adsetSearch, setAdsetSearch] = useState('')
  // filtro por campanha na aba Conjuntos, e por conjunto + busca por nome na aba Anúncios —
  // mesma lógica: filtra só a tabela, não afeta o destaque de ranking
  const [adsetCampaignFilter, setAdsetCampaignFilter] = useState('all')
  const [adSearch, setAdSearch] = useState('')
  const [adAdsetFilter, setAdAdsetFilter] = useState('all')

  const accountQuery = useQuery({
    queryKey: ['account-health', accountId],
    queryFn: () => getAccountHealth(accountId).then((r) => r[0]),
    enabled: Number.isFinite(accountId),
  })

  const range = resolvePreset(preset, customRange)
  const prevRange = previousPeriod(range)

  const metricsQuery = useQuery({
    queryKey: ['account-period-metrics', accountId, range.start, range.end],
    queryFn: () => getAccountPeriodMetrics(accountId, range.start, range.end),
    enabled: Number.isFinite(accountId),
  })

  const prevMetricsQuery = useQuery({
    queryKey: ['account-period-metrics', accountId, prevRange.start, prevRange.end],
    queryFn: () => getAccountPeriodMetrics(accountId, prevRange.start, prevRange.end),
    enabled: Number.isFinite(accountId) && compare,
  })

  const campaignsQuery = useQuery({
    queryKey: ['campaign-daily', accountId, range.start, range.end],
    queryFn: () => getCampaignDaily(accountId, range.start, range.end),
    enabled: Number.isFinite(accountId),
  })

  const adsetsQuery = useQuery({
    queryKey: ['adset-daily', accountId, range.start, range.end],
    queryFn: () => getAdsetsDaily(accountId, range.start, range.end),
    enabled: Number.isFinite(accountId),
  })

  const adsQuery = useQuery({
    queryKey: ['ad-daily', accountId, range.start, range.end],
    queryFn: () => getAdsDaily(accountId, range.start, range.end),
    enabled: Number.isFinite(accountId),
  })

  const creativesQuery = useQuery({
    queryKey: ['creative-daily', accountId, range.start, range.end],
    queryFn: () => getCreativesDaily(accountId, range.start, range.end),
    enabled: Number.isFinite(accountId),
  })

  // Alcance/cliques únicos reais do período (não somados diariamente — auditoria de 2026-08-31).
  // Só existe cache pra nível de campanha hoje; conjuntos/anúncios seguem na aproximação por soma
  // diária dentro de aggregateByEntity até esse cache ser estendido pra esses níveis.
  const campaignReachQuery = useQuery({
    queryKey: ['campaign-reach-cache', range.start, range.end],
    queryFn: () => getCampaignReachCache(range.start, range.end),
    enabled: Number.isFinite(accountId),
  })
  const campaignReachMap = new Map<string | number, ReachOverride>(
    (campaignReachQuery.data ?? []).map((r) => [r.entity_id, { reach: r.reach, uniqueLinkClicks: r.unique_link_clicks }]),
  )
  const adsetReachQuery = useQuery({
    queryKey: ['adset-reach-cache', range.start, range.end],
    queryFn: () => getEntityReachCache('adset', range.start, range.end),
    enabled: Number.isFinite(accountId),
  })
  const adReachQuery = useQuery({
    queryKey: ['ad-reach-cache', range.start, range.end],
    queryFn: () => getEntityReachCache('ad', range.start, range.end),
    enabled: Number.isFinite(accountId),
  })
  const adsetReachMap = new Map<string | number, ReachOverride>(
    (adsetReachQuery.data ?? []).map((r) => [r.entity_id, { reach: r.reach, uniqueLinkClicks: r.unique_link_clicks }]),
  )
  const adReachMap = new Map<string | number, ReachOverride>(
    (adReachQuery.data ?? []).map((r) => [r.entity_id, { reach: r.reach, uniqueLinkClicks: r.unique_link_clicks }]),
  )

  const account = accountQuery.data
  const currency = account?.currency ?? undefined

  // a tag troca só quais colunas de métrica aparecem (o modelo de cada tag, das planilhas de
  // padronização) — nunca filtra quais campanhas/conjuntos/anúncios aparecem na tabela.
  const activeTag = tagFilter === 'all' || tagFilter === 'none' ? null : (tagFilter as CampaignTag)

  const officialQueries = useQueries({
    queries: (['campaign', 'adset', 'ad'] as const).map((level) => ({
      queryKey: ['account-official-results', accountId, level, range.start, range.end],
      queryFn: () => getAccountOfficialResults(accountId, level, range.start, range.end),
      enabled: Number.isFinite(accountId),
    })),
  })
  function withOfficial<T extends { key: string | number }>(rows: T[], index: number) {
    const map = new Map((officialQueries[index]?.data ?? []).map((o) => [o.entity_id, o.official]))
    return rows.map((r) => ({ ...r, official: map.get(Number(r.key)) ?? null }))
  }

  const campaigns = withOfficial(aggregateByEntity(
    campaignsQuery.data ?? [],
    (r) => r.campaign_id,
    (r) => r.campaign_name,
    undefined,
    campaignReachMap,
  ), 0)
  const adsets = withOfficial(aggregateByEntity(
    adsetsQuery.data ?? [],
    (r) => r.adset_id,
    (r) => r.adset_name,
    (r) => r.campaign_name,
    adsetReachMap,
  ), 1)
  const ads = withOfficial(aggregateByEntity(
    adsQuery.data ?? [],
    (r) => r.ad_id,
    (r) => r.ad_name,
    (r) => r.adset_name ?? r.campaign_name,
    adReachMap,
  ), 2)
  const creatives = aggregateCreatives(creativesQuery.data ?? [])

  const channelInfo = account?.dominant_channel ? CHANNEL_INFO[account.dominant_channel] : null
  const resultsLabel = channelInfo?.resultLabel ?? 'Resultados'
  // Sem canal de conversão dominante (whatsapp/leads/vendas), a conta é
  // majoritariamente branding — "results" fica quase sempre zerado, então
  // o ranking usa engajamento em vez de resultado.
  const useEngagementRanking = !account?.dominant_channel
  const rankOpts = { useEngagement: useEngagementRanking, label: useEngagementRanking ? 'engajamento' : resultsLabel.toLowerCase() }
  const campaignRanking = rankEntities(campaigns, rankOpts)
  const adsetRanking = rankEntities(adsets, rankOpts)
  // opções do filtro por campanha na aba Conjuntos — nomes únicos de campanha entre os conjuntos
  // com gasto no período, em ordem alfabética
  const adsetCampaignOptions = [...new Set(adsets.map((a) => a.secondary).filter((s): s is string => !!s))].sort((a, b) =>
    a.localeCompare(b),
  )
  const filteredAdsets = adsets.filter((a) => {
    if (adsetCampaignFilter !== 'all' && a.secondary !== adsetCampaignFilter) return false
    if (adsetSearch.trim()) {
      const q = adsetSearch.trim().toLowerCase()
      if (!a.name.toLowerCase().includes(q) && !(a.secondary ?? '').toLowerCase().includes(q)) return false
    }
    return true
  })
  const adRanking = rankEntities(ads, rankOpts)
  // opções do filtro por conjunto na aba Anúncios — nomes únicos de conjunto entre os anúncios
  // com gasto no período
  const adAdsetOptions = [...new Set(ads.map((a) => a.secondary).filter((s): s is string => !!s))].sort((a, b) => a.localeCompare(b))
  const filteredAds = ads.filter((a) => {
    if (adAdsetFilter !== 'all' && a.secondary !== adAdsetFilter) return false
    if (adSearch.trim()) {
      const q = adSearch.trim().toLowerCase()
      if (!a.name.toLowerCase().includes(q) && !(a.secondary ?? '').toLowerCase().includes(q)) return false
    }
    return true
  })
  const costPerResultLabel = channelInfo ? `Custo por ${channelInfo.resultLabel.toLowerCase()}` : 'Custo/resultado'
  const metricDefs: Record<string, MetricDefinition> = {
    ...METRICS,
    results: channelInfo ? { ...METRICS.results, label: channelInfo.resultLabel } : METRICS.results,
    cost_per_result: channelInfo ? { ...METRICS.cost_per_result, label: costPerResultLabel } : METRICS.cost_per_result,
  }

  return (
    <AppShell title={account?.account_name ?? 'Cliente'} subtitle={account ? `Conta Meta #${account.meta_account_id}` : undefined}>
      <Button variant="ghost" size="sm" className="mb-3 -ml-2" onClick={() => navigate('/clientes')}>
        <ArrowLeft className="size-4" /> Voltar para Clientes
      </Button>

      {accountQuery.isLoading ? (
        <Skeleton className="mb-6 h-20 w-full" />
      ) : !account ? (
        <p className="py-12 text-center text-sm text-muted-foreground">Conta não encontrada.</p>
      ) : (
        <>
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-lg border bg-card p-4">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-semibold">{account.account_name}</h2>
                <StatusBadge status={account.status} />
                {!account.is_active && (
                  <span
                    className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-[10px] font-medium text-red-700"
                    title="A veiculação dos anúncios dessa conta provavelmente está pausada pela própria Meta — resolver diretamente lá (Meta Ads Manager / Central de Pagamentos)."
                  >
                    <AlertTriangle className="size-3" /> {metaAccountStatusLabel(account.account_status)}
                  </span>
                )}
                {channelInfo && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-medium text-indigo-700">
                    {channelInfo.emoji} {channelInfo.label}
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                ID Meta: {account.meta_account_id} · Última sincronização: {account.latest_date ?? 'sem dados'}
              </p>
              <AccountActivityPanel accountId={accountId} />
            </div>
            <div className="flex items-center gap-2">
              <Select value={tagFilter} onValueChange={(v) => setTagFilter(v ?? 'all')}>
                <SelectTrigger
                  className="w-56"
                  title="Troca quais métricas aparecem nas tabelas de Campanhas, Conjuntos e Anúncios, conforme o modelo de cada tag — não filtra quais linhas aparecem"
                >
                  <SelectValue>
                    {(v: string) => (v === 'all' ? 'Colunas padrão' : CAMPAIGN_TAG_LABEL[v as keyof typeof CAMPAIGN_TAG_LABEL])}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Colunas padrão</SelectItem>
                  {CAMPAIGN_TAGS.map((t) => (
                    <SelectItem key={t} value={t}>
                      {CAMPAIGN_TAG_LABEL[t]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <PeriodPicker
                value={preset}
                onChange={setPreset}
                compare={compare}
                onCompareChange={setCompare}
                customRange={customRange}
                onCustomRangeChange={setCustomRange}
              />
            </div>
          </div>

          {account.latest_recommendation && (
            <div className="mb-6 rounded-lg border border-indigo-200 bg-indigo-50 p-4 text-sm text-indigo-950">
              <div className="mb-1 text-xs font-semibold text-indigo-700">
                🤖 Última análise da IA {account.latest_recommendation_date ? `(${account.latest_recommendation_date})` : ''}
              </div>
              <p>{account.latest_recommendation}</p>
              {account.latest_recommendation_items && account.latest_recommendation_items.length > 0 && (
                <ul className="mt-2 list-disc space-y-1 pl-5">
                  {account.latest_recommendation_items.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <Tabs defaultValue="geral">
            <TabsList className="mb-4 flex-wrap">
              {TABS.map((t) => (
                <TabsTrigger key={t.value} value={t.value}>
                  {t.label}
                </TabsTrigger>
              ))}
            </TabsList>

            <TabsContent value="geral">
              {metricsQuery.isLoading ? (
                <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                  {Array.from({ length: 8 }).map((_, i) => (
                    <Skeleton key={i} className="h-24 rounded-xl" />
                  ))}
                </div>
              ) : (
                <div className="mb-8 grid grid-cols-2 gap-3 md:grid-cols-4">
                  {(['spend', 'results', 'cost_per_result', 'ctr', 'cpc', 'cpm', 'reach', 'frequency'] as const).map((key) => (
                    <MetricCard
                      key={key}
                      definition={metricDefs[key]}
                      value={metricsQuery.data?.[key] ?? null}
                      previousValue={prevMetricsQuery.data?.[key] ?? null}
                      currency={currency}
                      showComparison={compare}
                    />
                  ))}
                </div>
              )}

              <FollowerGrowthCard accountId={accountId} start={range.start} end={range.end} currency={currency} />

              <h3 className="mb-3 text-sm font-semibold text-muted-foreground">
                Campanhas com atividade no período ({campaigns.length})
              </h3>
              <EntityMetricsTable
                rows={campaigns}
                loading={campaignsQuery.isLoading}
                currency={currency}
                nameLabel="Campanha"
                emptyLabel="Nenhuma campanha com gasto nesse período."
                resultsLabel={resultsLabel}
                showEcommerce={account.dominant_channel === 'vendas'}
                costPerResultLabel={costPerResultLabel}
                tag={activeTag}
              />
            </TabsContent>

            <TabsContent value="campanhas">
              <RankingHighlight outcome={campaignRanking} />
              <EntityMetricsTable
                rows={campaigns}
                loading={campaignsQuery.isLoading}
                currency={currency}
                nameLabel="Campanha"
                emptyLabel="Nenhuma campanha com gasto nesse período."
                resultsLabel={resultsLabel}
                showEcommerce={account.dominant_channel === 'vendas'}
                costPerResultLabel={costPerResultLabel}
                tag={activeTag}
              />
            </TabsContent>

            <TabsContent value="conjuntos">
              <RankingHighlight outcome={adsetRanking} />
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <div className="relative w-72">
                  <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
                  <Input
                    placeholder="Buscar conjunto ou campanha..."
                    className="pl-8"
                    value={adsetSearch}
                    onChange={(e) => setAdsetSearch(e.target.value)}
                  />
                </div>
                <Select value={adsetCampaignFilter} onValueChange={(v) => setAdsetCampaignFilter(v ?? 'all')}>
                  <SelectTrigger className="w-64">
                    <SelectValue>{(v: string) => (v === 'all' ? 'Todas as campanhas' : v)}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todas as campanhas</SelectItem>
                    {adsetCampaignOptions.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <EntityMetricsTable
                rows={filteredAdsets}
                loading={adsetsQuery.isLoading}
                currency={currency}
                nameLabel="Conjunto"
                secondaryLabel="Campanha"
                emptyLabel={
                  adsetSearch.trim() || adsetCampaignFilter !== 'all'
                    ? 'Nenhum conjunto encontrado para esse filtro.'
                    : 'Nenhum conjunto com gasto nesse período.'
                }
                resultsLabel={resultsLabel}
                showEcommerce={account.dominant_channel === 'vendas'}
                costPerResultLabel={costPerResultLabel}
                tag={activeTag}
              />
            </TabsContent>

            <TabsContent value="anuncios">
              <RankingHighlight outcome={adRanking} />
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <div className="relative w-72">
                  <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
                  <Input
                    placeholder="Buscar anúncio ou conjunto..."
                    className="pl-8"
                    value={adSearch}
                    onChange={(e) => setAdSearch(e.target.value)}
                  />
                </div>
                <Select value={adAdsetFilter} onValueChange={(v) => setAdAdsetFilter(v ?? 'all')}>
                  <SelectTrigger className="w-64">
                    <SelectValue>{(v: string) => (v === 'all' ? 'Todos os conjuntos' : v)}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos os conjuntos</SelectItem>
                    {adAdsetOptions.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <EntityMetricsTable
                rows={filteredAds}
                loading={adsQuery.isLoading}
                currency={currency}
                nameLabel="Anúncio"
                secondaryLabel="Conjunto"
                emptyLabel={
                  adSearch.trim() || adAdsetFilter !== 'all'
                    ? 'Nenhum anúncio encontrado para esse filtro.'
                    : 'Nenhum anúncio com gasto nesse período.'
                }
                resultsLabel={resultsLabel}
                showEcommerce={account.dominant_channel === 'vendas'}
                costPerResultLabel={costPerResultLabel}
                tag={activeTag}
              />
            </TabsContent>

            <TabsContent value="criativos">
              <CreativesTab
                creatives={creatives}
                loading={creativesQuery.isLoading}
                currency={currency}
                metaAccountId={account.meta_account_id}
                accountId={accountId}
                start={range.start}
                end={range.end}
              />
            </TabsContent>

            <TabsContent value="publico">
              <AudienceTab
                accountId={accountId}
                start={range.start}
                end={range.end}
                currency={currency}
                resultsLabel={resultsLabel}
                costPerResultLabel={costPerResultLabel}
              />
            </TabsContent>

            <TabsContent value="funil">
              <FunilTab accountId={accountId} start={range.start} end={range.end} currency={currency} dominantChannel={account.dominant_channel} />
            </TabsContent>

            <TabsContent value="videos">
              <VideosTab creatives={creatives} loading={creativesQuery.isLoading} currency={currency} />
            </TabsContent>

            <TabsContent value="financeiro">
              <FinancialTab accountId={accountId} />
            </TabsContent>

            <TabsContent value="diagnostico">
              <DiagnosticoTab accountId={accountId} />
            </TabsContent>

            <TabsContent value="otimizacoes">
              <OptimizationHistoryTab accountId={accountId} />
            </TabsContent>

            <TabsContent value="relatorio">
              <ReportTab
                account={account}
                periodLabel={PERIOD_LABELS[preset]}
                metrics={metricsQuery.data}
                campaignRows={campaignsQuery.data ?? []}
                campaigns={campaigns}
                creatives={creatives}
              />
            </TabsContent>

            {TABS.filter((t) => !READY_TABS.has(t.value)).map((t) => (
              <TabsContent key={t.value} value={t.value}>
                <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-20 text-center">
                  <p className="text-sm font-medium">Em breve</p>
                  <p className="mt-1 text-xs text-muted-foreground">A aba "{t.label}" chega numa próxima fase do projeto.</p>
                </div>
              </TabsContent>
            ))}
          </Tabs>
        </>
      )}
    </AppShell>
  )
}
