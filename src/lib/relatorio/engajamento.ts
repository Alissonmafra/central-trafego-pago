// Indicadores do módulo Engajamento do Relatório Avançado. Funções puras.
import { monthlyVariation } from './formulas'
import { ACTION_LABELS, type DailyRow } from './metricas'

export type ActionKey = keyof typeof ACTION_LABELS
export const ACTION_KEYS = Object.keys(ACTION_LABELS) as ActionKey[]
const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0)
const pct = (part: number, total: number) => (total === 0 ? 0 : Math.round((part / total) * 1000) / 10)

export function engagementOverview(rows: DailyRow[]) {
  const totals = Object.fromEntries(ACTION_KEYS.map((k) => [k, sum(rows.map((r) => r[k]))])) as Record<ActionKey, number>
  const total = sum(ACTION_KEYS.map((k) => totals[k]))
  const shares = Object.fromEntries(ACTION_KEYS.map((k) => [k, pct(totals[k], total)])) as Record<ActionKey, number>

  const monthMap = new Map<string, Record<ActionKey, number>>()
  const weekday = new Array(7).fill(0)
  for (const r of rows) {
    const m = r.date.slice(0, 7)
    const cur = monthMap.get(m) ?? (Object.fromEntries(ACTION_KEYS.map((k) => [k, 0])) as Record<ActionKey, number>)
    for (const k of ACTION_KEYS) cur[k] += r[k]
    monthMap.set(m, cur)
    const [y, mo, d] = r.date.slice(0, 10).split('-').map(Number)
    weekday[new Date(y, mo - 1, d).getDay()] += ACTION_KEYS.reduce((a, k) => a + r[k], 0)
  }
  const months = [...monthMap.keys()].sort()
  const monthly = months.map((m) => ({ month: m, ...monthMap.get(m)! }))

  const perType = Object.fromEntries(
    ACTION_KEYS.map((k) => {
      const vals = monthly.map((m) => m[k])
      return [k, {
        average: vals.length ? Math.round((sum(vals) / vals.length) * 10) / 10 : 0,
        max: vals.length ? Math.max(...vals) : 0,
        min: vals.length ? Math.min(...vals) : 0,
      }]
    }),
  ) as Record<ActionKey, { average: number; max: number; min: number }>

  const growth = monthly.map((m, i) => {
    const prev = i > 0 ? monthly[i - 1] : null
    return {
      month: m.month,
      values: Object.fromEntries(ACTION_KEYS.map((k) => {
        const v = prev ? monthlyVariation(m[k], prev[k]) : null
        return [k, { value: m[k], variation: v }]
      })) as Record<ActionKey, { value: number; variation: number | null }>,
    }
  })

  return {
    total,
    totals,
    shares,
    monthly,
    perType,
    growth,
    insufficientGrowth: months.length < 2,
    weekdays: WEEKDAYS.map((name, i) => ({ name, total: weekday[i] })),
    rankedWeekdays: WEEKDAYS.map((name, i) => ({ name, total: weekday[i] })).sort((a, b) => b.total - a.total),
  }
}
