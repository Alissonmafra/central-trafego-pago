/**
 * classifyCampaignObjective — determina o tipo real de uma campanha ANTES
 * de qualquer análise de métrica. Nunca usar a mesma régua de avaliação
 * pra todas as campanhas (princípio central do motor de análise).
 *
 * Não confia só no nome da campanha — usa objective (Meta), optimization_goal
 * e destination_type do conjunto dominante (por investimento). O nome só
 * entra como desempate de última instância, nunca como fonte única.
 */

export type ObjectiveCategory = 'conversion' | 'branding'

export type ObjectiveSubtype =
  | 'lead_native'
  | 'lead_landing_page'
  | 'whatsapp'
  | 'sales'
  | 'followers'
  | 'engagement'
  | 'video_views'
  | 'profile_visits'
  | 'reach'
  | 'awareness'
  | 'other'

export interface CampaignClassification {
  category: ObjectiveCategory
  subtype: ObjectiveSubtype
  /** Por que classificou assim — pra auditoria/depuração, nunca mostrado cru ao usuário. */
  reason: string
}

export interface ClassifierInput {
  objective: string | null
  optimizationGoal: string | null
  destinationType: string | null
  campaignName?: string | null
}

const SALES_OPT_GOALS = new Set(['OFFSITE_CONVERSIONS', 'VALUE', 'CONVERSIONS'])
const LEAD_OPT_GOALS = new Set(['LEAD_GENERATION', 'QUALITY_LEAD'])
const WHATSAPP_DESTINATIONS = new Set([
  'WHATSAPP',
  'MESSAGING_INSTAGRAM_DIRECT_WHATSAPP',
  'MESSENGER_OR_WHATSAPP',
])
const LANDING_PAGE_DESTINATIONS = new Set(['WEBSITE', 'ON_AD', 'SHOP_AUTOMATIC'])

const SALES_OBJECTIVES = new Set(['OUTCOME_SALES', 'CONVERSIONS'])
const LEAD_OBJECTIVES = new Set(['OUTCOME_LEADS', 'LEAD_GENERATION'])
const ENGAGEMENT_OBJECTIVES = new Set(['OUTCOME_ENGAGEMENT', 'POST_ENGAGEMENT', 'ENGAGEMENT'])
const AWARENESS_OBJECTIVES = new Set(['OUTCOME_AWARENESS', 'BRAND_AWARENESS', 'REACH'])
const TRAFFIC_OBJECTIVES = new Set(['OUTCOME_TRAFFIC', 'LINK_CLICKS'])

export function classifyCampaignObjective(input: ClassifierInput): CampaignClassification {
  const objective = (input.objective ?? '').toUpperCase()
  const optGoal = (input.optimizationGoal ?? '').toUpperCase()
  const destination = (input.destinationType ?? '').toUpperCase()
  const name = (input.campaignName ?? '').toLowerCase()

  // 1. WhatsApp/mensagens — sinal mais forte é o destination_type do conjunto.
  if (WHATSAPP_DESTINATIONS.has(destination) || optGoal === 'CONVERSATIONS') {
    return { category: 'conversion', subtype: 'whatsapp', reason: `destination_type=${destination || 'n/a'} optimization_goal=${optGoal}` }
  }

  // 2. Vendas — optimization_goal de conversão de valor/offsite, ou objective de vendas.
  if (SALES_OPT_GOALS.has(optGoal) || SALES_OBJECTIVES.has(objective)) {
    return { category: 'conversion', subtype: 'sales', reason: `optimization_goal=${optGoal} objective=${objective}` }
  }

  // 3. Leads — via formulário nativo (LEAD_GENERATION sem destino de site) ou landing page.
  if (LEAD_OPT_GOALS.has(optGoal) || LEAD_OBJECTIVES.has(objective)) {
    if (LANDING_PAGE_DESTINATIONS.has(destination)) {
      return { category: 'conversion', subtype: 'lead_landing_page', reason: `optimization_goal=${optGoal} destination_type=${destination}` }
    }
    return { category: 'conversion', subtype: 'lead_native', reason: `optimization_goal=${optGoal} objective=${objective}` }
  }

  // 4. Tráfego pro site sem evento de lead configurado ainda conta como
  //    "lead via landing page" pro funil (LPV é a métrica central) — só
  //    quando o destino é claramente um site.
  if (TRAFFIC_OBJECTIVES.has(objective) && LANDING_PAGE_DESTINATIONS.has(destination)) {
    return { category: 'conversion', subtype: 'lead_landing_page', reason: `objective=${objective} destination_type=${destination}` }
  }

  // 5. Branding — vídeo, seguidores, engajamento, alcance/reconhecimento.
  if (optGoal === 'THRUPLAY' || optGoal === 'VIDEO_VIEWS' || objective === 'OUTCOME_AWARENESS' && name.includes('vídeo')) {
    return { category: 'branding', subtype: 'video_views', reason: `optimization_goal=${optGoal}` }
  }
  if (optGoal === 'FOLLOWERS' || optGoal === 'PROFILE_VISIT' || name.includes('seguidor')) {
    return { category: 'branding', subtype: optGoal === 'PROFILE_VISIT' ? 'profile_visits' : 'followers', reason: `optimization_goal=${optGoal} nome="${input.campaignName ?? ''}"` }
  }
  if (ENGAGEMENT_OBJECTIVES.has(objective) || optGoal === 'POST_ENGAGEMENT' || optGoal === 'ENGAGED_USERS') {
    return { category: 'branding', subtype: 'engagement', reason: `objective=${objective} optimization_goal=${optGoal}` }
  }
  if (AWARENESS_OBJECTIVES.has(objective) || optGoal === 'REACH' || optGoal === 'AD_RECALL_LIFT') {
    return { category: 'branding', subtype: objective === 'OUTCOME_AWARENESS' ? 'awareness' : 'reach', reason: `objective=${objective} optimization_goal=${optGoal}` }
  }

  // 6. Sem sinal confiável nenhum — nunca inventa, devolve "other" explícito.
  return { category: 'branding', subtype: 'other', reason: 'sem sinal suficiente (objective/optimization_goal/destination_type ausentes ou não mapeados)' }
}

export const SUBTYPE_LABEL: Record<ObjectiveSubtype, string> = {
  lead_native: 'Leads (formulário nativo)',
  lead_landing_page: 'Leads (site/landing page)',
  whatsapp: 'WhatsApp / Mensagens',
  sales: 'Vendas',
  followers: 'Seguidores',
  engagement: 'Engajamento',
  video_views: 'Visualizações de vídeo',
  profile_visits: 'Visitas ao perfil',
  reach: 'Alcance',
  awareness: 'Reconhecimento de marca',
  other: 'Outro',
}
