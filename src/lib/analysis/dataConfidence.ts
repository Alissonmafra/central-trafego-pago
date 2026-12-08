/**
 * Diferencia SINAL de CONCLUSÃO. Toda regra do motor de análise deve
 * checar confiança antes de afirmar algo com força — amostra pequena vira
 * "ainda não há volume suficiente", nunca um diagnóstico definitivo.
 */

export type Confidence = 'low' | 'medium' | 'high'

export interface ConfidenceInput {
  spend: number
  impressions: number
  clicks: number
  results: number
}

/**
 * Limiares deliberadamente conservadores: exigem volume real antes de
 * "high". Investimento sozinho não basta — precisa de cliques/resultados
 * pra qualquer proporção (CTR, taxa de conversão) fazer sentido estatístico.
 */
export function getDataConfidence(input: ConfidenceInput): Confidence {
  const { spend, impressions, clicks, results } = input
  if (spend >= 300 && impressions >= 3000 && clicks >= 30 && results >= 10) return 'high'
  if (spend >= 50 && impressions >= 500 && clicks >= 5) return 'medium'
  return 'low'
}

/** Confiança específica de uma TAXA (ex: LPV→Lead) — depende do denominador dela, não do investimento geral. */
export function getRateConfidence(denominator: number, minForMedium = 20, minForHigh = 100): Confidence {
  if (denominator >= minForHigh) return 'high'
  if (denominator >= minForMedium) return 'medium'
  return 'low'
}

export const CONFIDENCE_LABEL: Record<Confidence, string> = {
  low: 'Amostra baixa',
  medium: 'Amostra média',
  high: 'Amostra confiável',
}

export function insufficientDataNote(what: string): string {
  return `Ainda não há volume suficiente para uma conclusão confiável sobre ${what}.`
}
