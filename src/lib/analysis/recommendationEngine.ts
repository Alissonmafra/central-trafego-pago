import type { CampaignAnalysisRow } from '@/types'
import { classifyCampaignObjective, SUBTYPE_LABEL, type CampaignClassification } from './campaignClassifier'
import {
  computeConnectRate,
  computeLpvToLead,
  computeWhatsappClickToConversation,
  computeViewToCart,
  computeCartToCheckout,
  computeCheckoutToPurchase,
  computeCtrLevel,
  diagnoseLeadLandingPage,
  diagnoseWhatsapp,
  diagnoseSales,
  type FunnelDiagnosis,
} from './funnelAnalysis'
import { getDataConfidence, type Confidence } from './dataConfidence'
import { findScheduleAlerts, type ScheduleFinding } from './scheduleAnalysis'

export type Priority = 'urgent' | 'high' | 'medium' | 'opportunity'

export interface CampaignInsight {
  campaignId: number
  campaignName: string
  classification: CampaignClassification
  spend: number
  results: number
  costPerResult: number | null
  ctr: number | null
  confidence: Confidence
  diagnosis: FunnelDiagnosis | null
  priority: Priority | null
  priorityReason: string | null
}

function ctrOf(row: CampaignAnalysisRow): number | null {
  return row.impressions > 0 ? (row.clicks / row.impressions) * 100 : null
}

/** Analisa UMA campanha — classifica o objetivo antes de decidir quais métricas importam. */
export function analyzeCampaign(row: CampaignAnalysisRow): CampaignInsight {
  const classification = classifyCampaignObjective({
    objective: row.objective,
    optimizationGoal: row.optimization_goal,
    destinationType: row.destination_type,
    campaignName: row.campaign_name,
  })

  const ctr = ctrOf(row)
  const ctrLevel = computeCtrLevel(ctr, classification.category)
  const confidence = getDataConfidence({ spend: row.spend, impressions: row.impressions, clicks: row.clicks, results: row.results })
  const costPerResult = row.results > 0 ? row.spend / row.results : null

  let diagnosis: FunnelDiagnosis | null = null
  if (classification.subtype === 'lead_landing_page') {
    const connectRate = computeConnectRate(row.landing_page_views, row.unique_link_clicks ?? 0)
    const lpvToLead = computeLpvToLead(row.results, row.landing_page_views)
    diagnosis = diagnoseLeadLandingPage(ctrLevel, connectRate, lpvToLead)
  } else if (classification.subtype === 'whatsapp') {
    const clickToConversation = computeWhatsappClickToConversation(row.messaging_conversations, row.link_clicks)
    diagnosis = diagnoseWhatsapp(ctrLevel, clickToConversation)
  } else if (classification.subtype === 'sales') {
    const connectRate = computeConnectRate(row.landing_page_views, row.unique_link_clicks ?? 0)
    const viewToCart = computeViewToCart(row.add_to_cart, row.landing_page_views)
    const cartToCheckout = computeCartToCheckout(row.initiate_checkout, row.add_to_cart)
    const checkoutToPurchase = computeCheckoutToPurchase(row.results, row.initiate_checkout)
    diagnosis = diagnoseSales(ctrLevel, connectRate, viewToCart, cartToCheckout, checkoutToPurchase)
  }

  return {
    campaignId: row.campaign_id,
    campaignName: row.campaign_name,
    classification,
    spend: row.spend,
    results: row.results,
    costPerResult,
    ctr,
    confidence,
    diagnosis,
    priority: null,
    priorityReason: null,
  }
}

export interface AccountRecommendation {
  summary: string
  positives: string[]
  attentionPoints: string[]
  actions: string[]
  priorities: { level: Priority; text: string }[]
}

const PRIORITY_LABEL: Record<Priority, string> = {
  urgent: 'Urgente',
  high: 'Alta prioridade',
  medium: 'Média prioridade',
  opportunity: 'Oportunidade',
}
export { PRIORITY_LABEL }

/**
 * Monta a narrativa estruturada de uma conta a partir das campanhas já
 * classificadas/diagnosticadas + alertas de agenda + saldo. Só interpreta
 * o que já foi calculado — nenhuma conta nova acontece aqui.
 */
export function buildAccountRecommendation(
  insights: CampaignInsight[],
  scheduleAlerts: ScheduleFinding[],
  costTrendNote: string | null,
  balanceNote: string | null,
): AccountRecommendation {
  const positives: string[] = []
  const attentionPoints: string[] = []
  const actions: string[] = []
  const priorities: { level: Priority; text: string }[] = []

  // Urgente: saldo crítico, conjunto encerrado por data.
  if (balanceNote) priorities.push({ level: 'urgent', text: balanceNote })
  for (const s of scheduleAlerts) {
    if (s.level === 'ended' || s.level === 'urgent') {
      priorities.push({ level: 'urgent', text: `${s.adsetName}: ${s.message}` })
      attentionPoints.push(`${s.adsetName} (${s.campaignName ?? 'sem campanha'}): ${s.message}`)
    } else if (s.level === 'warn') {
      priorities.push({ level: 'medium', text: `${s.adsetName}: ${s.message}` })
    }
  }

  if (costTrendNote) attentionPoints.push(costTrendNote)

  const sortedBySpend = [...insights].sort((a, b) => b.spend - a.spend)
  for (const insight of sortedBySpend) {
    if (insight.confidence === 'low') continue // amostra baixa — não vira ponto forte nem fraco
    const label = SUBTYPE_LABEL[insight.classification.subtype]
    if (insight.diagnosis) {
      const isPositive = insight.diagnosis.headline.toLowerCase().includes('saudável') || insight.diagnosis.headline.toLowerCase().includes('boa conversão')
      const text = `${insight.campaignName} (${label}): ${insight.diagnosis.explanation}`
      if (isPositive) {
        positives.push(text)
      } else {
        attentionPoints.push(text)
        priorities.push({
          level: insight.spend > (sortedBySpend[0]?.spend ?? 0) * 0.3 ? 'high' : 'medium',
          text: `${insight.campaignName}: ${insight.diagnosis.headline}`,
        })
      }
    }
  }

  const totalSpend = insights.reduce((s, i) => s + i.spend, 0)
  const totalResults = insights.reduce((s, i) => s + i.results, 0)
  const avgCostPerResult = totalResults > 0 ? totalSpend / totalResults : null

  const summaryParts = [
    `Investimento total no período: ${totalSpend.toFixed(2)} em ${insights.length} campanha${insights.length === 1 ? '' : 's'} com atividade.`,
  ]
  if (avgCostPerResult !== null) summaryParts.push(`Custo médio por resultado: ${avgCostPerResult.toFixed(2)}.`)
  if (costTrendNote) summaryParts.push(costTrendNote)

  if (positives.length === 0) positives.push('Nenhum ponto de destaque com confiança suficiente ainda neste período.')
  if (attentionPoints.length === 0) attentionPoints.push('Nenhum ponto de atenção identificado com confiança suficiente neste período.')
  if (actions.length === 0 && attentionPoints.length > 0 && priorities.length > 0) {
    actions.push('Revisar os pontos de atenção listados acima antes de qualquer alteração de orçamento ou público.')
  }
  if (priorities.length === 0) {
    priorities.push({ level: 'opportunity', text: 'Sem prioridades urgentes no momento — manter acompanhamento normal.' })
  }

  const priorityOrder: Record<Priority, number> = { urgent: 0, high: 1, medium: 2, opportunity: 3 }
  priorities.sort((a, b) => priorityOrder[a.level] - priorityOrder[b.level])

  return {
    summary: summaryParts.join(' '),
    positives,
    attentionPoints,
    actions,
    priorities: priorities.slice(0, 8),
  }
}

export { findScheduleAlerts }
