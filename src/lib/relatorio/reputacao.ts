// Matriz de riscos e rótulos da Reputação (especificação 17, seção 3.8). Funções puras.
export type RiskLevelName = 'baixo' | 'moderado' | 'perigoso' | 'muito perigoso'
export type FrequencyName = 'baixa' | 'media' | 'alta'
export type RiskBand = 'baixo' | 'medio' | 'alto' | 'critico'

const RISK_VALUE: Record<string, number> = { baixo: 1, moderado: 2, perigoso: 3, 'muito perigoso': 4 }
const FREQUENCY_VALUE: Record<string, number> = { baixa: 1, media: 2, média: 2, alta: 3 }

export const RISK_ROWS: RiskLevelName[] = ['muito perigoso', 'perigoso', 'moderado', 'baixo']
export const FREQUENCY_COLS: FrequencyName[] = ['alta', 'media', 'baixa']

export function riskScore(risk: string, frequency: string): number | null {
  const r = RISK_VALUE[risk.trim().toLowerCase()]
  const f = FREQUENCY_VALUE[frequency.trim().toLowerCase()]
  return r && f ? r * f : null
}

export function riskBand(score: number | null): RiskBand {
  if (score == null) return 'baixo'
  if (score >= 9) return 'critico'
  if (score >= 6) return 'alto'
  if (score >= 3) return 'medio'
  return 'baixo'
}

export const RISK_BAND_LABEL: Record<RiskBand, string> = { critico: 'Crítico', alto: 'Alto', medio: 'Médio', baixo: 'Baixo' }

export function reputationStatusLabel(status: string): string {
  return ({ excelente: 'Excelente', boa: 'Boa', regular: 'Regular', critica: 'Crítica' } as Record<string, string>)[status] ?? status
}

export function countRisksByCell(risks: { risk: string; frequency: string }[]): Map<string, number> {
  const counts = new Map<string, number>()
  for (const r of risks) {
    const key = `${r.risk.trim().toLowerCase()}|${r.frequency.trim().toLowerCase()}`
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  return counts
}

export function starBuckets(ratings: (number | null | undefined)[]) {
  return {
    five: ratings.filter((r) => r === 5).length,
    mid: ratings.filter((r) => r === 3 || r === 4).length,
    low: ratings.filter((r) => r === 1 || r === 2).length,
  }
}

export function countLongReviews(texts: (string | null | undefined)[]): number {
  return texts.filter((t) => (t ?? '').trim().split(/\s+/).filter(Boolean).length >= 10).length
}
