/**
 * Classificador de campanhas Google Ads — seção 7 do briefing do módulo.
 * Google Ads não tem "objective" como o Meta; o sinal real disponível é
 * advertising_channel_type (tipo de campanha) + bidding_strategy_type
 * (pra que a campanha está otimizando). Nunca inferir pelo nome da campanha.
 */

export type GoogleCampaignType =
  | 'SEARCH'
  | 'VIDEO'
  | 'SHOPPING'
  | 'PERFORMANCE_MAX'
  | 'DISPLAY'
  | 'DEMAND_GEN'
  | 'APP'
  | 'OTHER'

export type CampaignPurpose = 'LEADS' | 'SALES' | 'TRAFFIC' | 'AWARENESS' | 'VIDEO_VIEWS' | 'OTHER'

const CHANNEL_TYPE_MAP: Record<string, GoogleCampaignType> = {
  SEARCH: 'SEARCH',
  VIDEO: 'VIDEO',
  SHOPPING: 'SHOPPING',
  PERFORMANCE_MAX: 'PERFORMANCE_MAX',
  DISPLAY: 'DISPLAY',
  DEMAND_GEN: 'DEMAND_GEN',
  MULTI_CHANNEL: 'DEMAND_GEN', // nome legado do mesmo produto
  APP: 'APP',
  APP_CAMPAIGN: 'APP',
}

export function classifyCampaignType(advertisingChannelType: string | null | undefined): GoogleCampaignType {
  if (!advertisingChannelType) return 'OTHER'
  return CHANNEL_TYPE_MAP[advertisingChannelType] ?? 'OTHER'
}

const CAMPAIGN_TYPE_LABELS: Record<GoogleCampaignType, string> = {
  SEARCH: 'Pesquisa',
  VIDEO: 'YouTube / Vídeo',
  SHOPPING: 'Shopping',
  PERFORMANCE_MAX: 'Performance Max',
  DISPLAY: 'Display',
  DEMAND_GEN: 'Demand Gen',
  APP: 'App',
  OTHER: 'Outro',
}

export function campaignTypeLabel(type: GoogleCampaignType): string {
  return CAMPAIGN_TYPE_LABELS[type]
}

/**
 * Finalidade da campanha, derivada da estratégia de lances real (bidding_strategy_type)
 * combinada com o tipo de canal — nunca do nome da campanha.
 */
export function classifyCampaignPurpose(
  channelType: GoogleCampaignType,
  biddingStrategyType: string | null | undefined,
): CampaignPurpose {
  const bidding = biddingStrategyType ?? ''

  if (channelType === 'VIDEO') {
    if (bidding === 'TARGET_CPV' || bidding === 'MAXIMIZE_CONVERSIONS') return 'VIDEO_VIEWS'
    return 'AWARENESS'
  }

  if (channelType === 'SHOPPING' || channelType === 'PERFORMANCE_MAX') return 'SALES'

  if (bidding === 'MAXIMIZE_CONVERSION_VALUE' || bidding === 'TARGET_ROAS') return 'SALES'
  if (bidding === 'MAXIMIZE_CONVERSIONS' || bidding === 'TARGET_CPA') return 'LEADS'
  if (bidding === 'MAXIMIZE_CLICKS' || bidding === 'MANUAL_CPC' || bidding === 'TARGET_SPEND') return 'TRAFFIC'
  if (channelType === 'DISPLAY' || channelType === 'DEMAND_GEN') return 'AWARENESS'

  return 'OTHER'
}

const BIDDING_STRATEGY_LABELS: Record<string, string> = {
  MAXIMIZE_CONVERSIONS: 'Maximizar conversões',
  MAXIMIZE_CONVERSION_VALUE: 'Maximizar valor da conversão',
  TARGET_CPA: 'CPA desejado',
  TARGET_ROAS: 'ROAS desejado',
  MAXIMIZE_CLICKS: 'Maximizar cliques',
  MANUAL_CPC: 'CPC manual',
  TARGET_SPEND: 'Maximizar cliques', // nome legado de MAXIMIZE_CLICKS
  TARGET_IMPRESSION_SHARE: 'Parcela de impressões desejada',
  TARGET_CPM: 'CPM desejado',
  TARGET_CPV: 'CPV desejado',
  COMMISSION: 'Comissão',
  PERCENT_CPC: '% do CPC',
}

export function biddingStrategyLabel(biddingStrategyType: string | null | undefined): string {
  if (!biddingStrategyType) return '—'
  return BIDDING_STRATEGY_LABELS[biddingStrategyType] ?? biddingStrategyType
}

/** Só campanhas SEARCH têm participação de impressão — as demais não se aplicam. */
export function hasImpressionShareMetrics(type: GoogleCampaignType): boolean {
  return type === 'SEARCH'
}

// ============================================================================
// Classificação por OBJETIVO REAL — pedido explícito do usuário: a IA precisa
// tratar campanha de conversão e campanha de marca/engajamento com lógicas
// diferentes, nunca comparando as duas com o mesmo critério (seções 1-4, 68).
// ============================================================================

export type CampaignObjectiveCategory = 'CONVERSION' | 'BRANDING' | 'UNKNOWN'

export type ConversionSubtype = 'LEAD' | 'SALES' | 'ECOMMERCE' | 'PHONE_CALL' | 'FORM_SUBMISSION' | 'OTHER_CONVERSION'
export type BrandingSubtype = 'VIDEO_VIEWS' | 'SUBSCRIBERS' | 'ENGAGEMENT' | 'AWARENESS' | 'REACH' | 'CONTENT_DISTRIBUTION' | 'OTHER_BRANDING'
export type CampaignSubtype = ConversionSubtype | BrandingSubtype

export type ObjectiveConfidence = 'low' | 'medium' | 'high'

export interface CampaignObjective {
  category: CampaignObjectiveCategory
  subtype: CampaignSubtype | null
  confidence: ObjectiveConfidence
}

/**
 * Classifica o OBJETIVO real da campanha — nunca o nome. Usa advertising_channel_type
 * + bidding_strategy_type (sinais reais da API) + se a conta rastreia valor de conversão
 * (proxy pra distinguir SALES de LEAD quando a estratégia de lances não deixa claro).
 * A confiança reflete quão diretos são os sinais disponíveis — nunca "high" quando
 * o sinal é ambíguo (seção 3: "se não houver dados suficientes, evitar recomendações agressivas").
 */
export function classifyCampaignObjective(
  channelType: GoogleCampaignType,
  biddingStrategyType: string | null | undefined,
  hasConversionValue: boolean,
): CampaignObjective {
  const bidding = biddingStrategyType ?? ''

  if (channelType === 'VIDEO') {
    if (bidding === 'MAXIMIZE_CONVERSIONS' || bidding === 'MAXIMIZE_CONVERSION_VALUE' || bidding === 'TARGET_ROAS' || bidding === 'TARGET_CPA') {
      return { category: 'CONVERSION', subtype: hasConversionValue ? 'SALES' : 'LEAD', confidence: 'medium' }
    }
    if (bidding === 'TARGET_CPV') return { category: 'BRANDING', subtype: 'VIDEO_VIEWS', confidence: 'high' }
    if (bidding === 'TARGET_CPM' || bidding === 'TARGET_IMPRESSION_SHARE') return { category: 'BRANDING', subtype: 'REACH', confidence: 'medium' }
    return { category: 'BRANDING', subtype: 'VIDEO_VIEWS', confidence: 'low' }
  }

  if (channelType === 'SHOPPING') return { category: 'CONVERSION', subtype: 'ECOMMERCE', confidence: 'high' }

  if (channelType === 'PERFORMANCE_MAX') {
    return { category: 'CONVERSION', subtype: hasConversionValue ? 'SALES' : 'LEAD', confidence: hasConversionValue ? 'high' : 'medium' }
  }

  if (channelType === 'DISPLAY' || channelType === 'DEMAND_GEN') {
    if (bidding === 'MAXIMIZE_CONVERSION_VALUE' || bidding === 'TARGET_ROAS') return { category: 'CONVERSION', subtype: 'SALES', confidence: 'medium' }
    if (bidding === 'MAXIMIZE_CONVERSIONS' || bidding === 'TARGET_CPA') return { category: 'CONVERSION', subtype: hasConversionValue ? 'SALES' : 'LEAD', confidence: 'medium' }
    return { category: 'BRANDING', subtype: 'AWARENESS', confidence: 'low' }
  }

  // SEARCH / APP / OTHER
  if (bidding === 'MAXIMIZE_CONVERSION_VALUE' || bidding === 'TARGET_ROAS') {
    return { category: 'CONVERSION', subtype: 'SALES', confidence: 'high' }
  }
  if (bidding === 'MAXIMIZE_CONVERSIONS' || bidding === 'TARGET_CPA') {
    return { category: 'CONVERSION', subtype: hasConversionValue ? 'SALES' : 'LEAD', confidence: hasConversionValue ? 'medium' : 'high' }
  }
  if (bidding === 'MAXIMIZE_CLICKS' || bidding === 'MANUAL_CPC' || bidding === 'TARGET_SPEND') {
    // otimizado por clique, não por conversão — objetivo real é ambíguo sem mais sinal
    return { category: 'UNKNOWN', subtype: null, confidence: 'low' }
  }
  if (bidding === 'TARGET_IMPRESSION_SHARE') return { category: 'BRANDING', subtype: 'REACH', confidence: 'medium' }

  return { category: 'UNKNOWN', subtype: null, confidence: 'low' }
}

const SUBTYPE_LABELS: Record<CampaignSubtype, string> = {
  LEAD: 'Geração de leads',
  SALES: 'Vendas',
  ECOMMERCE: 'E-commerce',
  PHONE_CALL: 'Ligação',
  FORM_SUBMISSION: 'Formulário',
  OTHER_CONVERSION: 'Conversão (outro)',
  VIDEO_VIEWS: 'Visualizações de vídeo',
  SUBSCRIBERS: 'Inscritos',
  ENGAGEMENT: 'Engajamento',
  AWARENESS: 'Reconhecimento de marca',
  REACH: 'Alcance',
  CONTENT_DISTRIBUTION: 'Distribuição de conteúdo',
  OTHER_BRANDING: 'Marca (outro)',
}

export function campaignSubtypeLabel(subtype: CampaignSubtype | null): string {
  if (!subtype) return 'Não identificado'
  return SUBTYPE_LABELS[subtype]
}

/**
 * Perfil de KPI por subtipo de objetivo (seção 67) — define qual métrica é
 * primária, secundária ou só diagnóstica. A IA e os rankings usam isso pra
 * nunca julgar uma campanha de marca pelo CPA, nem uma de vendas pelo CTR.
 * "views"/"cpv"/etc para vídeo já existem; earnedSubscribers NÃO existe na
 * API (confirmado na Fase 4) — o perfil de SUBSCRIBERS cai pra métricas de
 * visualização como aproximação honesta, nunca inventando custo por inscrito.
 */
export interface MetricProfile {
  primary: string[]
  secondary: string[]
  diagnostic: string[]
}

const CONVERSION_LEAD_PROFILE: MetricProfile = {
  primary: ['conversions', 'costPerConversion', 'conversionRate'],
  secondary: ['ctr', 'cpc', 'clicks'],
  diagnostic: ['impressionShare', 'lostBudget', 'lostRank', 'qualityScore', 'searchTerms'],
}
const CONVERSION_SALES_PROFILE: MetricProfile = {
  primary: ['conversions', 'conversionValue', 'roas', 'costPerConversion'],
  secondary: ['conversionRate', 'ctr', 'cpc'],
  diagnostic: ['impressionShare', 'products', 'searchTerms', 'devices', 'locations'],
}
const VIDEO_VIEWS_PROFILE: MetricProfile = {
  primary: ['views', 'viewRate', 'cpv', 'video25', 'video50', 'video75', 'video100'],
  secondary: ['impressions', 'cpm', 'frequency'],
  diagnostic: ['audiences', 'age', 'gender', 'devices'],
}
const AWARENESS_PROFILE: MetricProfile = {
  primary: ['reach', 'impressions', 'cpm', 'frequency'],
  secondary: ['views', 'viewRate'],
  diagnostic: [],
}

export const campaignMetricProfiles: Record<CampaignSubtype, MetricProfile> = {
  LEAD: CONVERSION_LEAD_PROFILE,
  PHONE_CALL: CONVERSION_LEAD_PROFILE,
  FORM_SUBMISSION: CONVERSION_LEAD_PROFILE,
  OTHER_CONVERSION: CONVERSION_LEAD_PROFILE,
  SALES: CONVERSION_SALES_PROFILE,
  ECOMMERCE: CONVERSION_SALES_PROFILE,
  VIDEO_VIEWS: VIDEO_VIEWS_PROFILE,
  ENGAGEMENT: VIDEO_VIEWS_PROFILE,
  CONTENT_DISTRIBUTION: VIDEO_VIEWS_PROFILE,
  // seção 36: perfil ideal seria earnedSubscribers/costPerSubscriber, mas esses campos
  // não existem na API (confirmado) — usa visualização como proxy honesto.
  SUBSCRIBERS: VIDEO_VIEWS_PROFILE,
  AWARENESS: AWARENESS_PROFILE,
  REACH: AWARENESS_PROFILE,
  OTHER_BRANDING: AWARENESS_PROFILE,
}

export function getMetricProfile(subtype: CampaignSubtype | null): MetricProfile | null {
  if (!subtype) return null
  return campaignMetricProfiles[subtype]
}
