import type { EntityMetricRow } from '@/components/EntityMetricsTable'
import type { CreativeDailyRow } from '@/types'
import { calculatePercentage, computeHoldRate, computeHookRate, computeRetentionRate } from '@/lib/metrics'

/** Alcance/cliques únicos reais do período, vindos do cache agregado direto da Meta (ver
 * getCampaignReachCache) — chave é o mesmo id retornado por `keyOf` em aggregateByEntity. */
export interface ReachOverride {
  reach: number | null
  uniqueLinkClicks: number | null
}

interface DailyLike {
  spend: number | string | null
  impressions: number | string | null
  clicks: number | string | null
  results: number | string | null
  landing_page_views?: number | string | null
  add_to_cart?: number | string | null
  initiate_checkout?: number | string | null
  engagement?: number | string | null
  messaging_conversations?: number | string | null
  purchase_value?: number | string | null
  link_clicks?: number | string | null
  unique_link_clicks?: number | string | null
  reach?: number | string | null
  video_plays?: number | string | null
  video_thruplay?: number | string | null
  // Campanha só tem `status`; conjunto/anúncio têm `status` (bruto) e `effective_status` (real,
  // considera se um pai — conjunto/campanha — está pausado) — pega o que existir.
  status?: string | null
  effective_status?: string | null
  campaign_status?: string | null
}

/**
 * Agrega linhas diárias por entidade (campanha/conjunto/anúncio) somando o período selecionado.
 *
 * `reachCache`, quando fornecido, substitui o alcance/cliques-únicos por dado agregado real vindo
 * direto da Meta pro intervalo exato (não soma diária, que superestima essas métricas — auditoria
 * de 2026-08-31). Sem o cache (hoje só existe pra campanhas), cai de volta pra soma diária como
 * aproximação conhecida — mantém a tela funcionando, mas frequência/Connect Rate nesse caso
 * continuam sendo estimativas, não o valor exato da Meta.
 */
export function aggregateByEntity<T extends DailyLike>(
  rows: T[],
  keyOf: (row: T) => string | number,
  nameOf: (row: T) => string,
  secondaryOf?: (row: T) => string | null | undefined,
  reachCache?: Map<string | number, ReachOverride>,
): EntityMetricRow[] {
  const map = new Map<string | number, EntityMetricRow>()
  for (const row of rows) {
    const key = keyOf(row)
    const acc = map.get(key) ?? {
      key,
      name: nameOf(row),
      secondary: secondaryOf?.(row) ?? null,
      spend: 0,
      impressions: 0,
      clicks: 0,
      results: 0,
      landingPageViews: 0,
      addToCart: 0,
      initiateCheckout: 0,
      engagement: 0,
      messagingConversations: 0,
      purchaseValue: 0,
      linkClicks: 0,
      uniqueLinkClicks: 0,
      reach: 0,
      frequency: null,
      ctr: null,
      cpc: null,
      cost_per_result: null,
      landingPageViewRate: null,
      landingPageViewRateReason: null,
      conversionRate: null,
      cartRate: null,
      checkoutRate: null,
      costPerMessage: null,
      messagingRate: null,
      costPerEngagement: null,
      roas: null,
      avgTicket: null,
      videoPlays: 0,
      videoThruplay: 0,
      hookRate: null,
      cpv: null,
      // Linhas chegam ordenadas por data decrescente (order=date.desc na API) — a primeira linha
      // vista pra cada entidade é sempre o dia mais recente do período, então o status capturado
      // aqui na criação do acumulador já reflete o estado atual, não um dia qualquer somado.
      effectiveStatus: row.effective_status ?? row.status ?? row.campaign_status ?? null,
    }
    acc.spend += Number(row.spend ?? 0)
    acc.impressions += Number(row.impressions ?? 0)
    acc.clicks += Number(row.clicks ?? 0)
    acc.results += Number(row.results ?? 0)
    acc.landingPageViews += Number(row.landing_page_views ?? 0)
    acc.addToCart += Number(row.add_to_cart ?? 0)
    acc.initiateCheckout += Number(row.initiate_checkout ?? 0)
    acc.engagement = (acc.engagement ?? 0) + Number(row.engagement ?? 0)
    acc.messagingConversations = (acc.messagingConversations ?? 0) + Number(row.messaging_conversations ?? 0)
    acc.purchaseValue = (acc.purchaseValue ?? 0) + Number(row.purchase_value ?? 0)
    acc.linkClicks = (acc.linkClicks ?? 0) + Number(row.link_clicks ?? 0)
    // Somas diárias de reach/unique_link_clicks abaixo NÃO são o valor real do período (a mesma
    // pessoa pode ser contada em mais de um dia) — servem só de fallback aproximado pra quando
    // `reachCache` não cobre essa entidade ainda. Ver auditoria de métricas Meta Ads, 2026-08-31.
    acc.uniqueLinkClicks = (acc.uniqueLinkClicks ?? 0) + Number(row.unique_link_clicks ?? 0)
    acc.reach = (acc.reach ?? 0) + Number(row.reach ?? 0)
    acc.videoPlays = (acc.videoPlays ?? 0) + Number(row.video_plays ?? 0)
    acc.videoThruplay = (acc.videoThruplay ?? 0) + Number(row.video_thruplay ?? 0)
    map.set(key, acc)
  }
  return [...map.values()]
    .filter((r) => r.spend > 0)
    .map((r) => {
      const override = reachCache?.get(r.key)
      // Alcance/cliques únicos: usa o cache real quando disponível pra essa entidade+período;
      // sem cache, cai pra soma diária (aproximação já documentada acima).
      const reach = override ? override.reach : (r.reach ?? null)
      const uniqueLinkClicks = override ? override.uniqueLinkClicks : (r.uniqueLinkClicks ?? null)
      const connectRate = calculatePercentage(r.landingPageViews, uniqueLinkClicks)
      return {
        ...r,
        reach: reach ?? 0,
        uniqueLinkClicks: uniqueLinkClicks ?? 0,
        // CTR/CPC usam cliques no link (não todos os cliques, que incluem curtida/comentário/reação) —
        // é o que a Meta mostra como "CTR"/"CPC" nas visualizações padrão de campanha.
        ctr: r.impressions > 0 ? ((r.linkClicks ?? 0) / r.impressions) * 100 : null,
        cpc: (r.linkClicks ?? 0) > 0 ? r.spend / (r.linkClicks ?? 0) : null,
        cpm: r.impressions > 0 ? (r.spend / r.impressions) * 1000 : null,
        cost_per_result: r.results > 0 ? r.spend / r.results : null,
        // Connect Rate (ex-"Taxa LPV") = LPV ÷ cliques ÚNICOS no link — fórmula centralizada em
        // lib/metrics.ts, nunca válida acima de 100% (auditoria de 2026-08-31). Guarda o motivo
        // junto (não só o valor) pra UI explicar o "—" em vez de só escondê-lo.
        landingPageViewRate: connectRate.value,
        landingPageViewRateReason: connectRate.reason,
        // conversão/mensagens continuam em cliques totais no link, não únicos — a Meta não
        // expõe "conversões por clique único" como métrica própria em nenhuma tela padrão.
        conversionRate: (r.linkClicks ?? 0) > 0 ? (r.results / (r.linkClicks ?? 0)) * 100 : null,
        cartRate: r.landingPageViews > 0 ? (r.addToCart / r.landingPageViews) * 100 : null,
        checkoutRate: r.addToCart > 0 ? (r.initiateCheckout / r.addToCart) * 100 : null,
        costPerMessage: (r.messagingConversations ?? 0) > 0 ? r.spend / (r.messagingConversations ?? 0) : null,
        messagingRate: (r.linkClicks ?? 0) > 0 ? ((r.messagingConversations ?? 0) / (r.linkClicks ?? 0)) * 100 : null,
        costPerEngagement: (r.engagement ?? 0) > 0 ? r.spend / (r.engagement ?? 0) : null,
        roas: (r.purchaseValue ?? 0) > 0 && r.spend > 0 ? (r.purchaseValue ?? 0) / r.spend : null,
        avgTicket: (r.purchaseValue ?? 0) > 0 && r.results > 0 ? (r.purchaseValue ?? 0) / r.results : null,
        // frequência = impressões ÷ alcance real do período (cache) — nunca soma nem tira média
        // de frequências diárias (auditoria de 2026-08-31).
        frequency: reach && reach > 0 ? r.impressions / reach : null,
        // Hook Rate/CPV — mesma fonte (ad_video_insights_daily) e fórmula já usadas na aba
        // Criativos, agora também agregadas por campanha/conjunto/anúncio (seção "Distribuição
        // de Conteúdo"). "Seguidores conquistados" não entrou: a API de Insights da Meta não
        // expõe nenhum action_type de follow pra nenhuma conta sincronizada até hoje.
        hookRate: computeHookRate(r.videoPlays ?? 0, r.impressions),
        cpv: (r.videoPlays ?? 0) > 0 ? r.spend / (r.videoPlays ?? 0) : null,
      }
    })
    .sort((a, b) => b.spend - a.spend)
}

export interface AggregatedCreative {
  adId: number
  accountId?: number
  accountName?: string
  metaAccountId?: string
  currency?: string | null
  name: string
  campaignName: string | null
  adsetName: string | null
  objectType: string | null
  thumbnailUrl: string | null
  imageUrl: string | null
  videoId: string | null
  metaAdId: string
  spend: number
  impressions: number
  clicks: number
  results: number
  ctr: number | null
  cpc: number | null
  costPerResult: number | null
  videoPlays: number
  videoThruplay: number
  videoP25: number
  videoP50: number
  videoP75: number
  videoP95: number
  videoP100: number
  avgWatchTimeS: number | null
  hookRate: number | null
  holdRate: number | null
  retentionRate: number | null
  previewUrl: string | null
  channel: 'whatsapp' | 'leads' | 'vendas' | null
  engagement: number
  costPerEngagement: number | null
  /** Quantos anúncios (ad_id) distintos foram somados nessa linha — só presente quando agrupado
   * por nome via `groupCreativesByName`. Ausente/1 num criativo individual normal. */
  groupedAdCount?: number
}

/** Agrega linhas diárias de criativo por anúncio, somando o período selecionado. */
export function aggregateCreatives(rows: CreativeDailyRow[]): AggregatedCreative[] {
  const map = new Map<number, AggregatedCreative>()
  for (const row of rows) {
    const acc = map.get(row.ad_id) ?? {
      adId: row.ad_id,
      accountId: row.ad_account_id,
      accountName: row.account_name,
      currency: row.currency,
      name: row.ad_name,
      campaignName: row.campaign_name,
      adsetName: row.adset_name,
      objectType: row.object_type,
      thumbnailUrl: row.thumbnail_url,
      imageUrl: row.image_url,
      videoId: row.video_id,
      metaAdId: row.meta_ad_id,
      previewUrl: row.preview_url,
      channel: row.channel,
      spend: 0,
      impressions: 0,
      clicks: 0,
      results: 0,
      engagement: 0,
      ctr: null,
      cpc: null,
      costPerResult: null,
      costPerEngagement: null,
      videoPlays: 0,
      videoThruplay: 0,
      videoP25: 0,
      videoP50: 0,
      videoP75: 0,
      videoP95: 0,
      videoP100: 0,
      avgWatchTimeS: null,
      hookRate: null,
      holdRate: null,
      retentionRate: null,
    }
    acc.spend += Number(row.spend ?? 0)
    acc.impressions += Number(row.impressions ?? 0)
    acc.clicks += Number(row.clicks ?? 0)
    acc.results += Number(row.results ?? 0)
    acc.engagement += Number(row.engagement ?? 0)
    acc.videoPlays += Number(row.video_plays ?? 0)
    acc.videoThruplay += Number(row.video_thruplay ?? 0)
    acc.videoP25 += Number(row.video_p25 ?? 0)
    acc.videoP50 += Number(row.video_p50 ?? 0)
    acc.videoP75 += Number(row.video_p75 ?? 0)
    acc.videoP95 += Number(row.video_p95 ?? 0)
    acc.videoP100 += Number(row.video_p100 ?? 0)
    if (row.avg_watch_time_s !== null) {
      acc.avgWatchTimeS = row.avg_watch_time_s // aproximação: usa a última leitura disponível, não é somável
    }
    map.set(row.ad_id, acc)
  }
  return [...map.values()]
    .filter((c) => c.spend > 0)
    .map((c) => ({
      ...c,
      ctr: c.impressions > 0 ? (c.clicks / c.impressions) * 100 : null,
      cpc: c.clicks > 0 ? c.spend / c.clicks : null,
      costPerResult: c.results > 0 ? c.spend / c.results : null,
      costPerEngagement: c.engagement > 0 ? c.spend / c.engagement : null,
      hookRate: computeHookRate(c.videoPlays, c.impressions),
      holdRate: computeHoldRate(c.videoThruplay, c.videoPlays),
      retentionRate: computeRetentionRate(c.videoP100, c.videoPlays),
    }))
    .sort((a, b) => b.spend - a.spend)
}

/**
 * Reagrupa criativos já agregados por ad_id (saída de `aggregateCreatives`) somando pelo NOME
 * do anúncio — o mesmo anúncio (ex: "AD10 - ...") frequentemente é duplicado em vários conjuntos
 * pra teste/escala, e cada duplicata vira um ad_id próprio na Meta. Sem isso, o mesmo criativo
 * aparece fragmentado em vários cards e fica impossível ver de fato qual está performando melhor
 * no total. Taxas (CTR, Hook/Hold Rate etc.) são recalculadas a partir da soma dos números brutos
 * — nunca média das taxas já calculadas, mesmo princípio usado em toda essa aba.
 */
export function groupCreativesByName(creatives: AggregatedCreative[]): AggregatedCreative[] {
  const map = new Map<
    string,
    AggregatedCreative & {
      _campaignNames: Set<string>
      _spendByChannel: Map<string, number>
      _resultsByChannel: Map<string, number>
    }
  >()
  for (const c of creatives) {
    const key = c.name
    const existing = map.get(key)
    if (!existing) {
      map.set(key, {
        ...c,
        groupedAdCount: 1,
        _campaignNames: new Set(c.campaignName ? [c.campaignName] : []),
        _spendByChannel: new Map(c.channel ? [[c.channel, c.spend]] : []),
        _resultsByChannel: new Map(c.channel ? [[c.channel, c.results]] : []),
      })
      continue
    }
    // mantém a prévia (imagem/vídeo/link "abrir no Meta Ads") do anúncio de maior gasto do grupo —
    // é o representante mais útil pra abrir e conferir, mesmo sendo tecnicamente só uma das cópias
    if (c.spend > existing.spend) {
      existing.thumbnailUrl = c.thumbnailUrl
      existing.imageUrl = c.imageUrl
      existing.videoId = c.videoId
      existing.metaAdId = c.metaAdId
      existing.adId = c.adId
      existing.previewUrl = c.previewUrl
      existing.objectType = c.objectType
      existing.avgWatchTimeS = c.avgWatchTimeS
    }
    if (c.campaignName) existing._campaignNames.add(c.campaignName)
    if (c.channel) {
      existing._spendByChannel.set(c.channel, (existing._spendByChannel.get(c.channel) ?? 0) + c.spend)
      existing._resultsByChannel.set(c.channel, (existing._resultsByChannel.get(c.channel) ?? 0) + c.results)
    }
    existing.groupedAdCount = (existing.groupedAdCount ?? 1) + 1
    existing.spend += c.spend
    existing.impressions += c.impressions
    existing.clicks += c.clicks
    existing.results += c.results
    existing.engagement += c.engagement
    existing.videoPlays += c.videoPlays
    existing.videoThruplay += c.videoThruplay
    existing.videoP25 += c.videoP25
    existing.videoP50 += c.videoP50
    existing.videoP75 += c.videoP75
    existing.videoP95 += c.videoP95
    existing.videoP100 += c.videoP100
  }
  return [...map.values()]
    .map(({ _campaignNames, _spendByChannel, _resultsByChannel, ...c }) => {
      // canal do grupo = o que concentra mais gasto entre as cópias — o mesmo anúncio pode ter
      // uma cópia de teste classificada diferente das demais (ex: um conjunto sem sinal de
      // destino/otimização claro), e isso não deve esconder "Leads"/"Conversas" do grupo inteiro
      // quando a esmagadora maioria das cópias aponta pro mesmo canal.
      let dominantChannel: AggregatedCreative['channel'] = null
      let bestSpend = 0
      for (const [ch, spend] of _spendByChannel) {
        if (spend > bestSpend) {
          bestSpend = spend
          dominantChannel = ch as AggregatedCreative['channel']
        }
      }
      // "results" do grupo soma só as cópias do canal predominante — uma cópia minoritária de
      // outro canal (ex: 1 cópia de WhatsApp dentro de um anúncio majoritariamente de Leads) tem
      // um "resultado" de tipo diferente (conversa, não lead); somar junto inflaria "Leads" com uma
      // conversa, mesma classe do bug de dupla-contagem corrigido mais cedo hoje no nível de campanha.
      // O gasto total continua contando as cópias todas — é dinheiro real investido nesse criativo.
      const scopedResults = dominantChannel ? (_resultsByChannel.get(dominantChannel) ?? 0) : c.results
      return {
        ...c,
        campaignName: _campaignNames.size === 1 ? [..._campaignNames][0] : `${_campaignNames.size} campanhas`,
        channel: dominantChannel,
        results: scopedResults,
        ctr: c.impressions > 0 ? (c.clicks / c.impressions) * 100 : null,
        cpc: c.clicks > 0 ? c.spend / c.clicks : null,
        costPerResult: scopedResults > 0 ? c.spend / scopedResults : null,
        costPerEngagement: c.engagement > 0 ? c.spend / c.engagement : null,
        hookRate: computeHookRate(c.videoPlays, c.impressions),
        holdRate: computeHoldRate(c.videoThruplay, c.videoPlays),
        retentionRate: computeRetentionRate(c.videoP100, c.videoPlays),
      }
    })
    .sort((a, b) => b.spend - a.spend)
}
