// Análise das avaliações do perfil (sem IA). Funções puras.
import { ENGLISH_STOPWORDS } from './text'
export interface ReviewInput {
  star_rating: number | null
  comment: string | null
  review_create_time: string | null
  reply_comment: string | null
  reviewer_display_name?: string | null
}

export interface ReviewStats {
  total: number
  unanswered: number
  withoutComment: number
  average: number | null
  avgCommentChars: number | null
  responseRate: number | null
  commentRate: number | null
  byStar: Record<number, number>
  byMonth: { month: string; count: number; average: number | null }[]
}

const round1 = (n: number) => Math.round(n * 10) / 10

export function reviewStats(reviews: ReviewInput[]): ReviewStats {
  const total = reviews.length
  const rated = reviews.filter((r) => r.star_rating != null)
  const average = rated.length ? round1(rated.reduce((a, r) => a + (r.star_rating ?? 0), 0) / rated.length) : null
  const comments = reviews.map((r) => (r.comment ?? '').trim()).filter((c) => c.length > 0)
  const byStar: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }
  for (const r of reviews) if (r.star_rating) byStar[r.star_rating] = (byStar[r.star_rating] ?? 0) + 1
  const months = new Map<string, { count: number; sum: number; rated: number }>()
  for (const r of reviews) {
    if (!r.review_create_time) continue
    const d = new Date(r.review_create_time)
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
    const m = months.get(key) ?? { count: 0, sum: 0, rated: 0 }
    m.count++
    if (r.star_rating) { m.sum += r.star_rating; m.rated++ }
    months.set(key, m)
  }
  return {
    total,
    unanswered: reviews.filter((r) => !r.reply_comment).length,
    withoutComment: total - comments.length,
    average,
    avgCommentChars: comments.length ? Math.round(comments.reduce((a, c) => a + c.length, 0) / comments.length) : null,
    responseRate: total ? Math.round(((total - reviews.filter((r) => !r.reply_comment).length) / total) * 1000) / 10 : null,
    commentRate: total ? Math.round((comments.length / total) * 1000) / 10 : null,
    byStar,
    byMonth: [...months.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([month, m]) => ({ month, count: m.count, average: m.rated ? round1(m.sum / m.rated) : null })),
  }
}

export const STOPWORDS_PT = new Set(['a', 'o', 'as', 'os', 'um', 'uma', 'de', 'do', 'da', 'dos', 'das', 'e', 'é', 'em', 'no', 'na', 'nos', 'nas', 'que', 'para', 'por', 'com', 'não', 'mais', 'muito', 'muita', 'foi', 'ser', 'the', 'and', 'se', 'ao', 'aos', 'seu', 'sua', 'meu', 'minha', 'eu', 'ele', 'ela', 'me', 'te', 'lo', 'isso', 'esse', 'essa', 'este', 'esta', 'tudo', 'bem', 'também', 'já', 'tem', 'ter', 'como', 'sem', 'só', 'pelo', 'pela', 'pelos', 'pelas', 'ou', 'há', 'quando', 'até', 'mas', 'nosso', 'nossa', 'the', 'tradução', 'original', 'google', 'ler', 'mais'])

// Palavras mais repetidas, sem palavras vazias, sem termos da tradução automática e sem nomes informados.
export function topWords(texts: string[], extraExcluded: string[] = [], limit = 20): { word: string; count: number }[] {
  const excluded = new Set([...STOPWORDS_PT, ...ENGLISH_STOPWORDS.map((w) => w.toLowerCase()), ...extraExcluded.map((w) => w.toLowerCase())])
  const counts = new Map<string, number>()
  for (const t of texts) {
    for (const raw of t.toLowerCase().split(/[^\p{L}]+/u)) {
      if (raw.length < 3 || excluded.has(raw)) continue
      counts.set(raw, (counts.get(raw) ?? 0) + 1)
    }
  }
  return [...counts.entries()].map(([word, count]) => ({ word, count })).sort((a, b) => b.count - a.count || a.word.localeCompare(b.word)).slice(0, limit)
}
