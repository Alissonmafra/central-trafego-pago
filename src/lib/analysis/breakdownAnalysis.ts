import { getRateConfidence, type Confidence } from './dataConfidence'

/**
 * Destaque de segmentação (plataforma/posicionamento/idade/gênero) — o
 * mesmo formato pros 4, comparando o segmento com melhor custo por
 * resultado contra a média ponderada dos demais. Nunca sugere excluir
 * segmento automaticamente (seções 22-25) — só aponta o destaque.
 */

export interface BreakdownRow {
  key: string
  label: string
  spend: number
  impressions: number
  clicks: number
  results: number
  engagement?: number
}

export interface BreakdownHighlight {
  label: string
  spendSharePct: number
  resultsSharePct: number
  costPerResult: number
  costPerResultDeltaPct: number | null
  confidence: Confidence
  text: string
}

const MIN_RESULTS_FOR_HIGHLIGHT = 5

export function analyzeBreakdown(dimensionLabel: string, resultLabel: string, rows: BreakdownRow[]): BreakdownHighlight | null {
  const totalSpend = rows.reduce((s, r) => s + r.spend, 0)
  const totalResults = rows.reduce((s, r) => s + r.results, 0)
  const totalEngagement = rows.reduce((s, r) => s + (r.engagement ?? 0), 0)
  if (totalSpend <= 0) return null

  // Sem conversão nenhuma nessa segmentação (comum em campanhas de
  // branding/engajamento) — usa engajamento como métrica no lugar de
  // inventar uma taxa de conversão que não existe.
  const useEngagement = totalResults <= 0 && totalEngagement > 0
  const metricOf = (r: BreakdownRow) => (useEngagement ? (r.engagement ?? 0) : r.results)
  const resultLabelEffective = useEngagement ? 'engajamento' : resultLabel
  if (!useEngagement && totalResults <= 0) return null

  const eligible = rows.filter((r) => metricOf(r) >= MIN_RESULTS_FOR_HIGHLIGHT)
  if (eligible.length === 0) return null

  const withCost = eligible.map((r) => ({ ...r, costPerResult: r.spend / metricOf(r) }))
  const best = withCost.reduce((a, b) => (b.costPerResult < a.costPerResult ? b : a))

  const bestMetric = metricOf(best)
  const totalMetric = useEngagement ? totalEngagement : totalResults
  const othersSpend = totalSpend - best.spend
  const othersMetric = totalMetric - bestMetric
  const othersCostPerResult = othersMetric > 0 ? othersSpend / othersMetric : null
  const deltaPct = othersCostPerResult && othersCostPerResult > 0 ? ((best.costPerResult - othersCostPerResult) / othersCostPerResult) * 100 : null

  const spendSharePct = (best.spend / totalSpend) * 100
  const resultsSharePct = (bestMetric / totalMetric) * 100
  const confidence = getRateConfidence(bestMetric, 10, 30)

  let text = `${best.label} representa ${resultsSharePct.toFixed(0)}% d${useEngagement ? 'o' : 'os'} ${resultLabelEffective.toLowerCase()} com ${spendSharePct.toFixed(0)}% do investimento`
  if (deltaPct !== null && deltaPct < -5) {
    text += `, com custo por ${resultLabelEffective.toLowerCase()} ${Math.abs(deltaPct).toFixed(0)}% menor que o restante da segmentação.`
  } else if (deltaPct !== null && deltaPct > 5) {
    text += `, embora o custo por ${resultLabelEffective.toLowerCase()} seja ${deltaPct.toFixed(0)}% maior que o restante — vale investigar antes de escalar mais esse segmento.`
  } else {
    text += '.'
  }

  return {
    label: best.label,
    spendSharePct,
    resultsSharePct,
    costPerResult: best.costPerResult,
    costPerResultDeltaPct: deltaPct,
    confidence,
    text: `${dimensionLabel}: ${text}`,
  }
}
