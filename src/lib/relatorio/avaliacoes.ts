// Indicadores do módulo Avaliações do Relatório Avançado. Funções puras.
import * as f from './formulas'

export interface ReviewRow {
  rating: number | null
  text: string | null
  date: string | null
  reply: boolean
}

const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

export function monthKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

export function filterByPeriod(rows: ReviewRow[], period: 'tudo' | string, now: Date): ReviewRow[] {
  if (period === 'tudo') return rows
  const days = Number(period)
  const limit = now.getTime() - days * 86_400_000
  return rows.filter((r) => r.date && new Date(r.date).getTime() >= limit)
}

export function reviewsOverview(rows: ReviewRow[], now: Date) {
  const total = rows.length
  const rated = rows.filter((r) => r.rating != null)
  const average = rated.length ? Math.round((rated.reduce((a, r) => a + (r.rating ?? 0), 0) / rated.length) * 10) / 10 : null
  const sentiments = { positivas: 0, neutras: 0, negativas: 0 }
  const distribution: Record<1 | 2 | 3 | 4 | 5, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }
  const replyByStar: Record<number, { total: number; replied: number }> = {}
  for (const r of rated) {
    const s = f.sentiment(r.rating!)
    if (s === 'positiva') sentiments.positivas++
    else if (s === 'neutra') sentiments.neutras++
    else sentiments.negativas++
    const k = Math.min(5, Math.max(1, Math.round(r.rating!))) as 1 | 2 | 3 | 4 | 5
    distribution[k]++
    const b = (replyByStar[k] ??= { total: 0, replied: 0 })
    b.total++
    if (r.reply) b.replied++
  }
  const replied = rows.filter((r) => r.reply).length
  const withComment = rows.filter((r) => r.text && r.text.trim()).length
  const dated = rows.filter((r) => r.date).map((r) => new Date(r.date!)).filter((d) => !Number.isNaN(d.getTime()))
  const months = new Map<string, number>()
  const monthlyRatings = new Map<string, number[]>()
  for (const r of rows) {
    if (!r.date) continue
    const d = new Date(r.date)
    if (Number.isNaN(d.getTime())) continue
    const k = monthKey(d)
    months.set(k, (months.get(k) ?? 0) + 1)
    if (r.rating != null) monthlyRatings.set(k, [...(monthlyRatings.get(k) ?? []), r.rating])
  }
  const monthly = [...months.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([month, count]) => ({ month, count }))
  const spanned = monthly.length ? spanMonths(monthly[0].month, monthly[monthly.length - 1].month) : 0
  const goal = f.monthlyGoal(total, spanned)
  const prevMonth = monthKey(new Date(now.getFullYear(), now.getMonth() - 1, 1))
  const lastMonthCount = months.get(prevMonth) ?? 0
  const monthlyAvgs = [...monthlyRatings.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, rs]) => rs.reduce((a, b) => a + b, 0) / rs.length)
  const localDays = rows.filter((r) => r.date).map((r) => localDay(r.date!)).filter((d): d is Date => d !== null)
  const weekdays = WEEKDAYS.map((name, i) => ({ name, count: localDays.filter((d) => d.getDay() === i).length }))
  const lastDate = dated.length ? new Date(Math.max(...dated.map((d) => d.getTime()))) : null

  return {
    total,
    average,
    averageColor: average == null ? null : f.averageColor(average),
    sentiments,
    isr: f.isr(sentiments.positivas, sentiments.negativas, rated.length),
    replyRate: total ? Math.round((replied / total) * 1000) / 10 : null,
    commentRate: total ? Math.round((withComment / total) * 1000) / 10 : null,
    distribution,
    replyByStar: Object.fromEntries(Object.entries(replyByStar).map(([k, v]) => [k, v.total ? Math.round((v.replied / v.total) * 1000) / 10 : 0])),
    monthly,
    cumulative: monthly.reduce<{ month: string; total: number }[]>((acc, m) => [...acc, { month: m.month, total: (acc[acc.length - 1]?.total ?? 0) + m.count }], []),
    goal,
    lastMonth: { month: prevMonth, count: lastMonthCount, status: f.lastMonthStatus(lastMonthCount, goal.goal) },
    bestMonth: f.bestMonth(monthly),
    stalled: lastDate ? f.isStalled(lastDate, now) : false,
    rhythm: f.growthRhythm(monthly.map((m) => m.count)),
    ratingTrend: f.ratingTrend(monthlyAvgs),
    weekdays,
  }
}

// Datas no formato AAAA-MM-DD são lidas como dia local, para não cair no dia anterior.
function localDay(value: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value)
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? null : d
}

function spanMonths(first: string, last: string): number {
  const [fy, fm] = first.split('-').map(Number)
  const [ly, lm] = last.split('-').map(Number)
  return (ly - fy) * 12 + (lm - fm) + 1
}
