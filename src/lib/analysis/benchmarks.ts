/**
 * Camada central de benchmarks — números de referência usados por todo o
 * motor de análise. Nenhuma regra deve hardcodar um percentual fora daqui.
 *
 * Hierarquia pretendida (só o nível "global" existe por enquanto):
 *   cliente > nicho > benchmark global
 * Ainda não há dado de nicho/meta por cliente no sistema — quando existir,
 * a função `getBenchmarks()` abaixo é o único lugar que precisa mudar.
 */

export interface Range {
  min: number
  max: number
}

export const BENCHMARKS = {
  conversion: {
    ctr: { attentionBelow: 0.5, goodFrom: 0.5, greatAbove: 1 },
    connectRate: { good: 80, observe: 70, attention: 60 },
    landingPageToLead: { min: 5, max: 15 } satisfies Range,
    whatsappClickToConversation: { min: 25, max: 40 } satisfies Range,
  },
  video: {
    hookRate: { good: 30, observe: 20 },
  },
  sales: {
    viewToCart: { min: 7, max: 10 } satisfies Range,
    cartToCheckout: { min: 50, max: 70 } satisfies Range,
    checkoutToPurchase: { min: 40, max: 60 } satisfies Range,
    connectRate: { good: 80 },
  },
  branding: {
    ctr: { good: 1 },
  },
  balance: {
    healthyAboveDays: 7,
    observeDays: 4,
    attentionDays: 2,
  },
  schedule: {
    urgentWithinDays: 1,
    warnWithinDays: 3,
  },
} as const

/** Cliente/nicho ainda não têm override — todo mundo usa o benchmark global por enquanto. */
export function getBenchmarks() {
  return BENCHMARKS
}

export type RateLevel = 'critical' | 'attention' | 'observe' | 'healthy' | 'excellent'

/** Classifica um valor contra uma faixa [min,max] "saudável", com um chão crítico. */
export function classifyRange(value: number | null, range: Range, criticalBelow?: number): RateLevel {
  if (value === null) return 'observe'
  if (criticalBelow !== undefined && value < criticalBelow) return 'critical'
  if (value < range.min) return 'attention'
  if (value <= range.max) return 'healthy'
  return 'excellent'
}

/** Classifica um valor contra um único piso "bom" (ex: connect rate, hook rate). */
export function classifyThreshold(value: number | null, thresholds: { good: number; observe?: number; attention?: number }): RateLevel {
  if (value === null) return 'observe'
  if (value >= thresholds.good) return 'healthy'
  if (thresholds.observe !== undefined && value >= thresholds.observe) return 'observe'
  if (thresholds.attention !== undefined && value >= thresholds.attention) return 'attention'
  return 'critical'
}
