export type BalanceStatus = 'saudavel' | 'observar' | 'atencao' | 'urgente' | 'indisponivel'

/** Campos mínimos pra calcular pacing — usado tanto por contas Meta quanto Google Ads. */
export interface BudgetPacingInput {
  monthly_budget: number | null
  spend_month: number | null
  days_elapsed_month: number
  days_in_month: number
}

/** Regras da seção 30 do briefing: dias de saldo restante → status. */
export function balanceStatus(daysOfBalance: number | null): BalanceStatus {
  if (daysOfBalance === null || daysOfBalance === undefined) return 'indisponivel'
  if (daysOfBalance > 7) return 'saudavel'
  if (daysOfBalance >= 4) return 'observar'
  if (daysOfBalance >= 2) return 'atencao'
  return 'urgente'
}

export const BALANCE_STATUS_LABEL: Record<BalanceStatus, string> = {
  saudavel: 'Saudável',
  observar: 'Observar',
  atencao: 'Atenção',
  urgente: 'Saldo crítico',
  indisponivel: 'Não disponível',
}

export interface BudgetPacing {
  pctUsed: number | null
  pctMonthElapsed: number
  projectedMonthEnd: number | null
  difference: number | null // projeção - orçamento (positivo = vai estourar)
  pacingLabel: string
}

/** Seção 7 do briefing: ritmo de gasto do orçamento mensal vs. dias transcorridos. */
export function computeBudgetPacing(f: BudgetPacingInput): BudgetPacing | null {
  if (!f.monthly_budget || f.monthly_budget <= 0) return null

  const pctMonthElapsed = (f.days_elapsed_month / f.days_in_month) * 100
  const spendMonth = f.spend_month ?? 0
  const pctUsed = (spendMonth / f.monthly_budget) * 100
  const dailyAvg = f.days_elapsed_month > 0 ? spendMonth / f.days_elapsed_month : 0
  const projectedMonthEnd = dailyAvg * f.days_in_month
  const difference = projectedMonthEnd - f.monthly_budget

  let pacingLabel: string
  const gap = pctUsed - pctMonthElapsed
  if (gap > 15) pacingLabel = 'Risco de ultrapassar o orçamento'
  else if (gap > 5) pacingLabel = 'Levemente acima do ritmo'
  else if (gap < -15) pacingLabel = 'Muito abaixo do ritmo (sub-investindo)'
  else if (gap < -5) pacingLabel = 'Levemente abaixo do ritmo'
  else pacingLabel = 'No ritmo esperado'

  return { pctUsed, pctMonthElapsed, projectedMonthEnd, difference, pacingLabel }
}
