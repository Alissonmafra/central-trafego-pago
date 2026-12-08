// Indicadores do módulo Métricas do Relatório Avançado. Funções puras.
import * as f from './formulas'

export interface DailyRow {
  date: string
  impressions_desktop_maps: number
  impressions_desktop_search: number
  impressions_mobile_maps: number
  impressions_mobile_search: number
  conversations: number
  direction_requests: number
  call_clicks: number
  website_clicks: number
  bookings: number
  food_orders: number
}

export const ACTION_LABELS = {
  call_clicks: 'Ligações',
  direction_requests: 'Rotas',
  website_clicks: 'Cliques no site',
  conversations: 'Mensagens',
  bookings: 'Reservas',
  food_orders: 'Pedidos',
} as const
const ACTION_KEYS = Object.keys(ACTION_LABELS) as (keyof typeof ACTION_LABELS)[]
const WEEKDAYS = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB']

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0)
const monthOf = (date: string) => date.slice(0, 7)
const dayOf = (date: string) => {
  const [y, m, d] = date.slice(0, 10).split('-').map(Number)
  return new Date(y, m - 1, d).getDay()
}

export function interactionsOf(r: DailyRow): number {
  return r.call_clicks + r.direction_requests + r.website_clicks + r.conversations + r.bookings + r.food_orders
}
export function viewsOf(r: DailyRow): number {
  return r.impressions_desktop_maps + r.impressions_desktop_search + r.impressions_mobile_maps + r.impressions_mobile_search
}

export function metricsOverview(rows: DailyRow[]) {
  const views = sum(rows.map(viewsOf))
  const interactions = sum(rows.map(interactionsOf))
  const mobile = sum(rows.map((r) => r.impressions_mobile_maps + r.impressions_mobile_search))
  const desktop = sum(rows.map((r) => r.impressions_desktop_maps + r.impressions_desktop_search))
  const maps = sum(rows.map((r) => r.impressions_desktop_maps + r.impressions_mobile_maps))
  const search = sum(rows.map((r) => r.impressions_desktop_search + r.impressions_mobile_search))
  const actionTotals = Object.fromEntries(ACTION_KEYS.map((k) => [k, sum(rows.map((r) => r[k]))])) as Record<keyof typeof ACTION_LABELS, number>
  const topAction = ACTION_KEYS.reduce((best, k) => (actionTotals[k] > actionTotals[best] ? k : best), ACTION_KEYS[0])
  const relevant = ACTION_KEYS.filter((k) => interactions > 0 && actionTotals[k] / interactions >= 0.05).length
  const byMonth = new Map<string, { views: number; interactions: number }>()
  const byWeekday = new Array(7).fill(0)
  for (const r of rows) {
    const m = monthOf(r.date)
    const cur = byMonth.get(m) ?? { views: 0, interactions: 0 }
    cur.views += viewsOf(r)
    cur.interactions += interactionsOf(r)
    byMonth.set(m, cur)
    byWeekday[dayOf(r.date)] += viewsOf(r)
  }
  const months = [...byMonth.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([month, v]) => ({ month, ...v }))
  const monthlyInteractions = months.map((m) => m.interactions)
  const change = months.length >= 6
    ? (() => {
        const last = sum(monthlyInteractions.slice(-3))
        const prev = sum(monthlyInteractions.slice(-6, -3))
        return prev === 0 ? null : ((last - prev) / prev) * 100
      })()
    : null
  const rate = f.interestRate(interactions, views)
  const engagement = f.engagementScore({ rate, actionTypesWithVolume: relevant, monthlyInteractions, last3VsPrev3Change: change })
  const weekdays = WEEKDAYS.map((name, i) => ({ name, views: byWeekday[i] })).sort((a, b) => b.views - a.views)
  return {
    views,
    interactions,
    rate,
    mobilePct: views ? Math.round((mobile / views) * 1000) / 10 : null,
    desktopPct: views ? Math.round((desktop / views) * 1000) / 10 : null,
    mobile,
    desktop,
    topDay: weekdays[0]?.views ? weekdays[0].name : null,
    topAction: actionTotals[topAction] > 0 ? ACTION_LABELS[topAction] : null,
    topActionTotal: actionTotals[topAction],
    actionTotals,
    mainSource: maps === 0 && search === 0 ? null : maps >= search ? 'Google Maps' : 'Google Pesquisa',
    engagement,
    funnel: f.funnel(views, interactions),
    weekdays,
    months,
    movingAverage: months.map((_, i) => {
      const slice = months.slice(Math.max(0, i - 2), i + 1)
      return Math.round(sum(slice.map((m) => m.views)) / slice.length)
    }),
  }
}
