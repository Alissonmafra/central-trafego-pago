/**
 * Rótulos por objetivo de campanha (seção 40 do briefing).
 * A Meta usa enums diferentes entre contas antigas e o ODAX (Outcome-Driven
 * Ads Experiences) atual — mapeamos os valores conhecidos e caímos num
 * rótulo genérico honesto para o resto, em vez de adivinhar.
 */
const OBJECTIVE_LABELS: Record<string, { label: string; resultLabel: string }> = {
  OUTCOME_LEADS: { label: 'Geração de Leads', resultLabel: 'Leads' },
  OUTCOME_SALES: { label: 'Vendas', resultLabel: 'Compras' },
  OUTCOME_ENGAGEMENT: { label: 'Engajamento', resultLabel: 'Engajamentos' },
  OUTCOME_AWARENESS: { label: 'Reconhecimento', resultLabel: 'Alcance' },
  OUTCOME_TRAFFIC: { label: 'Tráfego', resultLabel: 'Cliques no link' },
  OUTCOME_APP_PROMOTION: { label: 'Promoção de App', resultLabel: 'Instalações' },
  LEAD_GENERATION: { label: 'Geração de Leads', resultLabel: 'Leads' },
  CONVERSIONS: { label: 'Conversões', resultLabel: 'Conversões' },
  MESSAGES: { label: 'Mensagens', resultLabel: 'Conversas' },
  LINK_CLICKS: { label: 'Tráfego', resultLabel: 'Cliques no link' },
  POST_ENGAGEMENT: { label: 'Engajamento', resultLabel: 'Engajamentos' },
  VIDEO_VIEWS: { label: 'Visualizações de Vídeo', resultLabel: 'Reproduções' },
  BRAND_AWARENESS: { label: 'Reconhecimento de Marca', resultLabel: 'Alcance' },
  REACH: { label: 'Alcance', resultLabel: 'Alcance' },
}

export function objectiveInfo(objective: string | null | undefined) {
  if (!objective) return { label: 'Não identificado', resultLabel: 'Resultados' }
  return OBJECTIVE_LABELS[objective] ?? { label: objective, resultLabel: 'Resultados' }
}

/**
 * Canal predominante de resultado da conta — mais preciso que o objetivo
 * puro da campanha, pois cruza destination_type (ex: WHATSAPP) e
 * optimization_goal (ex: LEAD_GENERATION) no nível do conjunto de anúncios.
 * Calculado no banco (view v_account_health.dominant_channel).
 */
export type DominantChannel = 'whatsapp' | 'leads' | 'vendas' | null

export const CHANNEL_INFO: Record<NonNullable<DominantChannel>, { label: string; resultLabel: string; emoji: string }> = {
  whatsapp: { label: 'WhatsApp', resultLabel: 'Conversas', emoji: '💬' },
  leads: { label: 'Leads', resultLabel: 'Leads', emoji: '🎯' },
  vendas: { label: 'Vendas', resultLabel: 'Vendas', emoji: '🛒' },
}

/** Objetivo predominante de uma conta, pelo maior número de campanhas. */
export function dominantObjective(objectives: (string | null)[]): string | null {
  const counts = new Map<string, number>()
  for (const o of objectives) {
    if (!o) continue
    counts.set(o, (counts.get(o) ?? 0) + 1)
  }
  let best: string | null = null
  let bestCount = 0
  for (const [o, c] of counts) {
    if (c > bestCount) {
      best = o
      bestCount = c
    }
  }
  return best
}
