// Relatório comparativo e de grupo (especificação 17, seção 4). Funções puras.
export interface DateWindow {
  start: string
  end: string
}

const iso = (d: Date) => d.toISOString().slice(0, 10)

export function windowsFor(now: Date, days: number): { current: DateWindow; previous: DateWindow } {
  const end = new Date(now)
  const start = new Date(now)
  start.setDate(start.getDate() - days)
  const prevEnd = new Date(start)
  const prevStart = new Date(start)
  prevStart.setDate(prevStart.getDate() - days)
  return {
    current: { start: iso(start), end: iso(end) },
    previous: { start: iso(prevStart), end: iso(prevEnd) },
  }
}

export interface Change {
  a: number | null
  b: number | null
  delta: number | null
  pct: number | null
  direction: 'up' | 'down' | 'flat' | null
}

// a = período A (ex.: atual), b = período B (ex.: anterior). Variação = A − B.
export function compareValues(a: number | null, b: number | null): Change {
  if (a == null || b == null) return { a, b, delta: null, pct: null, direction: null }
  const delta = a - b
  const pct = b === 0 ? null : (delta / Math.abs(b)) * 100
  const direction = delta > 0 ? 'up' : delta < 0 ? 'down' : 'flat'
  return { a, b, delta: round(delta), pct: pct == null ? null : round(pct), direction }
}

export function variance(values: number[]): number | null {
  if (values.length === 0) return null
  const mean = values.reduce((s, v) => s + v, 0) / values.length
  return values.reduce((s, v) => s + (v - mean) ** 2, 0) / values.length
}

export function stabilityLabel(varianceValue: number | null): 'estavel' | 'intermediaria' | 'instavel' | null {
  if (varianceValue == null) return null
  if (varianceValue < 5) return 'estavel'
  if (varianceValue > 15) return 'instavel'
  return 'intermediaria'
}

export function itemClass(score: number | null): 'bom' | 'razoavel' | 'fraco' | null {
  if (score == null) return null
  if (score >= 80) return 'bom'
  if (score >= 50) return 'razoavel'
  return 'fraco'
}

export interface GroupLocationTotals {
  reviews: number
  ratingSum: number
  ratedReviews: number
  responded: number
  impressions: number
  actions: number
}

export function consolidateGroup(list: GroupLocationTotals[]) {
  const total = list.reduce(
    (acc, t) => ({
      reviews: acc.reviews + t.reviews,
      ratingSum: acc.ratingSum + t.ratingSum,
      ratedReviews: acc.ratedReviews + t.ratedReviews,
      responded: acc.responded + t.responded,
      impressions: acc.impressions + t.impressions,
      actions: acc.actions + t.actions,
    }),
    { reviews: 0, ratingSum: 0, ratedReviews: 0, responded: 0, impressions: 0, actions: 0 },
  )
  return {
    locations: list.length,
    reviews: total.reviews,
    averageRating: total.ratedReviews ? round(total.ratingSum / total.ratedReviews) : null,
    responseRate: total.reviews ? round((total.responded / total.reviews) * 100) : null,
    impressions: total.impressions,
    actions: total.actions,
  }
}

function round(v: number) {
  return Math.round(v * 100) / 100
}

export interface ReviewLike {
  star_rating: number | null
  review_create_time: string | null
  comment?: string | null
  comment_pt?: string | null
  reply_comment?: string | null
}

export interface ReviewTotals {
  reviews: number
  ratingSum: number
  ratedReviews: number
  responded: number
  commented: number
}

function inWindow(dateValue: string | null, w: DateWindow) {
  if (!dateValue) return false
  const day = dateValue.slice(0, 10)
  return day >= w.start && day <= w.end
}

export function reviewTotals(rows: ReviewLike[], w: DateWindow): ReviewTotals {
  const inside = rows.filter((r) => inWindow(r.review_create_time, w))
  return {
    reviews: inside.length,
    ratingSum: inside.reduce((s, r) => s + (r.star_rating ?? 0), 0),
    ratedReviews: inside.filter((r) => r.star_rating != null).length,
    responded: inside.filter((r) => !!r.reply_comment).length,
    commented: inside.filter((r) => !!(r.comment_pt || r.comment)).length,
  }
}

export interface MetricLike {
  date: string
  impressions_desktop_maps: number | null
  impressions_desktop_search: number | null
  impressions_mobile_maps: number | null
  impressions_mobile_search: number | null
  direction_requests: number | null
  call_clicks: number | null
  website_clicks: number | null
}

export function metricTotals(rows: MetricLike[], w: DateWindow) {
  return rows
    .filter((r) => inWindow(r.date, w))
    .reduce(
      (acc, r) => ({
        impressions:
          acc.impressions +
          (r.impressions_desktop_maps ?? 0) + (r.impressions_desktop_search ?? 0) +
          (r.impressions_mobile_maps ?? 0) + (r.impressions_mobile_search ?? 0),
        actions: acc.actions + (r.direction_requests ?? 0) + (r.call_clicks ?? 0) + (r.website_clicks ?? 0),
      }),
      { impressions: 0, actions: 0 },
    )
}
