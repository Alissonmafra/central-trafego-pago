/**
 * Ranking de campanha/conjunto/anúncio/criativo — nunca elege vencedor só
 * pelo menor custo se a amostra for pequena (ex: 1 lead). Reaproveita as
 * mesmas linhas já agregadas pelas tabelas existentes (EntityMetricRow /
 * AggregatedCreative) — nenhum fetch novo.
 */

export interface RankableRow {
  key: string | number
  name: string
  spend: number
  results: number
  engagement?: number
}

export interface RankingPick<T> {
  row: T
  reason: string
}

export interface RankingOutcome<T> {
  bestEfficiency: RankingPick<T> | null
  mostVolume: RankingPick<T> | null
  worstEfficiency: RankingPick<T> | null
  insufficientSampleNote: string | null
}

/**
 * @param minResults amostra mínima de "results" pra entrar na disputa de eficiência (padrão 5).
 * @param useEngagement quando true, ranqueia por engajamento/custo-por-engajamento em vez de results
 *   (branding: results é quase sempre 0 nas campanhas de engajamento/seguidores).
 */
export function rankEntities<T extends RankableRow>(
  rows: T[],
  opts: { minResults?: number; useEngagement?: boolean; label?: string } = {},
): RankingOutcome<T> {
  const minResults = opts.minResults ?? 5
  const label = opts.label ?? 'resultado'
  const withSpend = rows.filter((r) => r.spend > 0)

  const mostVolume = withSpend.length > 0 ? withSpend.reduce((a, b) => (b.spend > a.spend ? b : a)) : null

  const metricOf = (r: T) => (opts.useEngagement ? (r.engagement ?? 0) : r.results)
  const minSample = opts.useEngagement ? Math.max(10, minResults) : minResults
  const eligible = withSpend.filter((r) => metricOf(r) >= minSample)

  if (eligible.length === 0) {
    return {
      bestEfficiency: null,
      mostVolume: mostVolume ? { row: mostVolume, reason: `Maior investimento (${mostVolume.spend.toFixed(2)}).` } : null,
      worstEfficiency: null,
      insufficientSampleNote: `Nenhuma entidade atingiu ${minSample} ${label}(s) no período — ainda não há amostra suficiente pra eleger a mais eficiente.`,
    }
  }

  const costOf = (r: T) => r.spend / metricOf(r)
  const best = eligible.reduce((a, b) => (costOf(b) < costOf(a) ? b : a))
  const worst = eligible.length > 1 ? eligible.reduce((a, b) => (costOf(b) > costOf(a) ? b : a)) : null

  return {
    bestEfficiency: { row: best, reason: `Menor custo por ${label} (${costOf(best).toFixed(2)}) com amostra suficiente (${metricOf(best)} ${label}(s)).` },
    mostVolume: mostVolume ? { row: mostVolume, reason: `Maior investimento (${mostVolume.spend.toFixed(2)}).` } : null,
    worstEfficiency: worst && worst.key !== best.key ? { row: worst, reason: `Maior custo por ${label} entre as que têm amostra suficiente.` } : null,
    insufficientSampleNote: null,
  }
}
