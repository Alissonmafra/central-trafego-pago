import { useEffect, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Megaphone, Download } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { getPublicReport } from '@/lib/api'
import { calculatePercentage, formatMetricValue, METRICS, pctChange, type MetricDefinition } from '@/lib/metrics'
import { CHANNEL_INFO } from '@/lib/objective'
import { visibleReport } from '@/lib/publicReport'
import { resolvePreset, formatDateBR, type DateRange, type PeriodPreset } from '@/lib/period'
import { PeriodPicker } from '@/components/PeriodPicker'
import { TrendChart } from '@/components/TrendChart'
import { CreativeCard } from '@/components/CreativeCard'
import { MetricCard } from '@/components/MetricCard'
import { EntityMetricsTable, type EntityMetricRow } from '@/components/EntityMetricsTable'
import { DemographicsBarChart, GenderPieChart, SimpleBarChart } from '@/components/DemographicsChart'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import type { AggregatedCreative } from '@/lib/aggregate'
import { channelGroupLabel, deviceCategoryLabel, ga4GenderCode } from '@/lib/ga4/labels'
import type {
  PublicReport as PublicReportData,
  PublicReportAccount,
  PublicReportEntityRow,
  PublicReportInstagramAccount,
  PublicGoogleReportAccount,
  PublicGoogleReportRow,
  PublicGa4ReportProperty,
  PublicGmbReportLocation,
  PublicReportChannel,
  PublicReportChannelGroup,
} from '@/types'

const ACCOUNT_METRICS = ['reach', 'frequency'] as const
const WEEKDAY_LABELS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
const SITE_METRICS = ['impressions', 'clicks', 'landing_page_views', 'cost_per_lpv'] as const

// Ordem fixa de exibição — sempre o mesmo lugar pra cada objetivo, independente da ordem que
// vier do banco (que segue maior gasto primeiro nos demais lugares, mas aqui a leitura fica mais
// fácil pro cliente com uma ordem previsível).
const CHANNEL_ORDER: PublicReportChannel[] = ['leads', 'whatsapp', 'vendas', 'engajamento', 'outros']
const CHANNEL_GROUP_META: Record<PublicReportChannel, { emoji: string; label: string }> = {
  leads: { emoji: '🎯', label: 'Captação de Leads' },
  whatsapp: { emoji: '💬', label: 'Mensagens (WhatsApp / Instagram Direct)' },
  vendas: { emoji: '🛒', label: 'Vendas' },
  engajamento: { emoji: '🟣', label: 'Engajamento / Marca' },
  outros: { emoji: '📎', label: 'Outras campanhas' },
}

function def(key: string, label: string, description: string, format: MetricDefinition['format'], direction: MetricDefinition['direction']): MetricDefinition {
  return { key, label, description, format, direction }
}

/** Monta a lista de cards por objetivo — cada canal só mostra as métricas que fazem sentido pra
 * ele (não mostra CPL numa campanha de engajamento, nem Receita/ROAS fora de vendas). Receita e
 * ROAS só entram na lista quando o grupo realmente tem valor de conversão rastreado. */
function channelMetricDefs(channel: PublicReportChannel, group: PublicReportChannelGroup): MetricDefinition[] {
  const spend = def('spend', 'Investimento', 'Valor investido no período.', 'currency', 'neutral')
  const impressions = def('impressions', 'Impressões', 'Quantas vezes os anúncios foram exibidos.', 'integer', 'neutral')
  const linkClicks = def('linkClicks', 'Cliques no link', 'Cliques que levaram a um destino (site, WhatsApp, formulário...).', 'integer', 'higherIsBetter')
  const ctr = def('ctr', 'CTR', 'Cliques no link ÷ impressões.', 'percentage', 'higherIsBetter')
  const cpc = def('cpc', 'CPC', 'Custo por clique no link.', 'currency', 'lowerIsBetter')
  const cpm = def('cpm', 'CPM', 'Custo a cada 1.000 impressões.', 'currency', 'lowerIsBetter')

  if (channel === 'leads') {
    return [spend, def('results', 'Leads', 'Formulários/contatos capturados.', 'integer', 'higherIsBetter'), def('costPerResult', 'CPL', 'Custo por lead.', 'currency', 'lowerIsBetter'), impressions, cpm, ctr]
  }
  if (channel === 'whatsapp') {
    return [
      spend,
      def('messagingConversations', 'Conversas iniciadas', 'Novas conversas iniciadas pelo anúncio.', 'integer', 'higherIsBetter'),
      def('costPerMessage', 'Custo por conversa', 'Custo por conversa iniciada.', 'currency', 'lowerIsBetter'),
      cpc,
      impressions,
      cpm,
    ]
  }
  if (channel === 'vendas') {
    const list = [spend, def('results', 'Vendas', 'Compras atribuídas ao anúncio.', 'integer', 'higherIsBetter'), def('costPerResult', 'Custo por venda', 'Custo por compra.', 'currency', 'lowerIsBetter')]
    if (group.purchaseValue) list.push(def('purchaseValue', 'Receita atribuída', 'Valor total das compras atribuídas ao anúncio.', 'currency', 'higherIsBetter'))
    if (group.roas) list.push(def('roas', 'ROAS', 'Retorno sobre o investimento em anúncios (receita ÷ investimento).', 'decimal', 'higherIsBetter'))
    list.push(impressions, cpm, cpc)
    return list
  }
  if (channel === 'engajamento') {
    return [spend, impressions, cpm, linkClicks, cpc]
  }
  return [spend, impressions, cpm, linkClicks]
}

function toEntityRow(r: PublicReportEntityRow): EntityMetricRow {
  return {
    key: r.key,
    name: r.name,
    secondary: r.secondary,
    spend: r.spend,
    impressions: r.impressions,
    clicks: r.clicks,
    results: r.results,
    official: r.official,
    landingPageViews: r.landingPageViews,
    addToCart: 0,
    initiateCheckout: 0,
    ctr: r.ctr,
    cpc: r.cpc,
    cpm: r.cpm,
    cost_per_result: r.cost_per_result,
    // Connect Rate usa cliques únicos no link (pessoas distintas) e passa pelo validador central —
    // nunca mostra acima de 100% ao cliente final, mesma regra do app interno (src/lib/aggregate.ts,
    // auditoria de métricas Meta Ads de 2026-08-31). Esse relatório é público, então esconder um
    // número inconsistente aqui é ainda mais importante que na tela interna.
    landingPageViewRate: calculatePercentage(r.landingPageViews, r.uniqueLinkClicks).value,
    landingPageViewRateReason: calculatePercentage(r.landingPageViews, r.uniqueLinkClicks).reason,
    conversionRate: (r.linkClicks ?? 0) > 0 ? (r.results / (r.linkClicks ?? 0)) * 100 : null,
    cartRate: null,
    checkoutRate: null,
    // Estado real de veiculação agora (ACTIVE/PAUSED/...), não só se teve gasto no período —
    // pedido do Admin (2026-09-13): mostrar no relatório do cliente se o anúncio está ativo.
    effectiveStatus: r.effectiveStatus,
    // linkClicks/reach/frequency existiam na função do banco desde sempre (linkClicks) ou foram
    // adicionados em 2026-09-19 (reach/frequency), mas essa função nunca os repassava pro objeto
    // da tabela — CTR/CPC (calculados no banco a partir deles) apareciam certos, mas as colunas
    // "Cliques no link"/"Alcance"/"Frequência" ficavam em branco mesmo com o dado disponível.
    linkClicks: r.linkClicks ?? undefined,
    reach: r.reach ?? undefined,
    frequency: r.frequency,
  }
}

function rangeFromParams(from: string | null, to: string | null): DateRange | undefined {
  const ok = (v: string | null): v is string => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v)
  return ok(from) && ok(to) && from <= to ? { start: from, end: to } : undefined
}

export default function PublicReport() {
  const { token } = useParams<{ token: string }>()
  // ?from=AAAA-MM-DD&to=AAAA-MM-DD abre num período fechado (usado no PDF mensal enviado no WhatsApp)
  const [params] = useSearchParams()
  const initialRange = rangeFromParams(params.get('from'), params.get('to'))
  const [preset, setPreset] = useState<PeriodPreset>(initialRange ? 'custom' : 'last30')
  const [customRange, setCustomRange] = useState<DateRange | undefined>(initialRange)
  const range = resolvePreset(preset, customRange)

  const { data, isLoading, isError } = useQuery({
    queryKey: ['public-report', token, range.start, range.end],
    queryFn: () => getPublicReport(token!, range.start, range.end),
    enabled: !!token,
    retry: 1,
  })

  return (
    <div className="min-h-screen bg-muted/30 px-4 py-8 print:bg-white print:p-0">
      <div className="mx-auto max-w-5xl print:max-w-none">
        {isLoading && !data ? (
          <Skeleton className="h-96 w-full rounded-xl" />
        ) : isError || !data ? (
          <div className="flex flex-col items-center justify-center rounded-xl border bg-card py-24 text-center">
            <p className="text-sm font-medium">Link inválido ou desativado</p>
            <p className="mt-1 text-xs text-muted-foreground">Peça um novo link ao seu contato na Sua Agência.</p>
          </div>
        ) : (
          <ReportContent data={data} preset={preset} onPresetChange={setPreset} customRange={customRange} onCustomRangeChange={setCustomRange} range={range} />
        )}
      </div>
    </div>
  )
}

function ReportContent({
  data,
  preset,
  onPresetChange,
  customRange,
  onCustomRangeChange,
  range,
}: {
  data: PublicReportData
  preset: PeriodPreset
  onPresetChange: (p: PeriodPreset) => void
  customRange?: DateRange
  onCustomRangeChange: (r: DateRange) => void
  range: DateRange
}) {
  const { client } = data
  const { accounts, instagramAccounts, googleAccounts, ga4Properties, gmbLocations } = visibleReport(data)
  const linkedCount = data.accounts.length + data.instagramAccounts.length + data.googleAccounts.length + data.ga4Properties.length + data.gmbLocations.length
  const visibleCount = accounts.length + instagramAccounts.length + googleAccounts.length + ga4Properties.length + gmbLocations.length

  // Título do documento vira o nome sugerido pelo navegador ao "Salvar como PDF" (Ctrl+P) —
  // sem isso o diálogo de salvar sugeria só a URL/rota, sem cliente nem período.
  useEffect(() => {
    const previousTitle = document.title
    document.title = `${client.name} — ${formatDateBR(range.start)} a ${formatDateBR(range.end)} — Sua Agência`
    return () => {
      document.title = previousTitle
    }
  }, [client.name, range.start, range.end])
  const sources = new Intl.ListFormat('pt-BR').format(
    [accounts.length > 0 && 'Meta Ads', instagramAccounts.length > 0 && 'Instagram', googleAccounts.length > 0 && 'Google Ads', ga4Properties.length > 0 && 'Google Analytics 4', gmbLocations.length > 0 && 'Google Meu Negócio'].filter((x): x is string => !!x),
  )
  const hasInstagram = instagramAccounts.length > 0
  const hasGoogle = googleAccounts.length > 0
  const hasGa4 = ga4Properties.length > 0
  const hasGmb = gmbLocations.length > 0
  const showAccountLabel = accounts.length > 1
  const showInstagramLabel = instagramAccounts.length > 1
  const showGoogleLabel = googleAccounts.length > 1
  const showGa4Label = ga4Properties.length > 1
  const showGmbLabel = gmbLocations.length > 1

  return (
    <div className="rounded-xl border bg-card p-6 print:rounded-none print:border-0 print:p-0 print:shadow-none">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4 border-b pb-4">
        <div className="flex items-center gap-2">
          <div className="flex size-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Megaphone className="size-4" />
          </div>
          <div>
            <p className="font-semibold leading-none">Sua Agência</p>
            <p className="text-xs text-muted-foreground">Relatório de Performance</p>
          </div>
        </div>
        <div className="flex flex-col items-end gap-2">
          <p className="font-semibold">{client.name}</p>
          <div className="flex items-center gap-2 print:hidden">
            <PeriodPicker
              value={preset}
              onChange={onPresetChange}
              showCompare={false}
              customRange={customRange}
              onCustomRangeChange={onCustomRangeChange}
            />
            <Button size="sm" variant="outline" onClick={() => window.print()}>
              <Download className="mr-1.5 size-3.5" />
              Baixar PDF
            </Button>
          </div>
        </div>
      </div>

      {visibleCount === 0 && (
        <p className="py-10 text-center text-sm text-muted-foreground">{linkedCount === 0 ? 'Nenhuma conta vinculada a este relatório ainda.' : 'Sem dados neste período. Escolha outro período.'}</p>
      )}

      {accounts.map((a, i) => (
        <AccountSection key={a.account.ad_account_id} data={a} showLabel={showAccountLabel} isLast={i === accounts.length - 1 && !hasInstagram && !hasGoogle && !hasGa4 && !hasGmb} />
      ))}

      {instagramAccounts.map((ig) => (
        <InstagramSection key={ig.instagramAccountId} data={ig} showLabel={showInstagramLabel} />
      ))}

      {googleAccounts.map((g, i) => (
        <GoogleAccountSection key={g.account.id} data={g} showLabel={showGoogleLabel} isLast={i === googleAccounts.length - 1 && !hasGa4 && !hasGmb} />
      ))}

      {ga4Properties.map((p, i) => (
        <Ga4Section key={p.account.id} data={p} showLabel={showGa4Label} isLast={i === ga4Properties.length - 1 && !hasGmb} />
      ))}

      {gmbLocations.map((l, i) => (
        <GmbSection key={l.location.id} data={l} showLabel={showGmbLabel} isLast={i === gmbLocations.length - 1} />
      ))}

      <p className="mt-6 text-center text-[11px] text-muted-foreground">
        Relatório gerado automaticamente pela Sua Agência{sources && ` · dados de ${sources}`} sincronizados de hora em hora
      </p>
    </div>
  )
}

function AccountSection({ data, showLabel, isLast }: { data: PublicReportAccount; showLabel: boolean; isLast: boolean }) {
  const { account, metrics, prevMetrics, video, prevVideo, trend, campaignRows, adsetRows, adRows, ads, channelGroups, prevChannelGroups } = data
  const currency = account.currency ?? undefined
  const hasPrev = prevMetrics.spend > 0 || prevMetrics.impressions > 0
  const presentChannels = CHANNEL_ORDER.filter((ch) => channelGroups[ch])
  // As tabelas de campanha/conjunto/anúncio individuais continuam mostrando um rótulo só —
  // cada linha já tem o nome da campanha pra dar contexto, e o valor de "resultado" ali é bruto
  // por natureza (não dá pra segmentar linha a linha sem reescrever a tabela toda). O que mudou
  // agora são os CARDS de resumo, que são o que confundia o cliente ao empilhar tudo junto.
  const channelInfo = account.dominant_channel ? CHANNEL_INFO[account.dominant_channel] : null
  const resultLabel = channelInfo?.resultLabel ?? 'Resultados'
  const metricDefs: Record<string, MetricDefinition> = { ...METRICS, results: { ...METRICS.results, label: resultLabel } }

  const shimmedAds: AggregatedCreative[] = ads.map((c) => ({
    adId: c.adId,
    name: c.name,
    campaignName: c.campaignName,
    adsetName: null,
    objectType: c.objectType,
    thumbnailUrl: c.thumbnailUrl,
    imageUrl: c.imageUrl,
    videoId: c.videoId,
    metaAdId: c.metaAdId,
    previewUrl: c.previewUrl,
    channel: c.channel,
    engagement: c.engagement,
    costPerEngagement: c.engagement > 0 ? c.spend / c.engagement : null,
    spend: c.spend,
    impressions: c.impressions,
    clicks: c.clicks,
    results: c.results,
    ctr: c.ctr,
    cpc: c.cpc,
    costPerResult: c.costPerResult,
    videoPlays: 0,
    videoThruplay: 0,
    videoP25: 0,
    videoP50: 0,
    videoP75: 0,
    videoP95: 0,
    videoP100: 0,
    avgWatchTimeS: null,
    hookRate: c.hookRate,
    holdRate: c.holdRate,
    retentionRate: null,
  }))

  const hasVideo = video.thruplay > 0 || video.p25 > 0

  return (
    <div className={isLast ? 'mb-2' : 'mb-8 border-b pb-8'}>
      {showLabel && (
        <div className="mb-4 flex items-center gap-2">
          <span className="text-base">📣</span>
          <h3 className="text-sm font-semibold">{account.account_name}</h3>
        </div>
      )}

      {account.latest_recommendation && (
        <div className="mb-6 print:hidden">
          <h3 className="mb-2 text-sm font-semibold text-muted-foreground">Resumo executivo</h3>
          <p className="text-sm leading-relaxed">{account.latest_recommendation}</p>
        </div>
      )}

      {presentChannels.length > 1 && (
        <div className="mb-6">
          <h3 className="mb-3 text-sm font-semibold text-muted-foreground">Meta Ads — visão geral</h3>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {ACCOUNT_METRICS.map((key) => (
              <MetricCard
                key={key}
                definition={METRICS[key]}
                value={metrics[key as keyof typeof metrics] as number | null}
                previousValue={hasPrev ? (prevMetrics[key as keyof typeof prevMetrics] as number | null) : null}
                currency={currency}
                showComparison={hasPrev}
              />
            ))}
          </div>
        </div>
      )}

      {presentChannels.map((channel) => (
        <ChannelGroupSection
          key={channel}
          channel={channel}
          group={channelGroups[channel]!}
          prevGroup={prevChannelGroups[channel]}
          currency={currency}
          // Se só existe UM objetivo rodando na conta, mostra Alcance/Frequência aqui dentro
          // (não faz sentido duplicar num bloco "visão geral" separado pra um público só).
          showAccountReach={presentChannels.length === 1}
          accountMetrics={metrics}
          prevAccountMetrics={prevMetrics}
          hasPrev={hasPrev}
        />
      ))}

      {Number(metrics.landing_page_views ?? 0) > 0 && (
      <div className="mb-6">
        <h3 className="mb-3 text-sm font-semibold text-muted-foreground" title="Visualizações e custo de página de destino só fazem sentido para anúncios com link para um site">
          Site (quando o anúncio leva a uma página)
        </h3>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {SITE_METRICS.map((key) => (
            <MetricCard
              key={key}
              definition={metricDefs[key]}
              value={metrics[key as keyof typeof metrics] as number | null}
              previousValue={hasPrev ? (prevMetrics[key as keyof typeof prevMetrics] as number | null) : null}
              currency={currency}
              showComparison={hasPrev}
            />
          ))}
        </div>
      </div>
      )}

      {trend.length > 1 && (
      <div className="mb-6 print:break-inside-avoid">
        <h3 className="mb-3 text-sm font-semibold text-muted-foreground">Evolução do investimento no período</h3>
        <TrendChart points={trend} />
      </div>
      )}

      {hasVideo && (
        <div className="mb-6">
          <h3 className="mb-3 text-sm font-semibold text-muted-foreground">Engajamento com vídeo</h3>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
            <VideoStat label="Thruplays" value={video.thruplay} previous={hasPrev ? prevVideo.thruplay : null} />
            <VideoStat label="Reproduções de 25%" value={video.p25} previous={hasPrev ? prevVideo.p25 : null} />
            <VideoStat label="Reproduções de 50%" value={video.p50} previous={hasPrev ? prevVideo.p50 : null} />
            <VideoStat label="Reproduções de 75%" value={video.p75} previous={hasPrev ? prevVideo.p75 : null} />
            <VideoStat label="Reproduções de 95%" value={video.p95} previous={hasPrev ? prevVideo.p95 : null} />
          </div>
        </div>
      )}

      {campaignRows.length > 0 && (
      <div className="mb-6">
        <h3 className="mb-3 text-sm font-semibold text-muted-foreground">Campanhas ativas no período ({campaignRows.length})</h3>
        <EntityMetricsTable
          rows={campaignRows.map(toEntityRow)}
          loading={false}
          currency={currency}
          nameLabel="Campanha"
          emptyLabel="Nenhuma campanha com atividade no período."
          resultsLabel={resultLabel}
          costPerResultLabel={`Custo por ${resultLabel.toLowerCase()}`}
        />
      </div>
      )}

      {adsetRows.length > 0 && (
      <div className="mb-6">
        <h3 className="mb-3 text-sm font-semibold text-muted-foreground">Conjuntos de anúncios ativos no período ({adsetRows.length})</h3>
        <EntityMetricsTable
          rows={adsetRows.map(toEntityRow)}
          loading={false}
          currency={currency}
          nameLabel="Conjunto"
          secondaryLabel="Campanha"
          emptyLabel="Nenhum conjunto com atividade no período."
          resultsLabel={resultLabel}
          costPerResultLabel={`Custo por ${resultLabel.toLowerCase()}`}
        />
      </div>
      )}

      {adRows.length > 0 && (
      <div className="mb-6">
        <h3 className="mb-3 text-sm font-semibold text-muted-foreground">Anúncios ativos no período ({adRows.length})</h3>
        <EntityMetricsTable
          rows={adRows.map(toEntityRow)}
          loading={false}
          currency={currency}
          nameLabel="Anúncio"
          secondaryLabel="Conjunto"
          emptyLabel="Nenhum anúncio com atividade no período."
          resultsLabel={resultLabel}
          costPerResultLabel={`Custo por ${resultLabel.toLowerCase()}`}
        />
      </div>
      )}

      {shimmedAds.length > 0 && (
        <div>
          <h3 className="mb-3 text-sm font-semibold text-muted-foreground">Criativos em destaque</h3>
          {/* print:grid-cols-4: no PDF (window.print()), o viewport simulado da página impressa
              é estreito demais pra disparar o breakpoint md — sem isso os cards caíam pra 2
              colunas e as imagens dos anúncios saíam bem maiores do que no relatório na tela. */}
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 print:grid-cols-4 print:gap-2">
            {shimmedAds.map((c) => (
              <CreativeCard key={c.adId} creative={c} currency={currency} metaAccountId={account.meta_account_id} />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

const GOOGLE_TABLE_LABELS: Record<string, string> = {
  name: 'Nome',
  campaign: 'Campanha',
  channelType: 'Tipo',
  text: 'Palavra-chave',
  matchType: 'Correspondência',
  qualityScore: 'Qualidade',
  term: 'Termo de pesquisa',
  adType: 'Tipo de anúncio',
  adStrength: 'Força',
  device: 'Dispositivo',
  ageRange: 'Idade',
  gender: 'Gênero',
  city: 'Cidade',
  region: 'Estado',
  title: 'Título',
  views: 'Views',
  spend: 'Custo',
  impressions: 'Impr.',
  clicks: 'Cliques',
  ctr: 'CTR',
  cpc: 'CPC',
  conversions: 'Conversões',
  costPerConversion: 'Custo/conv.',
  conversionsValue: 'Valor de conversão',
}
const GOOGLE_NUMERIC_KEYS = new Set(['spend', 'impressions', 'clicks', 'ctr', 'cpc', 'conversions', 'costPerConversion', 'conversionsValue', 'views', 'qualityScore'])
const GOOGLE_CURRENCY_KEYS = new Set(['spend', 'cpc', 'costPerConversion', 'conversionsValue'])
const GOOGLE_PERCENT_KEYS = new Set(['ctr'])

function GoogleSimpleTable({ title, rows, currency }: { title: string; rows: PublicGoogleReportRow[]; currency?: string }) {
  if (rows.length === 0) return null
  const columns = Object.keys(rows[0])
  return (
    <div className="mb-6">
      <h3 className="mb-3 text-sm font-semibold text-muted-foreground">{title}</h3>
      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full min-w-max text-xs">
          <thead>
            <tr className="border-b bg-muted/40 text-left text-muted-foreground">
              {columns.map((c) => (
                <th key={c} className={`px-3 py-2 font-medium ${GOOGLE_NUMERIC_KEYS.has(c) ? 'text-right' : ''}`}>
                  {GOOGLE_TABLE_LABELS[c] ?? c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className="border-b last:border-0">
                {columns.map((c) => {
                  const v = r[c]
                  if (GOOGLE_CURRENCY_KEYS.has(c)) {
                    return (
                      <td key={c} className="px-3 py-2 text-right tabular-nums">
                        {formatMetricValue(typeof v === 'number' ? v : null, 'currency', currency)}
                      </td>
                    )
                  }
                  if (GOOGLE_PERCENT_KEYS.has(c)) {
                    return (
                      <td key={c} className="px-3 py-2 text-right tabular-nums">
                        {formatMetricValue(typeof v === 'number' ? v : null, 'percentage')}
                      </td>
                    )
                  }
                  if (GOOGLE_NUMERIC_KEYS.has(c)) {
                    return (
                      <td key={c} className="px-3 py-2 text-right tabular-nums">
                        {formatMetricValue(typeof v === 'number' ? v : null, 'decimal')}
                      </td>
                    )
                  }
                  return (
                    <td key={c} className="max-w-56 truncate px-3 py-2">
                      {v ?? '—'}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function ChannelGroupSection({
  channel,
  group,
  prevGroup,
  currency,
  showAccountReach,
  accountMetrics,
  prevAccountMetrics,
  hasPrev,
}: {
  channel: PublicReportChannel
  group: PublicReportChannelGroup
  prevGroup?: PublicReportChannelGroup
  currency?: string
  showAccountReach: boolean
  accountMetrics: PublicReportAccount['metrics']
  prevAccountMetrics: PublicReportAccount['prevMetrics']
  hasPrev: boolean
}) {
  const meta = CHANNEL_GROUP_META[channel]
  const defs = channelMetricDefs(channel, group)
  // Alcance/Frequência são medidos no nível da conta (não dá pra separar por objetivo sem uma
  // chamada extra à Meta por grupo) — quando só tem um objetivo rodando, mostra aqui dentro pra
  // não deixar esse dado de fora do bloco.
  const extraDefs = showAccountReach ? [METRICS.reach, METRICS.frequency] : []

  return (
    <div className="mb-6 print:break-inside-avoid">
      <h3 className="mb-3 flex items-center gap-1.5 text-sm font-semibold text-muted-foreground">
        <span>{meta.emoji}</span> {meta.label}
        {group.campaignCount > 0 && <span className="font-normal text-muted-foreground/70">({group.campaignCount} conjunto{group.campaignCount > 1 ? 's' : ''})</span>}
      </h3>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {defs.map((d) => (
          <MetricCard
            key={d.key}
            definition={d}
            value={group[d.key as keyof PublicReportChannelGroup] as number | null}
            previousValue={hasPrev ? ((prevGroup?.[d.key as keyof PublicReportChannelGroup] as number | null) ?? null) : null}
            currency={currency}
            showComparison={hasPrev}
          />
        ))}
        {extraDefs.map((d) => (
          <MetricCard
            key={d.key}
            definition={d}
            value={accountMetrics[d.key as keyof typeof accountMetrics] as number | null}
            previousValue={hasPrev ? (prevAccountMetrics[d.key as keyof typeof prevAccountMetrics] as number | null) : null}
            currency={currency}
            showComparison={hasPrev}
          />
        ))}
      </div>
    </div>
  )
}

function GoogleAccountSection({ data, showLabel, isLast }: { data: PublicGoogleReportAccount; showLabel: boolean; isLast: boolean }) {
  const { account, metrics, prevMetrics, trend, campaignRows, adGroupRows, keywordRows, searchTermRows, adRows, deviceRows, ageRows, genderRows, locationRows, videoRows, productRows, diagnosis } = data
  const currency = account.currency ?? undefined
  const hasPrev = prevMetrics.spend > 0 || prevMetrics.impressions > 0
  const hasValue = metrics.conversions_value > 0

  return (
    <div className={isLast ? 'mb-2' : 'mb-8 border-b pb-8'}>
      {showLabel && (
        <div className="mb-4 flex items-center gap-2">
          <span className="text-base">🔍</span>
          <h3 className="text-sm font-semibold">{account.name}</h3>
        </div>
      )}

      <div className="mb-6">
        <h3 className="mb-3 text-sm font-semibold text-muted-foreground">Google Ads</h3>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <MetricCard definition={METRICS.spend} value={metrics.spend} previousValue={hasPrev ? prevMetrics.spend : null} currency={currency} showComparison={hasPrev} />
          <MetricCard definition={METRICS.impressions} value={metrics.impressions} previousValue={hasPrev ? prevMetrics.impressions : null} showComparison={hasPrev} />
          <MetricCard definition={METRICS.clicks} value={metrics.clicks} previousValue={hasPrev ? prevMetrics.clicks : null} showComparison={hasPrev} />
          <MetricCard definition={METRICS.ctr} value={metrics.ctr} previousValue={hasPrev ? prevMetrics.ctr : null} showComparison={hasPrev} />
          <MetricCard definition={METRICS.cpc} value={metrics.cpc} previousValue={hasPrev ? prevMetrics.cpc : null} currency={currency} showComparison={hasPrev} />
          <MetricCard
            definition={METRICS.cpm}
            value={metrics.impressions > 0 ? (metrics.spend / metrics.impressions) * 1000 : null}
            previousValue={hasPrev && prevMetrics.impressions > 0 ? (prevMetrics.spend / prevMetrics.impressions) * 1000 : null}
            currency={currency}
            showComparison={hasPrev}
          />
          <MetricCard definition={METRICS.google_conversions} value={metrics.conversions} previousValue={hasPrev ? prevMetrics.conversions : null} showComparison={hasPrev} />
          <MetricCard
            definition={METRICS.google_conversion_rate}
            value={metrics.clicks > 0 ? (metrics.conversions / metrics.clicks) * 100 : null}
            previousValue={hasPrev && prevMetrics.clicks > 0 ? (prevMetrics.conversions / prevMetrics.clicks) * 100 : null}
            showComparison={hasPrev}
          />
          <MetricCard definition={METRICS.google_cost_per_conversion} value={metrics.cost_per_conversion} previousValue={hasPrev ? prevMetrics.cost_per_conversion : null} currency={currency} showComparison={hasPrev} />
          {hasValue && (
            <>
              <MetricCard definition={METRICS.google_conversions_value} value={metrics.conversions_value} previousValue={hasPrev ? prevMetrics.conversions_value : null} currency={currency} showComparison={hasPrev} />
              <MetricCard definition={METRICS.google_roas} value={metrics.spend > 0 ? metrics.conversions_value / metrics.spend : null} previousValue={hasPrev && prevMetrics.spend > 0 ? prevMetrics.conversions_value / prevMetrics.spend : null} showComparison={hasPrev} />
            </>
          )}
        </div>
      </div>

      {trend.length > 1 && (
        <div className="mb-6 print:break-inside-avoid">
          <h3 className="mb-3 text-sm font-semibold text-muted-foreground">Evolução do investimento no período</h3>
          <TrendChart points={trend.map((t) => ({ date: t.date, value: t.spend }))} />
        </div>
      )}

      {diagnosis.length > 0 && (
        <div className="mb-6 space-y-2">
          <h3 className="mb-1 text-sm font-semibold text-muted-foreground">Diagnóstico</h3>
          {diagnosis.map((d, i) => (
            <div key={i} className="rounded-lg border border-indigo-200 bg-indigo-50/40 p-3 text-sm">
              <p className="text-xs font-semibold text-indigo-700">{d.campaign} — {d.headline}</p>
              <p>{d.explanation}</p>
            </div>
          ))}
        </div>
      )}

      <GoogleSimpleTable title={`Campanhas (${campaignRows.length})`} rows={campaignRows} currency={currency} />
      <GoogleSimpleTable title={`Grupos de anúncios (${adGroupRows.length})`} rows={adGroupRows} currency={currency} />
      <GoogleSimpleTable title={`Palavras-chave (${keywordRows.length})`} rows={keywordRows} currency={currency} />
      <GoogleSimpleTable title={`Termos de pesquisa (${searchTermRows.length})`} rows={searchTermRows} currency={currency} />
      <GoogleSimpleTable title={`Anúncios (${adRows.length})`} rows={adRows} currency={currency} />
      <GoogleSimpleTable title="Dispositivos" rows={deviceRows} currency={currency} />
      <GoogleSimpleTable title="Idade" rows={ageRows} currency={currency} />
      <GoogleSimpleTable title="Gênero" rows={genderRows} currency={currency} />
      <GoogleSimpleTable title="Localização" rows={locationRows} currency={currency} />
      <GoogleSimpleTable title="Vídeos (YouTube)" rows={videoRows} currency={currency} />
      <GoogleSimpleTable title="Produtos (Shopping)" rows={productRows} currency={currency} />
    </div>
  )
}

function Ga4Section({ data, showLabel, isLast }: { data: PublicGa4ReportProperty; showLabel: boolean; isLast: boolean }) {
  const { account, metrics, prevMetrics, trend, byChannel } = data
  const currency = account.currency_code ?? undefined
  const hasPrev = prevMetrics.sessions > 0
  const hasRevenue = metrics.total_revenue > 0 || prevMetrics.total_revenue > 0

  return (
    <div className={isLast ? 'mb-2' : 'mb-8 border-b pb-8'}>
      {showLabel && (
        <div className="mb-4 flex items-center gap-2">
          <span className="text-base">📈</span>
          <h3 className="text-sm font-semibold">{account.property_name}</h3>
        </div>
      )}

      <div className="mb-6">
        <h3 className="mb-3 text-sm font-semibold text-muted-foreground">Google Analytics 4</h3>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <MetricCard definition={METRICS.ga4_sessions} value={metrics.sessions} previousValue={hasPrev ? prevMetrics.sessions : null} showComparison={hasPrev} />
          <MetricCard definition={METRICS.ga4_users} value={metrics.active_users} previousValue={hasPrev ? prevMetrics.active_users : null} showComparison={hasPrev} />
          <MetricCard definition={METRICS.ga4_new_users} value={metrics.new_users} previousValue={hasPrev ? prevMetrics.new_users : null} showComparison={hasPrev} />
          <MetricCard definition={METRICS.ga4_engagement_rate} value={metrics.engagement_rate} previousValue={hasPrev ? prevMetrics.engagement_rate : null} showComparison={hasPrev} />
          <MetricCard definition={METRICS.ga4_screen_page_views} value={metrics.screen_page_views} previousValue={hasPrev ? prevMetrics.screen_page_views : null} showComparison={hasPrev} />
          <MetricCard definition={METRICS.ga4_views_per_session} value={metrics.views_per_session} previousValue={hasPrev ? prevMetrics.views_per_session : null} showComparison={hasPrev} />
          <MetricCard definition={METRICS.ga4_event_count} value={metrics.event_count} previousValue={hasPrev ? prevMetrics.event_count : null} showComparison={hasPrev} />
          <MetricCard definition={METRICS.ga4_key_events} value={metrics.key_events} previousValue={hasPrev ? prevMetrics.key_events : null} showComparison={hasPrev} />
          {hasRevenue && (
            <MetricCard definition={METRICS.ga4_revenue} value={metrics.total_revenue} previousValue={hasPrev ? prevMetrics.total_revenue : null} currency={currency} showComparison={hasPrev} />
          )}
        </div>
      </div>

      {trend.length > 1 && (
        <div className="mb-6 print:break-inside-avoid">
          <h3 className="mb-3 text-sm font-semibold text-muted-foreground">Evolução de sessões no período</h3>
          <TrendChart points={trend.map((t) => ({ date: t.date, value: t.sessions }))} />
        </div>
      )}

      {byChannel.length > 0 && (
        <div className="mb-6">
          <h3 className="mb-3 text-sm font-semibold text-muted-foreground">Canais de aquisição</h3>
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full min-w-max text-xs">
              <thead>
                <tr className="border-b bg-muted/40 text-left text-muted-foreground">
                  <th className="px-3 py-2 font-medium">Canal</th>
                  <th className="px-3 py-2 text-right font-medium">Sessões</th>
                  <th className="px-3 py-2 text-right font-medium">Usuários</th>
                  <th className="px-3 py-2 text-right font-medium">Taxa de engajamento</th>
                  <th className="px-3 py-2 text-right font-medium">Eventos-chave</th>
                  {hasRevenue && <th className="px-3 py-2 text-right font-medium">Receita</th>}
                </tr>
              </thead>
              <tbody>
                {byChannel.map((c, i) => {
                  const engRate = c.sessions > 0 ? (c.engagedSessions / c.sessions) * 100 : null
                  return (
                    <tr key={i} className="border-b last:border-0">
                      <td className="px-3 py-2">{channelGroupLabel(c.channel)}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{formatMetricValue(c.sessions, 'integer')}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{formatMetricValue(c.activeUsers, 'integer')}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{formatMetricValue(engRate, 'percentage')}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{formatMetricValue(c.keyEvents, 'decimal')}</td>
                      {hasRevenue && (
                        <td className="px-3 py-2 text-right tabular-nums">
                          {c.revenue > 0 ? formatMetricValue(c.revenue, 'currency', currency) : '—'}
                        </td>
                      )}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {data.bySourceMedium.length > 0 && (
        <Ga4SimpleTable
          title="Origem e mídia da sessão"
          columns={[
            { key: 'source', label: 'Origem' },
            { key: 'medium', label: 'Mídia' },
            { key: 'sessions', label: 'Sessões', numeric: true },
            { key: 'engagementRate', label: 'Taxa de engajamento', percent: true },
            { key: 'eventCount', label: 'Eventos', numeric: true },
            { key: 'keyEvents', label: 'Eventos-chave', numeric: true },
            ...(hasRevenue ? [{ key: 'revenue' as const, label: 'Receita', currency: true }] : []),
          ]}
          rows={data.bySourceMedium}
          currency={currency}
        />
      )}

      {data.byLandingPage.length > 0 && (
        <Ga4SimpleTable
          title="Páginas de destino"
          columns={[
            { key: 'page', label: 'Página' },
            { key: 'sessions', label: 'Sessões', numeric: true },
            { key: 'screenPageViews', label: 'Visualizações', numeric: true },
            { key: 'engagementRate', label: 'Taxa de engajamento', percent: true },
            { key: 'keyEvents', label: 'Eventos-chave', numeric: true },
          ]}
          rows={data.byLandingPage}
          currency={currency}
        />
      )}

      {(data.byDevice.length > 0 || data.byCountry.length > 0) && (
        <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-2">
          {data.byDevice.length > 0 && (
            <Ga4SimpleTable
              title="Dispositivos"
              columns={[
                { key: 'device', label: 'Dispositivo' },
                { key: 'sessions', label: 'Sessões', numeric: true },
                { key: 'activeUsers', label: 'Usuários', numeric: true },
              ]}
              rows={data.byDevice.map((d) => ({ ...d, device: deviceCategoryLabel(d.device) }))}
              currency={currency}
              compact
            />
          )}
          {data.byCountry.length > 0 && (
            <Ga4SimpleTable
              title="Países"
              columns={[
                { key: 'country', label: 'País' },
                { key: 'sessions', label: 'Sessões', numeric: true },
                { key: 'activeUsers', label: 'Usuários', numeric: true },
              ]}
              rows={data.byCountry}
              currency={currency}
              compact
            />
          )}
        </div>
      )}

      {data.byCity.length > 0 && (
        <Ga4SimpleTable
          title="Cidades"
          columns={[
            { key: 'city', label: 'Cidade' },
            { key: 'sessions', label: 'Sessões', numeric: true },
            { key: 'activeUsers', label: 'Usuários', numeric: true },
          ]}
          rows={data.byCity}
          currency={currency}
          compact
        />
      )}

      {data.byDemographics.length > 0 && (
        <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="print:break-inside-avoid">
            <p className="mb-2 text-xs font-semibold text-muted-foreground">Audiência por idade e gênero</p>
            <DemographicsBarChart
              rows={data.byDemographics.map((d) => ({ age: d.ageBracket, gender: ga4GenderCode(d.gender), value: d.activeUsers }))}
            />
          </div>
          <div className="print:break-inside-avoid">
            <p className="mb-2 text-xs font-semibold text-muted-foreground">Usuários por gênero</p>
            <GenderPieChart
              rows={data.byDemographics.map((d) => ({ age: d.ageBracket, gender: ga4GenderCode(d.gender), value: d.activeUsers }))}
            />
          </div>
        </div>
      )}
    </div>
  )
}

/** Pizza simples de 2 fatias via conic-gradient — não vale a pena puxar biblioteca de gráfico
 * só pra isso, e o GenderPieChart existente é específico do formato de gênero do GA4. */
function TwoSlicePie({ a, b, colorA = '#22c55e', colorB = '#3b82f6' }: { a: { label: string; value: number }; b: { label: string; value: number }; colorA?: string; colorB?: string }) {
  const total = a.value + b.value
  if (total === 0) return <p className="text-xs text-muted-foreground">Sem dados suficientes nesse período.</p>
  const pctA = (a.value / total) * 100
  return (
    <div className="flex items-center gap-4 print:break-inside-avoid">
      <div
        className="size-24 shrink-0 rounded-full"
        style={{ background: `conic-gradient(${colorA} 0% ${pctA}%, ${colorB} ${pctA}% 100%)` }}
      />
      <div className="space-y-1 text-xs">
        <div className="flex items-center gap-1.5">
          <span className="inline-block size-2.5 rounded-full" style={{ background: colorA }} />
          {a.label}: <strong className="tabular-nums">{pctA.toFixed(1)}%</strong>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="inline-block size-2.5 rounded-full" style={{ background: colorB }} />
          {b.label}: <strong className="tabular-nums">{(100 - pctA).toFixed(1)}%</strong>
        </div>
      </div>
    </div>
  )
}

function GmbSection({ data, showLabel, isLast }: { data: PublicGmbReportLocation; showLabel: boolean; isLast: boolean }) {
  const { location, metrics, prevMetrics, trend, currentRating, currentTotalReviews, reviewsThisPeriod, negativeReviewsThisPeriod, avgRatingThisPeriod, latestNegativeReview } = data
  const hasPrev = prevMetrics.total_views > 0
  const desktopViews = metrics.desktop_views ?? 0
  const mobileViews = metrics.mobile_views ?? 0

  return (
    <div className={isLast ? 'mb-2' : 'mb-8 border-b pb-8'}>
      {showLabel && (
        <div className="mb-4 flex items-center gap-2">
          <span className="text-base">📍</span>
          <h3 className="text-sm font-semibold">{location.title}</h3>
        </div>
      )}

      <div className="mb-6">
        <h3 className="mb-3 text-sm font-semibold text-muted-foreground">Google Meu Negócio</h3>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <MetricCard definition={METRICS.gmb_total_views} value={metrics.total_views} previousValue={hasPrev ? prevMetrics.total_views : null} showComparison={hasPrev} />
          <MetricCard definition={METRICS.gmb_search_views} value={metrics.search_views} previousValue={hasPrev ? prevMetrics.search_views : null} showComparison={hasPrev} />
          <MetricCard definition={METRICS.gmb_maps_views} value={metrics.maps_views} previousValue={hasPrev ? prevMetrics.maps_views : null} showComparison={hasPrev} />
          <MetricCard definition={METRICS.gmb_total_actions} value={metrics.total_actions} previousValue={hasPrev ? prevMetrics.total_actions : null} showComparison={hasPrev} />
          <MetricCard definition={METRICS.gmb_website_clicks} value={metrics.website_clicks} previousValue={hasPrev ? prevMetrics.website_clicks : null} showComparison={hasPrev} />
          <MetricCard definition={METRICS.gmb_call_clicks} value={metrics.call_clicks} previousValue={hasPrev ? prevMetrics.call_clicks : null} showComparison={hasPrev} />
          <MetricCard definition={METRICS.gmb_direction_requests} value={metrics.direction_requests} previousValue={hasPrev ? prevMetrics.direction_requests : null} showComparison={hasPrev} />
          <MetricCard definition={METRICS.gmb_bookings} value={metrics.bookings} previousValue={hasPrev ? prevMetrics.bookings : null} showComparison={hasPrev} />
        </div>
      </div>

      {trend.length > 1 && (
        <div className="mb-6 print:break-inside-avoid">
          <h3 className="mb-3 text-sm font-semibold text-muted-foreground">Evolução de visualizações no período</h3>
          <TrendChart points={trend.map((t) => ({ date: t.date, value: t.searchViews + t.mapsViews }))} />
        </div>
      )}

      <div className="mb-6 grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="print:break-inside-avoid">
          <h3 className="mb-3 text-sm font-semibold text-muted-foreground">Visualizações de pesquisa e no Maps</h3>
          <TwoSlicePie a={{ label: 'Pesquisas', value: metrics.search_views }} b={{ label: 'Maps', value: metrics.maps_views }} />
        </div>
        {(desktopViews > 0 || mobileViews > 0) && (
          <div className="print:break-inside-avoid">
            <h3 className="mb-3 text-sm font-semibold text-muted-foreground">Visualizações em computadores e dispositivos móveis</h3>
            <TwoSlicePie a={{ label: 'Desktop', value: desktopViews }} b={{ label: 'Móvel', value: mobileViews }} colorA="#22c55e" colorB="#3b82f6" />
          </div>
        )}
      </div>

      <div>
        <h3 className="mb-3 text-sm font-semibold text-muted-foreground">Avaliações no Google</h3>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <div className="rounded-lg border p-3">
            <p className="text-xs text-muted-foreground">Nota atual</p>
            <p className="text-lg font-semibold">{currentRating != null ? `${currentRating.toFixed(1)} ★` : '—'}</p>
            <p className="text-[11px] text-muted-foreground">{currentTotalReviews} avaliações no total{currentTotalReviews >= 50 ? ' (últimas sincronizadas)' : ''}</p>
          </div>
          <div className="rounded-lg border p-3">
            <p className="text-xs text-muted-foreground">Avaliações no período</p>
            <p className="text-lg font-semibold tabular-nums">{reviewsThisPeriod}</p>
            {avgRatingThisPeriod != null && <p className="text-[11px] text-muted-foreground">nota média {avgRatingThisPeriod.toFixed(1)} no período</p>}
          </div>
          <div className="rounded-lg border p-3 col-span-2">
            <p className="text-xs text-muted-foreground">Avaliação negativa no período</p>
            {negativeReviewsThisPeriod > 0 ? (
              <>
                <p className="text-lg font-semibold text-red-600">{negativeReviewsThisPeriod} negativa{negativeReviewsThisPeriod > 1 ? 's' : ''}</p>
                {latestNegativeReview && (
                  <p className="text-[11px] text-muted-foreground">
                    "{latestNegativeReview.comment ?? 'sem comentário'}" — {latestNegativeReview.reviewerName ?? 'anônimo'} ({latestNegativeReview.starRating}★)
                  </p>
                )}
              </>
            ) : (
              <p className="text-sm font-medium text-emerald-600">Nenhuma no período 🎉</p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

interface Ga4TableColumn {
  key: string
  label: string
  numeric?: boolean
  percent?: boolean
  currency?: boolean
}

function Ga4SimpleTable<T extends object>({
  title,
  columns,
  rows,
  currency,
  compact = false,
}: {
  title: string
  columns: Ga4TableColumn[]
  rows: T[]
  currency?: string
  compact?: boolean
}) {
  return (
    <div className={compact ? '' : 'mb-6'}>
      <p className="mb-2 text-xs font-semibold text-muted-foreground">{title}</p>
      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full min-w-max text-xs">
          <thead>
            <tr className="border-b bg-muted/40 text-left text-muted-foreground">
              {columns.map((c) => (
                <th key={c.key} className={`px-3 py-2 font-medium ${c.numeric || c.percent || c.currency ? 'text-right' : ''}`}>
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className="border-b last:border-0">
                {columns.map((c) => {
                  const v = (r as Record<string, string | number | null | undefined>)[c.key]
                  if (c.currency) {
                    return (
                      <td key={c.key} className="px-3 py-2 text-right tabular-nums">
                        {formatMetricValue(typeof v === 'number' ? v : null, 'currency', currency)}
                      </td>
                    )
                  }
                  if (c.percent) {
                    return (
                      <td key={c.key} className="px-3 py-2 text-right tabular-nums">
                        {formatMetricValue(typeof v === 'number' ? v : null, 'percentage')}
                      </td>
                    )
                  }
                  if (c.numeric) {
                    return (
                      <td key={c.key} className="px-3 py-2 text-right tabular-nums">
                        {formatMetricValue(typeof v === 'number' ? v : null, 'integer')}
                      </td>
                    )
                  }
                  return (
                    <td key={c.key} className="max-w-56 truncate px-3 py-2">
                      {v || '—'}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function InstagramSection({ data: instagram, showLabel }: { data: PublicReportInstagramAccount; showLabel: boolean }) {
  return (
    <div className="mb-8 border-b pb-8 last:mb-2 last:border-0 last:pb-0">
      <div className="mb-4 flex items-center gap-2">
        <span className="text-base">📷</span>
        <div>
          <h3 className="text-sm font-semibold">Instagram{showLabel && instagram.username ? ` · @${instagram.username}` : ''}</h3>
          {!showLabel && instagram.username && <p className="text-xs text-muted-foreground">@{instagram.username} · dados orgânicos (não pagos)</p>}
        </div>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-3">
        <VideoStat label="Número de seguidores" value={instagram.current.follower_count ?? 0} previous={null} />
        <VideoStat label="Alcance" value={instagram.current.reach} previous={instagram.previous.reach} />
        <VideoStat label="Visitas ao perfil" value={instagram.current.profile_views} previous={instagram.previous.profile_views} />
        <VideoStat label="Curtidas" value={instagram.current.likes} previous={instagram.previous.likes} />
        <VideoStat label="Comentários" value={instagram.current.comments} previous={instagram.previous.comments} />
        <VideoStat label="Compartilhamentos" value={instagram.current.shares} previous={instagram.previous.shares} />
        <VideoStat label="Salvamentos" value={instagram.current.saves} previous={instagram.previous.saves} />
      </div>

      {instagram.demographics.length > 0 && (
        <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="print:break-inside-avoid">
            <p className="mb-2 text-xs font-semibold text-muted-foreground">Audiência por idade e gênero</p>
            <DemographicsBarChart rows={instagram.demographics} />
          </div>
          <div className="print:break-inside-avoid">
            <p className="mb-2 text-xs font-semibold text-muted-foreground">Seguidores por gênero</p>
            <GenderPieChart rows={instagram.demographics} />
          </div>
        </div>
      )}

      {instagram.posts.length > 0 && (
        <div className="mb-6">
          <p className="mb-2 text-xs font-semibold text-muted-foreground">Dados orgânicos de postagens</p>
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full min-w-max text-xs">
              <thead>
                <tr className="border-b bg-muted/40 text-left text-muted-foreground">
                  <th className="px-3 py-2 font-medium">Postagem</th>
                  <th className="px-3 py-2 font-medium">Tipo</th>
                  <th className="px-3 py-2 text-right font-medium">Visualizações</th>
                  <th className="px-3 py-2 text-right font-medium">Alcance</th>
                  <th className="px-3 py-2 text-right font-medium">Interações</th>
                  <th className="px-3 py-2 text-right font-medium">Curtidas</th>
                  <th className="px-3 py-2 text-right font-medium">Comentários</th>
                  <th className="px-3 py-2 text-right font-medium">Salvo</th>
                  <th className="px-3 py-2 text-right font-medium">Compart.</th>
                </tr>
              </thead>
              <tbody>
                {instagram.posts.map((p) => (
                  <tr key={p.id} className="border-b last:border-0">
                    <td className="px-3 py-2">
                      <a
                        href={p.permalink ?? undefined}
                        target="_blank"
                        rel="noreferrer"
                        className="flex max-w-64 items-center gap-2 hover:underline"
                      >
                        {p.thumbnailUrl && (
                          <img src={p.thumbnailUrl} alt="" className="size-9 shrink-0 rounded-md object-cover" />
                        )}
                        <span className="truncate">{p.caption ? p.caption.slice(0, 60) : '—'}</span>
                      </a>
                    </td>
                    <td className="px-3 py-2 text-muted-foreground">{p.mediaType === 'VIDEO' ? 'Reels' : p.mediaType === 'CAROUSEL_ALBUM' ? 'Carrossel' : 'Imagem'}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{formatMetricValue(p.views, 'integer')}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{formatMetricValue(p.reach, 'integer')}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{formatMetricValue(p.totalInteractions, 'integer')}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{formatMetricValue(p.likes, 'integer')}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{formatMetricValue(p.comments, 'integer')}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{formatMetricValue(p.saved, 'integer')}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{formatMetricValue(p.shares, 'integer')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {(instagram.bestDay.length > 0 || instagram.bestHour.length > 0) && (
        <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-2">
          {instagram.bestDay.length > 0 && (
            <div className="print:break-inside-avoid">
              <p className="mb-2 text-xs font-semibold text-muted-foreground">Melhor dia para postagens</p>
              <SimpleBarChart
                labels={instagram.bestDay.map((d) => WEEKDAY_LABELS[d.dow] ?? String(d.dow))}
                values={instagram.bestDay.map((d) => d.value)}
              />
            </div>
          )}
          {instagram.bestHour.length > 0 && (
            <div className="print:break-inside-avoid">
              <p className="mb-2 text-xs font-semibold text-muted-foreground">Melhor horário para postagens</p>
              <SimpleBarChart
                labels={instagram.bestHour.map((h) => `${h.hour}h`)}
                values={instagram.bestHour.map((h) => h.value)}
              />
            </div>
          )}
        </div>
      )}

      {instagram.stories.length > 0 && (
        <div>
          <p className="mb-2 text-xs font-semibold text-muted-foreground">Stories</p>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4 print:grid-cols-4 print:gap-2">
            {instagram.stories.map((s) => (
              <div key={`${s.id}-${s.snapshotDate}`} className="overflow-hidden rounded-lg border text-xs">
                {s.mediaUrl && (
                  <div className="aspect-[9/16] w-full bg-muted">
                    {s.mediaType === 'VIDEO' ? (
                      <video src={s.mediaUrl} controls playsInline preload="metadata" className="size-full object-cover" />
                    ) : (
                      <img src={s.mediaUrl} alt="" className="size-full object-cover" />
                    )}
                  </div>
                )}
                <div className="p-3">
                  <div className="mb-1.5 flex items-center justify-between text-muted-foreground">
                    <span>{new Date(s.snapshotDate).toLocaleDateString('pt-BR')}</span>
                    <span>{s.mediaType === 'VIDEO' ? 'Vídeo' : 'Imagem'}</span>
                  </div>
                  <div className="space-y-1">
                    <StoryStat label="Visualizações" value={s.views} />
                    <StoryStat label="Alcance" value={s.reach} />
                    <StoryStat label="Interações" value={s.totalInteractions} />
                    <StoryStat label="Visitas ao perfil" value={s.profileVisits} />
                    <StoryStat label="Respostas" value={s.replies} />
                    <StoryStat label="Compartilhamentos" value={s.shares} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function StoryStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium tabular-nums">{formatMetricValue(value, 'integer')}</span>
    </div>
  )
}

function VideoStat({ label, value, previous }: { label: string; value: number; previous: number | null }) {
  const delta = previous !== null ? pctChange(value, previous) : null
  return (
    <Card className="gap-1 py-3">
      <CardContent className="px-4">
        <div className="text-lg font-semibold tracking-tight">{formatMetricValue(value, 'integer')}</div>
        <div className="text-xs text-muted-foreground">{label}</div>
        {delta !== null && (
          <div className={`mt-1 text-xs font-medium ${delta >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
            {delta >= 0 ? '+' : ''}
            {delta.toFixed(1)}%
          </div>
        )}
      </CardContent>
    </Card>
  )
}
