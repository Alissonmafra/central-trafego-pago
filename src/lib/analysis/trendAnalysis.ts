import { pctChange } from '@/lib/metrics'

export interface TrendWindow {
  spend: number
  results: number
  costPerResult: number | null
}

export interface TrendComparison {
  current: TrendWindow
  previous: TrendWindow
  costPerResultChangePct: number | null
  spendChangePct: number | null
  resultsChangePct: number | null
}

export function compareWindows(current: TrendWindow, previous: TrendWindow): TrendComparison {
  return {
    current,
    previous,
    costPerResultChangePct: pctChange(current.costPerResult, previous.costPerResult),
    spendChangePct: pctChange(current.spend, previous.spend),
    resultsChangePct: pctChange(current.results, previous.results),
  }
}

/**
 * Interpreta 7d vs. 14d de custo por resultado — não só reporta o número,
 * diferencia "deterioração recente" de "melhora recente" (seção 31).
 */
export function interpretCostTrend(trend7d: TrendComparison, trend14d: TrendComparison): string | null {
  const c7 = trend7d.costPerResultChangePct
  const c14 = trend14d.costPerResultChangePct
  if (c7 === null && c14 === null) return null

  const worsened7 = c7 !== null && c7 > 10
  const improved7 = c7 !== null && c7 < -10
  const worsened14 = c14 !== null && c14 > 10
  const improved14 = c14 !== null && c14 < -10

  if (worsened7 && !worsened14) {
    return `A deterioração é recente e se intensificou na última semana (custo por resultado ${c7!.toFixed(0)}% nos últimos 7 dias, contra ${c14 !== null ? c14.toFixed(0) + '%' : 'estável'} em 14 dias).`
  }
  if (improved7 && worsened14) {
    return `Apesar do período de 14 dias ainda apresentar custo elevado (${c14!.toFixed(0)}%), houve recuperação relevante na última semana (${c7!.toFixed(0)}%).`
  }
  if (worsened7 && worsened14) {
    return `O custo por resultado vem piorando de forma consistente, tanto nos últimos 7 dias (${c7!.toFixed(0)}%) quanto nos últimos 14 (${c14!.toFixed(0)}%).`
  }
  if (improved7 && improved14) {
    return `O custo por resultado vem melhorando de forma consistente nos últimos 7 (${c7!.toFixed(0)}%) e 14 dias (${c14!.toFixed(0)}%).`
  }
  if (c7 !== null && Math.abs(c7) <= 10 && c14 !== null && Math.abs(c14) <= 10) {
    return 'O custo por resultado permaneceu praticamente estável nas últimas semanas.'
  }
  return null
}

export interface SpendPacing {
  avg7d: number
  avg14d: number
  avg30d: number
}

/** Detecta aceleração/desaceleração de ritmo de gasto mesmo com orçamento diário fixo (seção 33). */
export function interpretSpendPacing(pacing: SpendPacing): string | null {
  if (pacing.avg30d <= 0) return null
  const changeVs30d = ((pacing.avg7d - pacing.avg30d) / pacing.avg30d) * 100
  if (Math.abs(changeVs30d) < 20) return null
  const direction = changeVs30d > 0 ? 'aumentou' : 'diminuiu'
  return `O ritmo de investimento ${direction} aproximadamente ${Math.abs(changeVs30d).toFixed(0)}% em relação à média de 30 dias (R$${pacing.avg30d.toFixed(0)}/dia → R$${pacing.avg7d.toFixed(0)}/dia nos últimos 7 dias).`
}

export interface FatigueSignals {
  frequencyTrendUp: boolean
  ctrTrendDown: boolean
  costPerResultTrendUp: boolean
  hookRateTrendDown: boolean | null
}

/** Fadiga criativa só é sinalizada com força quando VÁRIOS sinais apontam junto (seção 44). */
export function detectFatigue(signals: FatigueSignals): { level: 'strong' | 'weak' | 'none'; note: string } {
  const strong = [signals.frequencyTrendUp, signals.ctrTrendDown, signals.costPerResultTrendUp, signals.hookRateTrendDown === true].filter(Boolean).length
  if (strong >= 3) {
    return { level: 'strong', note: 'Existem sinais consistentes de fadiga criativa.' }
  }
  if (strong === 2) {
    return { level: 'weak', note: 'Alguns sinais de possível fadiga criativa — vale acompanhar, mas ainda não é conclusivo.' }
  }
  return { level: 'none', note: 'Sem sinais relevantes de fadiga criativa.' }
}
