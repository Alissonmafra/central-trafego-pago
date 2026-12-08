// Análise de postagens de perfil externo (especificação 20), a partir do DataForSEO. Funções puras.
import { averageInterval, consistency, contentLengthBucket, postIntervals, postingStatus } from '@/lib/relatorio/formulas'

export interface ExternalPost {
  date: string | null
  text: string | null
  images: string[]
  author: string | null
  cta: { title: string; url: string | null } | null
  type: string | null
}

const DAY = 86_400_000

export function externalPostsOverview(posts: ExternalPost[], now: Date) {
  const dated = posts
    .map((p) => ({ ...p, t: p.date ? new Date(p.date) : null }))
    .filter((p): p is ExternalPost & { t: Date } => !!p.t && !Number.isNaN(p.t.getTime()))
  dated.sort((a, b) => a.t.getTime() - b.t.getTime())

  const total = posts.length
  const last = dated[dated.length - 1]?.t ?? null
  const daysSince = last ? Math.floor((now.getTime() - last.getTime()) / DAY) : null
  const intervals = postIntervals(dated.map((p) => p.t))
  const avgInterval = averageInterval(intervals)

  const pctText = total ? (posts.filter((p) => (p.text ?? '').trim()).length / total) * 100 : 0
  const withMedia = posts.filter((p) => p.images.length > 0).length
  const pctMedia = total ? (withMedia / total) * 100 : 0
  const hasCtaData = posts.some((p) => p.cta)
  const pctCta = hasCtaData && total ? (posts.filter((p) => p.cta).length / total) * 100 : 0
  const hasTypeData = posts.some((p) => p.type)

  const words = posts.map((p) => (p.text ?? '').trim()).filter((t) => t.length > 0)
  const avgWords = words.length ? Math.round(words.reduce((a, t) => a + t.split(/\s+/).length, 0) / words.length) : null
  const chars = words.map((t) => t.length)
  const avgChars = chars.length ? Math.round(chars.reduce((a, b) => a + b, 0) / chars.length) : null
  const buckets = { curto: 0, medio: 0, longo: 0 }
  for (const c of chars) buckets[contentLengthBucket(c)]++

  // 40% texto + 30% mídia + 30% botão; se o botão nunca vem (DataForSEO não informa), tira o peso dele e reparte entre texto e mídia.
  const quality = hasCtaData
    ? Math.round(40 * (pctText / 100) + 30 * (pctMedia / 100) + 30 * (pctCta / 100))
    : Math.round((40 * (pctText / 100) + 30 * (pctMedia / 100)) / 0.7)

  const perMonth = new Map<string, number>()
  for (const p of dated) {
    const k = `${p.t.getFullYear()}-${String(p.t.getMonth() + 1).padStart(2, '0')}`
    perMonth.set(k, (perMonth.get(k) ?? 0) + 1)
  }

  const ctas: Record<string, number> = {}
  if (hasCtaData) {
    for (const p of posts) {
      const label = p.cta?.title ?? 'Sem botão'
      ctas[label] = (ctas[label] ?? 0) + 1
    }
  }

  return {
    total,
    status: postingStatus(daysSince),
    lastDate: last,
    daysSince,
    avgInterval: avgInterval == null ? null : Math.round(avgInterval * 10) / 10,
    withMedia,
    pctMedia: Math.round(pctMedia * 10) / 10,
    avgWords,
    avgChars,
    buckets,
    quality,
    hasCtaData,
    hasTypeData,
    ctas,
    consistency: consistency(intervals),
    perMonth: [...perMonth.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([month, count]) => ({ month, count })),
  }
}
