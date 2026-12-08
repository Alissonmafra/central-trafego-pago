import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  getGoogleAdGroupDaily,
  getGoogleAdDaily,
  getGoogleAgeDaily,
  getGoogleAssetGroupAssets,
  getGoogleAssetGroups,
  getGoogleAudienceDaily,
  getGoogleCampaignDaily,
  getGoogleDeviceDaily,
  getGoogleGenderDaily,
  getGoogleKeywordDaily,
  getGoogleSearchTermDaily,
  getGoogleShoppingProductDaily,
  getGoogleVideoDaily,
  getGoogleAccountFinancial,
} from '@/lib/api'
import { formatMetricValue } from '@/lib/metrics'
import { previousPeriod, resolvePreset } from '@/lib/period'
import {
  campaignSubtypeLabel,
  classifyCampaignObjective,
  classifyCampaignType,
  type CampaignSubtype,
  type GoogleCampaignType,
} from '@/lib/googleAds/classifier'
import { ageRangeLabel, deviceLabel, genderLabel } from '@/lib/googleAds/labels'
import {
  computeConfidence,
  computeSpendPace,
  cpaRisePriority,
  CONFIDENCE_LABEL,
  diagnoseDelivery,
  diagnoseSpendTrend,
  diagnoseTrafficAndConversion,
  noConversionPriority,
  pctChange,
  PRIORITY_LABEL,
  sortAlerts,
  type Alert,
  type AlertPriority,
  type Confidence,
} from '@/lib/googleAds/diagnosis'
import { levelForQualityScore } from '@/lib/googleAds/benchmarks'
import { computeBudgetPacing } from '@/lib/financial'
import { Skeleton } from '@/components/ui/skeleton'
import { ArrowDown, ArrowUp, Minus } from 'lucide-react'

interface Props {
  accountId: number
  start: string
  end: string
  currency?: string
}

// limiares mínimos pra qualquer sinalização — nunca conclui com amostra insuficiente (seção 85)
const MIN_CLICKS = 15
const MIN_SPEND_NO_SALE = 20

function sum<T>(rows: T[], key: keyof T): number {
  return rows.reduce((s, r) => s + (Number(r[key]) || 0), 0)
}

export function GoogleDiagnosticoTab({ accountId, start, end, currency }: Props) {
  const prev = previousPeriod({ start, end })

  const campaignQ = useQuery({ queryKey: ['google-campaign-daily', accountId, start, end], queryFn: () => getGoogleCampaignDaily(accountId, start, end) })
  const campaignPrevQ = useQuery({ queryKey: ['google-campaign-daily', accountId, prev.start, prev.end], queryFn: () => getGoogleCampaignDaily(accountId, prev.start, prev.end) })
  // janela fixa de 30 dias, independente do período selecionado na tela — seção 62
  const fixed30 = resolvePreset('last30')
  const campaign30dQ = useQuery({ queryKey: ['google-campaign-daily', accountId, fixed30.start, fixed30.end], queryFn: () => getGoogleCampaignDaily(accountId, fixed30.start, fixed30.end) })
  const assetGroupsQ = useQuery({ queryKey: ['google-asset-groups', accountId], queryFn: () => getGoogleAssetGroups(accountId) })
  const assetGroupAssetsQ = useQuery({ queryKey: ['google-asset-group-assets', accountId], queryFn: () => getGoogleAssetGroupAssets(accountId) })
  const adGroupQ = useQuery({ queryKey: ['google-ad-group-daily', accountId, start, end], queryFn: () => getGoogleAdGroupDaily(accountId, start, end) })
  const keywordQ = useQuery({ queryKey: ['google-keyword-daily', accountId, start, end], queryFn: () => getGoogleKeywordDaily(accountId, start, end) })
  const searchTermQ = useQuery({ queryKey: ['google-search-term-daily', accountId, start, end], queryFn: () => getGoogleSearchTermDaily(accountId, start, end) })
  const adQ = useQuery({ queryKey: ['google-ad-daily', accountId, start, end], queryFn: () => getGoogleAdDaily(accountId, start, end) })
  const deviceQ = useQuery({ queryKey: ['gads-device', accountId, start, end], queryFn: () => getGoogleDeviceDaily(accountId, start, end) })
  const ageQ = useQuery({ queryKey: ['gads-age', accountId, start, end], queryFn: () => getGoogleAgeDaily(accountId, start, end) })
  const genderQ = useQuery({ queryKey: ['gads-gender', accountId, start, end], queryFn: () => getGoogleGenderDaily(accountId, start, end) })
  const videoQ = useQuery({ queryKey: ['google-video-daily', accountId, start, end], queryFn: () => getGoogleVideoDaily(accountId, start, end) })
  const productQ = useQuery({ queryKey: ['google-shopping-product-daily', accountId, start, end], queryFn: () => getGoogleShoppingProductDaily(accountId, start, end) })
  // mesma cache-key da aba Segmentação — usada aqui só pro ranking de públicos por objetivo (seção 68)
  const audienceQ = useQuery({ queryKey: ['gads-audience', accountId, start, end], queryFn: () => getGoogleAudienceDaily(accountId, start, end) })
  const financialQ = useQuery({ queryKey: ['google-account-financial', accountId], queryFn: () => getGoogleAccountFinancial(accountId).then((r) => r[0] ?? null) })

  const isLoading = campaignQ.isLoading || adGroupQ.isLoading || keywordQ.isLoading || searchTermQ.isLoading

  // ---------- Tendência (período atual vs anterior) ----------
  const trend = useMemo(() => {
    const cur = campaignQ.data ?? []
    const prv = campaignPrevQ.data ?? []
    const curSpend = sum(cur, 'spend')
    const prvSpend = sum(prv, 'spend')
    const curClicks = sum(cur, 'clicks')
    const curImpr = sum(cur, 'impressions')
    const prvImpr = sum(prv, 'impressions')
    const prvClicks = sum(prv, 'clicks')
    const curConv = sum(cur, 'conversions')
    const prvConv = sum(prv, 'conversions')
    const ctr = curImpr > 0 ? (curClicks / curImpr) * 100 : null
    const ctrPrev = prvImpr > 0 ? (prvClicks / prvImpr) * 100 : null
    const cpc = curClicks > 0 ? curSpend / curClicks : null
    const cpcPrev = prvClicks > 0 ? prvSpend / prvClicks : null
    const cpa = curConv > 0 ? curSpend / curConv : null
    const cpaPrev = prvConv > 0 ? prvSpend / prvConv : null
    const convRate = curClicks > 0 ? (curConv / curClicks) * 100 : null
    return { curSpend, prvSpend, curConv, prvConv, curClicks, prvClicks, curImpr, ctr, ctrPrev, cpc, cpcPrev, cpa, cpaPrev, convRate }
  }, [campaignQ.data, campaignPrevQ.data])

  // ---------- Ritmo de investimento 7d/14d/30d (janela fixa, seção 62) ----------
  const spendPace = useMemo(() => {
    const rows = campaign30dQ.data ?? []
    const today = fixed30.end
    const d = (n: number) => {
      const dt = new Date(today)
      dt.setDate(dt.getDate() - n)
      return dt.toISOString().slice(0, 10)
    }
    const from7 = d(6)
    const from14 = d(13)
    const spend7d = rows.filter((r) => r.date >= from7).reduce((s, r) => s + (Number(r.spend) || 0), 0)
    const spend14d = rows.filter((r) => r.date >= from14).reduce((s, r) => s + (Number(r.spend) || 0), 0)
    const spend30d = rows.reduce((s, r) => s + (Number(r.spend) || 0), 0)
    return computeSpendPace(spend7d, spend14d, spend30d)
  }, [campaign30dQ.data, fixed30.end])

  // ---------- Diagnóstico de entrega por campanha Search ----------
  const searchDiagnoses = useMemo(() => {
    const byCampaign = new Map<number, { name: string; topIS: number; rankLost: number; budgetLost: number; w: number }>()
    for (const r of campaignQ.data ?? []) {
      if (classifyCampaignType(r.advertising_channel_type) !== 'SEARCH') continue
      const cur = byCampaign.get(r.campaign_id) ?? { name: r.campaign_name, topIS: 0, rankLost: 0, budgetLost: 0, w: 0 }
      const w = Number(r.impressions) || 0
      if (w > 0) {
        cur.topIS += (r.search_top_impression_share ?? 0) * w
        cur.rankLost += (r.search_rank_lost_top_impression_share ?? 0) * w
        cur.budgetLost += (r.search_budget_lost_top_impression_share ?? 0) * w
        cur.w += w
      }
      byCampaign.set(r.campaign_id, cur)
    }
    const results: { name: string; diagnosis: { headline: string; explanation: string } }[] = []
    for (const c of byCampaign.values()) {
      if (c.w === 0) continue
      const d = diagnoseDelivery(c.topIS / c.w, c.rankLost / c.w, c.budgetLost / c.w)
      if (d) results.push({ name: c.name, diagnosis: d })
    }
    return results
  }, [campaignQ.data])

  const trafficConversionText = diagnoseTrafficAndConversion({
    ctr: trend.ctr,
    ctrPrev: trend.ctrPrev,
    cpa: trend.cpa,
    cpaPrev: trend.cpaPrev,
    convRate: trend.convRate,
  })
  const spendTrendText = diagnoseSpendTrend(trend.curSpend, trend.prvSpend)

  // ---------- Alertas ----------
  const alerts = useMemo(() => {
    const list: Alert[] = []

    // Orçamento — pacing
    if (financialQ.data) {
      const pacing = computeBudgetPacing(financialQ.data)
      if (pacing) {
        const gap = (pacing.pctUsed ?? 0) - pacing.pctMonthElapsed
        if (gap > 15) {
          list.push({
            category: 'ORCAMENTO',
            priority: 'atencao',
            headline: 'Ritmo de gasto acima do orçamento mensal',
            explanation: `${pacing.pctUsed?.toFixed(0)}% do orçamento já consumido com ${pacing.pctMonthElapsed.toFixed(0)}% do mês transcorrido.`,
            evidence: { pctUsed: pacing.pctUsed, pctMonthElapsed: pacing.pctMonthElapsed },
          })
        }
      }
    }

    // CPA
    const cpaPct = trend.cpa !== null && trend.cpaPrev !== null ? pctChange(trend.cpa, trend.cpaPrev) : null
    const cpaRise = cpaRisePriority(cpaPct, trend.curSpend, trend.prvConv)
    if (cpaRise && cpaPct !== null) {
      list.push({
        category: 'CPA',
        priority: cpaRise,
        headline: 'CPA aumentou de forma relevante',
        explanation: `Custo por conversão subiu ${cpaPct.toFixed(0)}% em relação ao período anterior.`,
        evidence: { cpa: trend.cpa, cpaPrev: trend.cpaPrev },
      })
    } else if (cpaPct !== null && cpaPct < -20) {
      list.push({
        category: 'CPA',
        priority: 'positivo',
        headline: 'CPA melhorando',
        explanation: `Custo por conversão caiu ${Math.abs(cpaPct).toFixed(0)}% em relação ao período anterior.`,
        evidence: { cpa: trend.cpa, cpaPrev: trend.cpaPrev },
      })
    }

    // Conversão zerada com gasto relevante
    const rows30 = campaign30dQ.data ?? []
    const conv30 = sum(rows30, 'conversions')
    const noConversion = trend.curConv === 0 ? noConversionPriority(trend.curSpend, conv30 >= 5 ? sum(rows30, 'spend') / conv30 : null) : null
    if (noConversion) {
      list.push({
        category: 'CONVERSAO',
        priority: noConversion,
        headline: 'Gasto sem nenhuma conversão no período',
        explanation: `${formatMetricValue(trend.curSpend, 'currency', currency)} investidos sem registrar conversão — avaliar tracking e página de destino.`,
        evidence: { spend: trend.curSpend, conversions: trend.curConv },
      })
    }

    // Quality Score baixo
    const lowQsKeywords = (keywordQ.data ?? []).filter((k) => levelForQualityScore(k.quality_score) === 'critico' && k.spend > 0)
    const lowQsSpend = sum(lowQsKeywords, 'spend')
    if (lowQsKeywords.length > 0 && lowQsSpend > MIN_SPEND_NO_SALE) {
      list.push({
        category: 'QUALITY_SCORE',
        priority: 'atencao',
        headline: `${new Set(lowQsKeywords.map((k) => k.keyword_id)).size} palavra(s)-chave com Índice de Qualidade baixo`,
        explanation: `Palavras-chave com Índice de Qualidade ≤3 consumiram ${formatMetricValue(lowQsSpend, 'currency', currency)} no período.`,
        evidence: { spend: lowQsSpend, count: new Set(lowQsKeywords.map((k) => k.keyword_id)).size },
      })
    }

    // Search terms — oportunidade e negativação
    const termMap = new Map<string, { clicks: number; conversions: number; spend: number; matchType: string | null }>()
    for (const t of searchTermQ.data ?? []) {
      const key = t.search_term
      const cur = termMap.get(key) ?? { clicks: 0, conversions: 0, spend: 0, matchType: t.matched_keyword_match_type }
      cur.clicks += Number(t.clicks) || 0
      cur.conversions += Number(t.conversions) || 0
      cur.spend += Number(t.spend) || 0
      termMap.set(key, cur)
    }
    const opportunities = [...termMap.entries()].filter(([, v]) => v.conversions >= 2 && v.clicks >= MIN_CLICKS && v.matchType !== 'EXACT')
    const negatives = [...termMap.entries()].filter(([, v]) => v.clicks >= MIN_CLICKS && v.conversions === 0 && v.spend >= MIN_SPEND_NO_SALE)
    if (opportunities.length > 0) {
      list.push({
        category: 'SEARCH_TERMS',
        priority: 'oportunidade',
        headline: `${opportunities.length} termo(s) de pesquisa com boa eficiência`,
        explanation: `Termos como "${opportunities[0][0]}" convertem bem e podem virar palavra-chave própria — ver aba Termos de pesquisa.`,
        evidence: { count: opportunities.length, example: opportunities[0][0] },
      })
    }
    if (negatives.length > 0) {
      const negSpend = negatives.reduce((s, [, v]) => s + v.spend, 0)
      list.push({
        category: 'SEARCH_TERMS',
        priority: 'atencao',
        headline: `${negatives.length} termo(s) de pesquisa sem conversão consumindo verba`,
        explanation: `${formatMetricValue(negSpend, 'currency', currency)} gastos em termos com 0 conversão, ex: "${negatives[0][0]}" — avaliar como negativa.`,
        evidence: { count: negatives.length, spend: negSpend, example: negatives[0][0] },
      })
    }

    // Impression share
    for (const d of searchDiagnoses) {
      list.push({
        category: 'IMPRESSION_SHARE',
        priority: d.diagnosis.headline.includes('orçamento') ? 'oportunidade' : 'atencao',
        headline: `${d.name}: ${d.diagnosis.headline}`,
        explanation: d.diagnosis.explanation,
        evidence: {},
      })
    }

    // CTR
    const ctrPct = trend.ctr !== null && trend.ctrPrev !== null ? pctChange(trend.ctr, trend.ctrPrev) : null
    if (ctrPct !== null && trend.curImpr > 500) {
      if (ctrPct < -30) {
        list.push({
          category: 'CTR',
          priority: 'atencao',
          headline: 'CTR caiu de forma relevante',
          explanation: `CTR caiu ${Math.abs(ctrPct).toFixed(0)}% em relação ao período anterior (${trend.ctr?.toFixed(2)}% vs ${trend.ctrPrev?.toFixed(2)}%).`,
          evidence: { ctr: trend.ctr, ctrPrev: trend.ctrPrev },
        })
      } else if (ctrPct > 30) {
        list.push({
          category: 'CTR',
          priority: 'positivo',
          headline: 'CTR melhorando',
          explanation: `CTR subiu ${ctrPct.toFixed(0)}% em relação ao período anterior (${trend.ctr?.toFixed(2)}% vs ${trend.ctrPrev?.toFixed(2)}%).`,
          evidence: { ctr: trend.ctr, ctrPrev: trend.ctrPrev },
        })
      }
    }

    // CPC
    const cpcPct = trend.cpc !== null && trend.cpcPrev !== null ? pctChange(trend.cpc, trend.cpcPrev) : null
    if (cpcPct !== null && cpcPct > 30 && trend.curClicks > MIN_CLICKS) {
      list.push({
        category: 'CPC',
        priority: 'atencao',
        headline: 'CPC aumentou de forma relevante',
        explanation: `Custo por clique subiu ${cpcPct.toFixed(0)}% em relação ao período anterior (${formatMetricValue(trend.cpc, 'currency', currency)} vs ${formatMetricValue(trend.cpcPrev, 'currency', currency)}).`,
        evidence: { cpc: trend.cpc, cpcPrev: trend.cpcPrev },
      })
    }

    // Tracking — tinha conversão no período anterior e zerou agora, com volume de clique parecido ou maior
    if (trend.prvConv > 0 && trend.curConv === 0 && trend.curClicks >= MIN_CLICKS && trend.curClicks >= trend.prvClicks * 0.7) {
      list.push({
        category: 'TRACKING',
        priority: 'urgente',
        headline: 'Conversões pararam de registrar',
        explanation: `A conta tinha ${formatMetricValue(trend.prvConv, 'decimal')} conversões no período anterior e zerou agora, apesar de volume de cliques parecido (${trend.curClicks} vs ${trend.prvClicks}) — verificar se o tracking de conversão quebrou.`,
        evidence: { prevConversions: trend.prvConv, curClicks: trend.curClicks, prvClicks: trend.prvClicks },
      })
    }

    // Sem dados — campanha ENABLED que tinha impressão no período e parou de entregar nos últimos 3 dias
    const byCampaignDates = new Map<number, { name: string; status: string | null; dates: Map<string, number> }>()
    for (const r of campaignQ.data ?? []) {
      const cur = byCampaignDates.get(r.campaign_id) ?? { name: r.campaign_name, status: r.status, dates: new Map() }
      cur.dates.set(r.date, (cur.dates.get(r.date) ?? 0) + (Number(r.impressions) || 0))
      byCampaignDates.set(r.campaign_id, cur)
    }
    const sortedDates = [...new Set((campaignQ.data ?? []).map((r) => r.date))].sort()
    const last3 = sortedDates.slice(-3)
    const stoppedCampaigns: string[] = []
    if (last3.length === 3) {
      for (const c of byCampaignDates.values()) {
        if (c.status !== 'ENABLED') continue
        const hadEarlierActivity = [...c.dates.entries()].some(([d, impr]) => !last3.includes(d) && impr > 0)
        const zeroRecently = last3.every((d) => (c.dates.get(d) ?? 0) === 0)
        if (hadEarlierActivity && zeroRecently) stoppedCampaigns.push(c.name)
      }
    }
    if (stoppedCampaigns.length > 0) {
      list.push({
        category: 'SEM_DADOS',
        priority: 'atencao',
        headline: `${stoppedCampaigns.length} campanha(s) pararam de entregar`,
        explanation: `"${stoppedCampaigns[0]}" tinha impressões no início do período e está zerada nos últimos 3 dias — verificar status, orçamento ou aprovação de anúncios.`,
        evidence: { count: stoppedCampaigns.length, example: stoppedCampaigns[0] },
      })
    }

    // YouTube — retenção muito baixa ou CPV alto sem conversão
    const videoAgg = new Map<number, { title: string; spend: number; views: number; impr: number; p100: number; p100w: number }>()
    for (const r of videoQ.data ?? []) {
      const cur = videoAgg.get(r.ad_id) ?? { title: r.video_title ?? r.google_ad_id, spend: 0, views: 0, impr: 0, p100: 0, p100w: 0 }
      cur.spend += Number(r.spend) || 0
      cur.views += Number(r.engagements) || 0
      cur.impr += Number(r.impressions) || 0
      const w = Number(r.impressions) || 0
      if (w > 0 && r.video_quartile_p100_rate != null) {
        cur.p100 += r.video_quartile_p100_rate * w
        cur.p100w += w
      }
      videoAgg.set(r.ad_id, cur)
    }
    const weakVideos = [...videoAgg.values()].filter((v) => v.p100w > 0 && v.p100 / v.p100w < 5 && v.spend >= MIN_SPEND_NO_SALE)
    if (weakVideos.length > 0) {
      list.push({
        category: 'YOUTUBE',
        priority: 'atencao',
        headline: `${weakVideos.length} vídeo(s) com retenção muito baixa`,
        explanation: `"${weakVideos[0].title}" tem menos de 5% de conclusão (assistido até o final) com ${formatMetricValue(weakVideos[0].spend, 'currency', currency)} investidos — avaliar os primeiros segundos do criativo.`,
        evidence: { count: weakVideos.length, example: weakVideos[0].title },
      })
    }

    // Shopping — produtos com gasto relevante e zero venda
    const prodAgg = new Map<number, { title: string; spend: number; conv: number }>()
    for (const r of productQ.data ?? []) {
      const cur = prodAgg.get(r.product_id) ?? { title: r.product_title ?? r.product_item_id, spend: 0, conv: 0 }
      cur.spend += Number(r.spend) || 0
      cur.conv += Number(r.conversions) || 0
      prodAgg.set(r.product_id, cur)
    }
    const wasteProducts = [...prodAgg.values()].filter((p) => p.conv === 0 && p.spend >= MIN_SPEND_NO_SALE)
    if (wasteProducts.length > 0) {
      const wasteSpend = wasteProducts.reduce((s, p) => s + p.spend, 0)
      list.push({
        category: 'SHOPPING',
        priority: 'atencao',
        headline: `${wasteProducts.length} produto(s) do Shopping sem nenhuma venda`,
        explanation: `${formatMetricValue(wasteSpend, 'currency', currency)} investidos em produtos sem conversão, ex: "${wasteProducts[0].title}" — avaliar preço, imagem ou disponibilidade do produto no feed.`,
        evidence: { count: wasteProducts.length, spend: wasteSpend, example: wasteProducts[0].title },
      })
    }

    // PMax — Asset Group com poucos assets (estrutura fraca, não desempenho — seção 59-60)
    const assetsByGroup = new Map<number, number>()
    for (const a of assetGroupAssetsQ.data ?? []) {
      assetsByGroup.set(a.asset_group_id, (assetsByGroup.get(a.asset_group_id) ?? 0) + 1)
    }
    const weakAssetGroups = (assetGroupsQ.data ?? []).filter((g) => g.status === 'ENABLED' && (assetsByGroup.get(g.asset_group_id) ?? 0) < 5)
    if (weakAssetGroups.length > 0) {
      list.push({
        category: 'PMAX',
        priority: 'atencao',
        headline: `${weakAssetGroups.length} Asset Group(s) com poucos assets`,
        explanation: `"${weakAssetGroups[0].asset_group_name ?? weakAssetGroups[0].google_asset_group_id}" tem menos de 5 assets cadastrados — Asset Groups com pouca variedade de título/imagem/vídeo tendem a ter alcance mais limitado no Performance Max.`,
        evidence: { count: weakAssetGroups.length, example: weakAssetGroups[0].asset_group_name },
      })
    }

    return sortAlerts(list)
  }, [
    financialQ.data,
    trend,
    keywordQ.data,
    searchTermQ.data,
    searchDiagnoses,
    campaignQ.data,
    videoQ.data,
    productQ.data,
    assetGroupsQ.data,
    assetGroupAssetsQ.data,
    currency, campaign30dQ.data])

  // ---------- Ranking "Melhores e piores" ----------
  const ranking = useMemo(() => {
    const items: { title: string; rows: RankRow[] }[] = []

    // Melhor campanha — SEPARADO por objetivo real (seção 68: nunca comparar Leads com Vendas com Vídeo direto)
    interface CampAggRow {
      name: string
      channelType: GoogleCampaignType
      bidding: string | null
      spend: number
      clicks: number
      conv: number
      convValue: number
      views: number
      impr: number
    }
    const campAgg = new Map<number, CampAggRow>()
    for (const r of campaignQ.data ?? []) {
      const cur = campAgg.get(r.campaign_id) ?? {
        name: r.campaign_name,
        channelType: classifyCampaignType(r.advertising_channel_type),
        bidding: r.bidding_strategy_type,
        spend: 0,
        clicks: 0,
        conv: 0,
        convValue: 0,
        views: 0,
        impr: 0,
      }
      cur.spend += Number(r.spend) || 0
      cur.clicks += Number(r.clicks) || 0
      cur.conv += Number(r.conversions) || 0
      cur.convValue += Number(r.conversions_value) || 0
      cur.views += Number(r.engagements) || 0
      cur.impr += Number(r.impressions) || 0
      if (r.bidding_strategy_type) cur.bidding = r.bidding_strategy_type
      campAgg.set(r.campaign_id, cur)
    }
    // função única de "melhor por objetivo" — reaproveitada pra campanha, grupo, anúncio,
    // vídeo e público, garantindo o mesmo critério (nunca comparar Leads com Vídeo direto)
    function bestForSubtype<T extends { spend: number; clicks: number; conv: number; convValue: number; views: number; impr: number }>(
      subtype: CampaignSubtype,
      list: T[],
    ): { best: T; metric: string } | undefined {
      let best: T | undefined
      let metric = ''
      if (subtype === 'SALES' || subtype === 'ECOMMERCE') {
        best = list.filter((c) => c.convValue > 0).sort((a, b) => b.convValue / b.spend - a.convValue / a.spend)[0]
        if (best) metric = `ROAS ${formatMetricValue(best.convValue / best.spend, 'decimal')}`
      } else if (subtype === 'VIDEO_VIEWS' || subtype === 'ENGAGEMENT' || subtype === 'CONTENT_DISTRIBUTION' || subtype === 'SUBSCRIBERS') {
        best = list.filter((c) => c.views > 0).sort((a, b) => a.spend / a.views - b.spend / b.views)[0]
        if (best) metric = `CPV ${formatMetricValue(best.spend / best.views, 'currency', currency)}`
      } else if (subtype === 'AWARENESS' || subtype === 'REACH' || subtype === 'OTHER_BRANDING') {
        best = list.filter((c) => c.impr > 0).sort((a, b) => a.spend / a.impr - b.spend / b.impr)[0]
        if (best) metric = `CPM ${formatMetricValue((best.spend / best.impr) * 1000, 'currency', currency)}`
      } else {
        best = list.filter((c) => c.conv > 0).sort((a, b) => a.spend / a.conv - b.spend / b.conv)[0]
        if (best) metric = `CPA ${formatMetricValue(best.spend / best.conv, 'currency', currency)}`
      }
      return best ? { best, metric } : undefined
    }

    const byObjective = new Map<string, CampAggRow[]>()
    // campanha -> objetivo real, reaproveitado abaixo pra classificar grupo/anúncio/vídeo/público
    // pela campanha-mãe (mesma campanha nunca muda de objetivo dentro do período)
    const campObjSubtypeById = new Map<number, CampaignSubtype>()
    for (const [cid, c] of campAgg) {
      const obj = classifyCampaignObjective(c.channelType, c.bidding, c.convValue > 0)
      if (obj.category === 'UNKNOWN' || !obj.subtype) continue
      campObjSubtypeById.set(cid, obj.subtype)
      const list = byObjective.get(obj.subtype) ?? []
      list.push(c)
      byObjective.set(obj.subtype, list)
    }
    for (const [key, list] of byObjective) {
      const res = bestForSubtype(key as CampaignSubtype, list)
      if (res) {
        items.push({
          title: `Melhor campanha — ${campaignSubtypeLabel(key as CampaignSubtype)}`,
          rows: [{ label: res.best.name, metric: res.metric, confidence: computeConfidence(res.best.clicks, res.best.conv || res.best.views) }],
        })
      }
    }

    // Ad groups — separado por objetivo da campanha-mãe (seção 68)
    interface EntityAgg { id: number | string; name: string; campaign_id: number; spend: number; clicks: number; conv: number; convValue: number; views: number; impr: number }
    const agMap = new Map<number, EntityAgg>()
    for (const r of adGroupQ.data ?? []) {
      const cur = agMap.get(r.ad_group_id) ?? { id: r.ad_group_id, name: r.ad_group_name, campaign_id: r.campaign_id, spend: 0, clicks: 0, conv: 0, convValue: 0, views: 0, impr: 0 }
      cur.spend += Number(r.spend) || 0
      cur.clicks += Number(r.clicks) || 0
      cur.conv += Number(r.conversions) || 0
      cur.convValue += Number(r.conversions_value) || 0
      cur.impr += Number(r.impressions) || 0
      agMap.set(r.ad_group_id, cur)
    }
    const agByObjective = new Map<CampaignSubtype, EntityAgg[]>()
    for (const a of agMap.values()) {
      const subtype = campObjSubtypeById.get(a.campaign_id)
      if (!subtype) continue
      const list = agByObjective.get(subtype) ?? []
      list.push(a)
      agByObjective.set(subtype, list)
    }
    for (const [subtype, list] of agByObjective) {
      const res = bestForSubtype(subtype, list)
      if (res) {
        items.push({
          title: `Melhor grupo de anúncios — ${campaignSubtypeLabel(subtype)}`,
          rows: [{ label: res.best.name, metric: res.metric, confidence: computeConfidence(res.best.clicks, res.best.conv || res.best.views) }],
        })
      }
    }

    // Keywords — melhor e maior gasto sem conversão
    const kwMap = new Map<number, { text: string; spend: number; conv: number; clicks: number }>()
    for (const r of keywordQ.data ?? []) {
      const cur = kwMap.get(r.keyword_id) ?? { text: r.keyword_text, spend: 0, conv: 0, clicks: 0 }
      cur.spend += Number(r.spend) || 0
      cur.conv += Number(r.conversions) || 0
      cur.clicks += Number(r.clicks) || 0
      kwMap.set(r.keyword_id, cur)
    }
    const kwBest = [...kwMap.values()].filter((k) => k.conv > 0).sort((a, b) => b.conv - a.conv)[0]
    const kwWaste = [...kwMap.values()].filter((k) => k.conv === 0 && k.spend >= MIN_SPEND_NO_SALE).sort((a, b) => b.spend - a.spend)[0]
    const kwRows: RankRow[] = []
    if (kwBest) kwRows.push({ label: kwBest.text, metric: `${formatMetricValue(kwBest.conv, 'decimal')} conversões`, confidence: computeConfidence(kwBest.clicks, kwBest.conv) })
    if (kwWaste) kwRows.push({ label: kwWaste.text, metric: `${formatMetricValue(kwWaste.spend, 'currency', currency)} sem conversão`, confidence: computeConfidence(kwWaste.clicks, kwWaste.conv), negative: true })
    if (kwRows.length > 0) items.push({ title: 'Palavras-chave', rows: kwRows })

    // Ads — separado por objetivo da campanha-mãe (seção 68). Sem contagem de visualização
    // no nível de anúncio (só existe na tabela de vídeo), então objetivos de vídeo ficam
    // honestamente sem ranking aqui — aparecem no bloco "Melhor vídeo" abaixo.
    const adMap = new Map<number, EntityAgg>()
    for (const r of adQ.data ?? []) {
      const cur = adMap.get(r.ad_id) ?? { id: r.ad_id, name: r.google_ad_id, campaign_id: r.campaign_id, spend: 0, clicks: 0, conv: 0, convValue: 0, views: 0, impr: 0 }
      cur.spend += Number(r.spend) || 0
      cur.clicks += Number(r.clicks) || 0
      cur.conv += Number(r.conversions) || 0
      cur.convValue += Number(r.conversions_value) || 0
      cur.impr += Number(r.impressions) || 0
      adMap.set(r.ad_id, cur)
    }
    const adByObjective = new Map<CampaignSubtype, EntityAgg[]>()
    for (const a of adMap.values()) {
      const subtype = campObjSubtypeById.get(a.campaign_id)
      if (!subtype) continue
      const list = adByObjective.get(subtype) ?? []
      list.push(a)
      adByObjective.set(subtype, list)
    }
    for (const [subtype, list] of adByObjective) {
      const res = bestForSubtype(subtype, list)
      if (res) items.push({ title: `Melhor anúncio — ${campaignSubtypeLabel(subtype)}`, rows: [{ label: res.best.name, metric: res.metric, confidence: computeConfidence(res.best.clicks, res.best.conv) }] })
    }

    // Device
    const devMap = new Map<string, { spend: number; conv: number; clicks: number }>()
    for (const r of deviceQ.data ?? []) {
      const cur = devMap.get(r.device) ?? { spend: 0, conv: 0, clicks: 0 }
      cur.spend += Number(r.spend) || 0
      cur.conv += Number(r.conversions) || 0
      cur.clicks += Number(r.clicks) || 0
      devMap.set(r.device, cur)
    }
    const devBest = [...devMap.entries()].filter(([, v]) => v.conv > 0).sort((a, b) => a[1].spend / a[1].conv - b[1].spend / b[1].conv)[0]
    if (devBest) items.push({ title: 'Melhor dispositivo', rows: [{ label: deviceLabel(devBest[0]), metric: `CPA ${formatMetricValue(devBest[1].spend / devBest[1].conv, 'currency', currency)}`, confidence: computeConfidence(devBest[1].clicks, devBest[1].conv) }] })

    // Age
    const ageMap = new Map<string, { spend: number; conv: number; clicks: number }>()
    for (const r of ageQ.data ?? []) {
      const cur = ageMap.get(r.age_range) ?? { spend: 0, conv: 0, clicks: 0 }
      cur.spend += Number(r.spend) || 0
      cur.conv += Number(r.conversions) || 0
      cur.clicks += Number(r.clicks) || 0
      ageMap.set(r.age_range, cur)
    }
    const ageBest = [...ageMap.entries()].filter(([k, v]) => v.conv > 0 && !k.includes('UNDETERMINED')).sort((a, b) => a[1].spend / a[1].conv - b[1].spend / b[1].conv)[0]
    if (ageBest) items.push({ title: 'Melhor faixa etária', rows: [{ label: ageRangeLabel(ageBest[0]), metric: `CPA ${formatMetricValue(ageBest[1].spend / ageBest[1].conv, 'currency', currency)}`, confidence: computeConfidence(ageBest[1].clicks, ageBest[1].conv) }] })

    // Gender
    const genMap = new Map<string, { spend: number; conv: number; clicks: number }>()
    for (const r of genderQ.data ?? []) {
      const cur = genMap.get(r.gender) ?? { spend: 0, conv: 0, clicks: 0 }
      cur.spend += Number(r.spend) || 0
      cur.conv += Number(r.conversions) || 0
      cur.clicks += Number(r.clicks) || 0
      genMap.set(r.gender, cur)
    }
    const genBest = [...genMap.entries()].filter(([k, v]) => v.conv > 0 && !k.includes('UNDETERMINED')).sort((a, b) => a[1].spend / a[1].conv - b[1].spend / b[1].conv)[0]
    if (genBest) items.push({ title: 'Melhor gênero', rows: [{ label: genderLabel(genBest[0]), metric: `CPA ${formatMetricValue(genBest[1].spend / genBest[1].conv, 'currency', currency)}`, confidence: computeConfidence(genBest[1].clicks, genBest[1].conv) }] })

    // Video — separado por objetivo da campanha-mãe (seção 68): um vídeo de Visualizações
    // não compete com um vídeo de campanha de Leads em vídeo, por exemplo.
    const vidMap = new Map<number, EntityAgg>()
    for (const r of videoQ.data ?? []) {
      const cur = vidMap.get(r.ad_id) ?? { id: r.ad_id, name: r.video_title ?? r.google_ad_id, campaign_id: r.campaign_id, spend: 0, clicks: 0, conv: 0, convValue: 0, views: 0, impr: 0 }
      cur.spend += Number(r.spend) || 0
      cur.clicks += Number(r.clicks) || 0
      cur.conv += Number(r.conversions) || 0
      cur.convValue += Number(r.conversions_value) || 0
      cur.views += Number(r.engagements) || 0
      cur.impr += Number(r.impressions) || 0
      vidMap.set(r.ad_id, cur)
    }
    const vidByObjective = new Map<CampaignSubtype, EntityAgg[]>()
    for (const v of vidMap.values()) {
      const subtype = campObjSubtypeById.get(v.campaign_id)
      if (!subtype) continue
      const list = vidByObjective.get(subtype) ?? []
      list.push(v)
      vidByObjective.set(subtype, list)
    }
    for (const [subtype, list] of vidByObjective) {
      const res = bestForSubtype(subtype, list)
      if (res) items.push({ title: `Melhor vídeo — ${campaignSubtypeLabel(subtype)}`, rows: [{ label: res.best.name, metric: res.metric, confidence: computeConfidence(res.best.views || res.best.clicks, res.best.conv) }] })
    }

    // Públicos — separado por objetivo da campanha-mãe (seção 68). Sem contagem de
    // visualização no nível de segmento, então objetivos de vídeo ficam sem ranking aqui.
    const audByObjective = new Map<CampaignSubtype, Map<string, EntityAgg>>()
    for (const r of audienceQ.data ?? []) {
      const subtype = campObjSubtypeById.get(r.campaign_id)
      if (!subtype) continue
      const bucket = audByObjective.get(subtype) ?? new Map<string, EntityAgg>()
      const cur = bucket.get(r.criterion_id) ?? {
        id: r.criterion_id,
        name: r.audience_name ?? `Segmento #${r.criterion_id}`,
        campaign_id: r.campaign_id,
        spend: 0,
        clicks: 0,
        conv: 0,
        convValue: 0,
        views: 0,
        impr: 0,
      }
      cur.spend += Number(r.spend) || 0
      cur.clicks += Number(r.clicks) || 0
      cur.conv += Number(r.conversions) || 0
      cur.convValue += Number(r.conversions_value) || 0
      cur.impr += Number(r.impressions) || 0
      bucket.set(r.criterion_id, cur)
      audByObjective.set(subtype, bucket)
    }
    for (const [subtype, bucket] of audByObjective) {
      const res = bestForSubtype(subtype, [...bucket.values()])
      if (res) items.push({ title: `Melhor público — ${campaignSubtypeLabel(subtype)}`, rows: [{ label: res.best.name, metric: res.metric, confidence: computeConfidence(res.best.clicks, res.best.conv) }] })
    }

    // Product
    const prodMap = new Map<number, { title: string; spend: number; conv: number; value: number; clicks: number }>()
    for (const r of productQ.data ?? []) {
      const cur = prodMap.get(r.product_id) ?? { title: r.product_title ?? r.product_item_id, spend: 0, conv: 0, value: 0, clicks: 0 }
      cur.spend += Number(r.spend) || 0
      cur.conv += Number(r.conversions) || 0
      cur.value += Number(r.conversions_value) || 0
      cur.clicks += Number(r.clicks) || 0
      prodMap.set(r.product_id, cur)
    }
    const prodBest = [...prodMap.values()].filter((p) => p.value > 0).sort((a, b) => b.value - a.value)[0]
    if (prodBest) items.push({ title: 'Melhor produto (receita)', rows: [{ label: prodBest.title, metric: formatMetricValue(prodBest.value, 'currency', currency), confidence: computeConfidence(prodBest.clicks, prodBest.conv) }] })

    return items
  }, [campaignQ.data, adGroupQ.data, keywordQ.data, adQ.data, deviceQ.data, ageQ.data, genderQ.data, videoQ.data, productQ.data, audienceQ.data, currency])

  if (isLoading) {
    return (
      <div className="space-y-4">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-32 rounded-xl" />
        ))}
      </div>
    )
  }

  return (
    <div className="space-y-8">
      <div>
        <h3 className="mb-3 text-sm font-semibold text-muted-foreground">Tendência (vs. período anterior)</h3>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <TrendCard label="Investimento" value={trend.curSpend} previous={trend.prvSpend} format="currency" currency={currency} lowerIsBetter={false} />
          <TrendCard label="Conversões" value={trend.curConv} previous={trend.prvConv} format="decimal" lowerIsBetter={false} />
          <TrendCard label="CTR" value={trend.ctr} previous={trend.ctrPrev} format="percentage" lowerIsBetter={false} />
          <TrendCard label="CPA" value={trend.cpa} previous={trend.cpaPrev} format="currency" currency={currency} lowerIsBetter />
        </div>
        {(spendTrendText || trafficConversionText || spendPace.text) && (
          <div className="mt-3 space-y-1 text-sm text-muted-foreground">
            {spendTrendText && <p>{spendTrendText}</p>}
            {trafficConversionText && <p>{trafficConversionText}</p>}
            {spendPace.text && <p>{spendPace.text}</p>}
          </div>
        )}
        <p className="mt-2 text-xs text-muted-foreground">
          Ritmo diário (últimos 30 dias, sempre): 7d {formatMetricValue(spendPace.avgSpend7d, 'currency', currency)}/dia · 14d{' '}
          {formatMetricValue(spendPace.avgSpend14d, 'currency', currency)}/dia · 30d {formatMetricValue(spendPace.avgSpend30d, 'currency', currency)}/dia
        </p>
      </div>

      <div>
        <h3 className="mb-3 text-sm font-semibold text-muted-foreground">Alertas ({alerts.length})</h3>
        {alerts.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhum alerta relevante nesse período — conta operando dentro do esperado.</p>
        ) : (
          <div className="space-y-2">
            {alerts.map((a, i) => (
              <AlertCard key={i} alert={a} />
            ))}
          </div>
        )}
      </div>

      {ranking.length > 0 && (
        <div>
          <h3 className="mb-3 text-sm font-semibold text-muted-foreground">Melhores e piores</h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {ranking.map((group) => (
              <div key={group.title} className="rounded-lg border bg-card p-4">
                <p className="mb-2 text-xs font-medium text-muted-foreground">{group.title}</p>
                <div className="space-y-2">
                  {group.rows.map((r, i) => (
                    <div key={i}>
                      <p className={`truncate text-sm font-medium ${r.negative ? 'text-red-600' : ''}`} title={r.label}>
                        {r.label}
                      </p>
                      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        {r.metric}
                        <span className="rounded-full border px-1.5 py-0 text-[10px]">{CONFIDENCE_LABEL[r.confidence]}</span>
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

interface RankRow {
  label: string
  metric: string
  confidence: Confidence
  negative?: boolean
}

function TrendCard({
  label,
  value,
  previous,
  format,
  currency,
  lowerIsBetter,
}: {
  label: string
  value: number | null
  previous: number | null
  format: 'currency' | 'percentage' | 'decimal'
  currency?: string
  lowerIsBetter: boolean
}) {
  const delta = value !== null && previous !== null ? pctChange(value, previous) : null
  const isGood = delta === null ? null : lowerIsBetter ? delta < 0 : delta > 0
  return (
    <div className="rounded-lg border bg-card p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-xl font-semibold tabular-nums">{formatMetricValue(value, format, currency)}</p>
      {delta !== null && Math.abs(delta) >= 0.5 && (
        <div className={`mt-1 flex items-center gap-1 text-xs font-medium ${isGood ? 'text-emerald-600' : 'text-red-600'}`}>
          {delta > 0 ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />}
          {Math.abs(delta).toFixed(0)}%
        </div>
      )}
      {delta !== null && Math.abs(delta) < 0.5 && (
        <div className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
          <Minus className="size-3" /> estável
        </div>
      )}
    </div>
  )
}

const PRIORITY_STYLE: Record<AlertPriority, string> = {
  urgente: 'border-red-200 bg-red-50/60',
  atencao: 'border-amber-200 bg-amber-50/60',
  oportunidade: 'border-emerald-200 bg-emerald-50/60',
  positivo: 'border-sky-200 bg-sky-50/60',
}
const PRIORITY_BADGE: Record<AlertPriority, string> = {
  urgente: 'bg-red-600 text-white',
  atencao: 'bg-amber-500 text-white',
  oportunidade: 'bg-emerald-600 text-white',
  positivo: 'bg-sky-600 text-white',
}

function AlertCard({ alert }: { alert: Alert }) {
  return (
    <div className={`rounded-lg border p-3 ${PRIORITY_STYLE[alert.priority]}`}>
      <div className="mb-1 flex items-center gap-2">
        <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${PRIORITY_BADGE[alert.priority]}`}>
          {PRIORITY_LABEL[alert.priority]}
        </span>
        <span className="text-sm font-medium">{alert.headline}</span>
      </div>
      <p className="text-sm text-muted-foreground">{alert.explanation}</p>
    </div>
  )
}
