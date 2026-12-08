// Análise das postagens do perfil. Funções puras, sem rede.
export interface PostInput {
  create_time: string | null
  topic_type: string | null
  summary: string | null
  media_url: string | null
  cta_type: string | null
}

export interface PostsAnalysis {
  count: number
  withMedia: number
  withMediaPct: number | null
  avgWords: number | null
  avgChars: number | null
  perWeek: number | null
  lastAt: string | null
  daysSinceLast: number | null
  byMonth: { month: string; count: number }[]
  byType: Record<string, number>
  withCta: number
}

const DAY = 86_400_000

export function analyzePosts(posts: PostInput[], now: Date): PostsAnalysis {
  const dated = posts.filter((p) => p.create_time).map((p) => ({ ...p, t: new Date(p.create_time!).getTime() }))
  const count = posts.length
  const withMedia = posts.filter((p) => !!p.media_url).length
  const texts = posts.map((p) => (p.summary ?? '').trim()).filter((s) => s.length > 0)
  const words = texts.map((s) => s.split(/\s+/).length)
  const chars = texts.map((s) => s.length)
  const avg = (xs: number[]) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : null)

  const sorted = [...dated].sort((a, b) => a.t - b.t)
  const first = sorted[0]?.t
  const weeks = first ? Math.max(1, (now.getTime() - first) / (7 * DAY)) : 0
  const last = sorted[sorted.length - 1]?.t ?? null

  const months = new Map<string, number>()
  for (const p of sorted) {
    const d = new Date(p.t)
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
    months.set(key, (months.get(key) ?? 0) + 1)
  }

  const byType: Record<string, number> = {}
  for (const p of posts) {
    const k = p.topic_type ?? 'STANDARD'
    byType[k] = (byType[k] ?? 0) + 1
  }

  return {
    count,
    withMedia,
    withMediaPct: count ? Math.round((withMedia / count) * 1000) / 10 : null,
    avgWords: avg(words),
    avgChars: avg(chars),
    perWeek: weeks ? Math.round((count / weeks) * 10) / 10 : null,
    lastAt: last ? new Date(last).toISOString() : null,
    daysSinceLast: last ? Math.floor((now.getTime() - last) / DAY) : null,
    byMonth: [...months.entries()].map(([month, c]) => ({ month, count: c })),
    byType,
    withCta: posts.filter((p) => !!p.cta_type && p.cta_type !== 'NONE').length,
  }
}
