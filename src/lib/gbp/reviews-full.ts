// Análise completa de avaliações (especificação 21): os 12 cards e os dados dos 9 gráficos. Funções puras.
import { ENGLISH_STOPWORDS, foldAccents } from './text'
import { STOPWORDS_PT } from './reviews-analysis'

export interface FullReview {
  rating: number | null
  text: string | null
  date: string | null
  reply: boolean
  localGuide: boolean | null
  images: string[] | null // null = fonte não informa; [] = informa e não tem
  likes: number | null // null = fonte não informa
  reviewer: string | null
}

const DAY = 86_400_000
const round1 = (n: number) => Math.round(n * 10) / 10
const pct = (n: number, total: number): number | null => (total ? round1((n / total) * 100) : null)

function monthKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

export interface CardIndicators {
  profileTotal: number | null
  sample: number
  unanswered: number
  unansweredPct: number | null
  withoutComment: number
  withoutCommentPct: number | null
  average: number | null
  avgCommentChars: number | null
  responseRate: number | null
  commentRate: number | null
  localGuidePct: number | null
  withImagesPct: number | null
  imagesTotal: number
  likesPositive: number | null
  likesNegative: number | null
}

export function cardIndicators(reviews: FullReview[], profileTotal: number | null): CardIndicators {
  const sample = reviews.length
  const rated = reviews.filter((r) => r.rating != null)
  const average = rated.length ? round1(rated.reduce((a, r) => a + (r.rating ?? 0), 0) / rated.length) : null
  const commented = reviews.filter((r) => (r.text ?? '').trim().length > 0)
  const unanswered = reviews.filter((r) => !r.reply).length
  const withoutComment = sample - commented.length
  const avgCommentChars = commented.length ? Math.round(commented.reduce((a, r) => a + r.text!.trim().length, 0) / commented.length) : null

  const guideKnown = reviews.filter((r) => r.localGuide != null)
  const localGuidePct = guideKnown.length ? pct(guideKnown.filter((r) => r.localGuide).length, guideKnown.length) : null

  const imagesKnown = reviews.filter((r) => r.images != null)
  const withImagesPct = imagesKnown.length ? pct(imagesKnown.filter((r) => (r.images?.length ?? 0) > 0).length, imagesKnown.length) : null
  const imagesTotal = reviews.reduce((a, r) => a + (r.images?.length ?? 0), 0)

  const likesKnown = reviews.filter((r) => r.likes != null)
  const likesPositive = likesKnown.length ? likesKnown.filter((r) => (r.rating ?? 0) >= 4).reduce((a, r) => a + (r.likes ?? 0), 0) : null
  const likesNegative = likesKnown.length ? likesKnown.filter((r) => (r.rating ?? 0) <= 3).reduce((a, r) => a + (r.likes ?? 0), 0) : null

  return {
    profileTotal,
    sample,
    unanswered,
    unansweredPct: pct(unanswered, sample),
    withoutComment,
    withoutCommentPct: pct(withoutComment, sample),
    average,
    avgCommentChars,
    responseRate: pct(sample - unanswered, sample),
    commentRate: pct(commented.length, sample),
    localGuidePct,
    withImagesPct,
    imagesTotal,
    likesPositive,
    likesNegative,
  }
}

export function ratingDistribution(reviews: FullReview[]): Record<1 | 2 | 3 | 4 | 5, number> {
  const dist: Record<1 | 2 | 3 | 4 | 5, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }
  for (const r of reviews) {
    if (r.rating == null) continue
    const k = Math.min(5, Math.max(1, Math.round(r.rating))) as 1 | 2 | 3 | 4 | 5
    dist[k] += 1
  }
  return dist
}

export interface MonthPoint {
  month: string
  label: string
  total: number
  average: number | null
}

// Evolução acumulada e média nos últimos 12 meses. Avaliações mais antigas entram como ponto de partida
// da contagem acumulada (nunca reinicia em zero), e o acumulado nunca passa do total do perfil.
export function evolution12Months(reviews: FullReview[], now: Date, profileTotal: number | null): MonthPoint[] {
  const dated = reviews
    .map((r) => ({ ...r, d: r.date ? new Date(r.date) : null }))
    .filter((r): r is FullReview & { d: Date } => !!r.d && !Number.isNaN(r.d.getTime()))
    .sort((a, b) => a.d.getTime() - b.d.getTime())

  const months: { key: string; end: Date }[] = []
  for (let i = 11; i >= 0; i--) {
    const end = new Date(now.getFullYear(), now.getMonth() - i + 1, 0, 23, 59, 59)
    months.push({ key: monthKey(end), end })
  }

  const cap = (n: number) => (profileTotal != null ? Math.min(n, profileTotal) : n)
  return months.map(({ key, end }) => {
    const upToEnd = dated.filter((r) => r.d.getTime() <= end.getTime())
    const rated = upToEnd.filter((r) => r.rating != null)
    const monthOnly = dated.filter((r) => monthKey(r.d) === key)
    const monthRated = monthOnly.filter((r) => r.rating != null)
    return {
      month: key,
      label: end.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' }),
      total: cap(upToEnd.length),
      average: monthRated.length ? round1(monthRated.reduce((a, r) => a + (r.rating ?? 0), 0) / monthRated.length) : rated.length ? round1(rated.reduce((a, r) => a + (r.rating ?? 0), 0) / rated.length) : null,
    }
  })
}

export interface PeriodBucket {
  key: string
  label: string
  count: number
  average: number | null
}

// Média por período, agrupando por ano quando a avaliação tem mais de 1 ano, por mês entre 60 dias e 1 ano,
// e por semana nos últimos 60 dias. Rótulos relativos ("N anos atrás" … "N dias atrás").
export function reviewsByPeriod(reviews: FullReview[], now: Date): PeriodBucket[] {
  const buckets = new Map<string, { sum: number; rated: number; count: number; order: number; label: string }>()
  let order = 0
  const dated = reviews
    .map((r) => ({ ...r, d: r.date ? new Date(r.date) : null }))
    .filter((r): r is FullReview & { d: Date } => !!r.d && !Number.isNaN(r.d.getTime()))
    .sort((a, b) => a.d.getTime() - b.d.getTime())

  for (const r of dated) {
    const ageDays = Math.floor((now.getTime() - r.d.getTime()) / DAY)
    let key: string
    let label: string
    if (ageDays > 365) {
      const years = Math.floor(ageDays / 365)
      key = `y${r.d.getFullYear()}`
      label = years <= 1 ? 'há 1 ano' : `há ${years} anos`
    } else if (ageDays > 60) {
      key = monthKey(r.d)
      const months = Math.max(1, Math.round(ageDays / 30))
      label = months <= 1 ? 'há 1 mês' : `há ${months} meses`
    } else if (ageDays > 13) {
      const weeks = Math.max(1, Math.round(ageDays / 7))
      const weekStart = new Date(r.d)
      weekStart.setDate(weekStart.getDate() - weekStart.getDay())
      key = `w${weekStart.toISOString().slice(0, 10)}`
      label = weeks <= 1 ? 'há 1 semana' : `há ${weeks} semanas`
    } else {
      key = `d${ageDays}`
      label = ageDays <= 1 ? 'hoje' : `há ${ageDays} dias`
    }
    const b = buckets.get(key) ?? { sum: 0, rated: 0, count: 0, order: order++, label }
    b.count++
    if (r.rating != null) { b.sum += r.rating; b.rated++ }
    b.label = label
    buckets.set(key, b)
  }

  return [...buckets.entries()]
    .sort(([, a], [, b]) => a.order - b.order)
    .map(([key, b]) => ({ key, label: b.label, count: b.count, average: b.rated ? round1(b.sum / b.rated) : null }))
}

export function likesByStar(reviews: FullReview[]): Record<1 | 2 | 3 | 4 | 5, number> {
  const out: Record<1 | 2 | 3 | 4 | 5, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }
  for (const r of reviews) {
    if (r.rating == null || r.likes == null) continue
    const k = Math.min(5, Math.max(1, Math.round(r.rating))) as 1 | 2 | 3 | 4 | 5
    out[k] += r.likes
  }
  return out
}

export interface DonutSplit {
  yes: number
  no: number
}

export function respondedSplit(reviews: FullReview[]): DonutSplit {
  return { yes: reviews.filter((r) => r.reply).length, no: reviews.filter((r) => !r.reply).length }
}

export function commentedSplit(reviews: FullReview[]): DonutSplit {
  return { yes: reviews.filter((r) => (r.text ?? '').trim().length > 0).length, no: reviews.filter((r) => !(r.text ?? '').trim().length).length }
}

export function imagesSplit(reviews: FullReview[]): DonutSplit | null {
  const known = reviews.filter((r) => r.images != null)
  if (!known.length) return null
  return { yes: known.filter((r) => (r.images?.length ?? 0) > 0).length, no: known.filter((r) => !(r.images?.length ?? 0)).length }
}

export function localGuideSplit(reviews: FullReview[]): DonutSplit | null {
  const known = reviews.filter((r) => r.localGuide != null)
  if (!known.length) return null
  return { yes: known.filter((r) => r.localGuide).length, no: known.filter((r) => !r.localGuide).length }
}

// Singular/plural simples: tira um "s" final quando a palavra sem ele também existe no conjunto.
function mergePlurals(counts: Map<string, number>): Map<string, number> {
  const out = new Map(counts)
  for (const [word, count] of counts) {
    if (word.endsWith('s') && word.length > 3) {
      const singular = word.slice(0, -1)
      if (out.has(singular)) {
        out.set(singular, (out.get(singular) ?? 0) + count)
        out.delete(word)
      }
    }
  }
  return out
}

export interface WordChip {
  word: string
  count: number
}

// Palavras mais repetidas: minúsculas e sem acento para comparar, remove palavras vazias, termos de
// tradução automática, números, nome do negócio e da cidade, e junta singular/plural simples.
export function topWordsForGroup(texts: string[], businessName: string | null, city: string | null, limit = 50): WordChip[] {
  const nameWords = new Set(foldAccents(businessName ?? '').split(/[^\p{L}]+/u).filter((w) => w.length >= 3))
  const cityWords = new Set(foldAccents(city ?? '').split(/[^\p{L}]+/u).filter((w) => w.length >= 3))
  const excluded = new Set([...STOPWORDS_PT, ...ENGLISH_STOPWORDS.map((w) => w.toLowerCase()), ...nameWords, ...cityWords])
  const counts = new Map<string, number>()
  for (const t of texts) {
    for (const raw of foldAccents(t).split(/[^\p{L}]+/u)) {
      if (raw.length < 3 || /^\d+$/.test(raw) || excluded.has(raw)) continue
      counts.set(raw, (counts.get(raw) ?? 0) + 1)
    }
  }
  const merged = mergePlurals(counts)
  return [...merged.entries()]
    .map(([word, count]) => ({ word, count }))
    .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word))
    .slice(0, limit)
}

export interface WordsResult {
  positive: WordChip[]
  negative: WordChip[]
}

export function extractWords(reviews: FullReview[], businessName: string | null, city: string | null): WordsResult {
  const positive = reviews.filter((r) => (r.rating ?? 0) >= 4 && (r.text ?? '').trim()).map((r) => r.text ?? '')
  const negative = reviews.filter((r) => (r.rating ?? 0) <= 3 && r.rating != null && (r.text ?? '').trim()).map((r) => r.text ?? '')
  return { positive: topWordsForGroup(positive, businessName, city), negative: topWordsForGroup(negative, businessName, city) }
}

// Avaliações que contêm a palavra (acento e maiúscula ignorados), para o modal de busca.
export function reviewsWithWord(reviews: FullReview[], word: string): FullReview[] {
  const folded = foldAccents(word)
  return reviews.filter((r) => r.text && foldAccents(r.text).split(/[^\p{L}]+/u).some((w) => w === folded || w.replace(/s$/, '') === folded))
}

// Principais avaliações: com texto, ordenadas por curtidas, depois tamanho do texto, depois mais recentes.
export function topReviews(reviews: FullReview[], group: 'positive' | 'negative', limit = 10): FullReview[] {
  const filtered = reviews.filter((r) => (r.text ?? '').trim() && (group === 'positive' ? (r.rating ?? 0) >= 4 : r.rating != null && r.rating <= 3))
  return [...filtered]
    .sort((a, b) => {
      const likes = (b.likes ?? 0) - (a.likes ?? 0)
      if (likes !== 0) return likes
      const len = (b.text?.length ?? 0) - (a.text?.length ?? 0)
      if (len !== 0) return len
      const ta = a.date ? new Date(a.date).getTime() : 0
      const tb = b.date ? new Date(b.date).getTime() : 0
      return tb - ta
    })
    .slice(0, limit)
}
