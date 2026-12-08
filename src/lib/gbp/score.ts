import type { CriteriaConfigFile, CriterionResult } from './types'

export function overallScore(results: CriterionResult[], weights: Record<string, number> = {}): number {
  if (results.length === 0) return 0
  let weighted = 0
  let total = 0
  for (const r of results) {
    const w = weights[r.key] ?? 1
    weighted += r.status * w
    total += w
  }
  return total === 0 ? 0 : Math.round(weighted / total)
}

export function bandFor(score: number, config: CriteriaConfigFile) {
  const band = config.bands.find((b) => score >= b.min && score <= b.max)
  if (!band) throw new Error(`Nota fora das faixas configuradas: ${score}`)
  return band
}

export function countByStatus(results: CriterionResult[]) {
  return {
    weak: results.filter((r) => r.status === 0).length,
    fair: results.filter((r) => r.status === 50).length,
    good: results.filter((r) => r.status === 100).length,
  }
}
