// Indicadores da análise de avaliações. Funções puras, sem rede.
import { topWords } from './reviews-analysis'

export interface NormReview {
  rating: number | null
  text: string | null
  date: string | null
  reply: boolean
  localGuide: boolean | null
  photos: number | null
}

export interface ReviewMetrics {
  sample: number
  average: number | null
  distribution: Record<1 | 2 | 3 | 4 | 5, number>
  withoutReply: number
  withoutComment: number
  withImages: number | null
  localGuides: number | null
  byMonth: { month: string; count: number }[]
  words: { word: string; count: number }[]
}

export function reviewMetrics(list: NormReview[]): ReviewMetrics {
  const rated = list.filter((r) => r.rating != null)
  const average = rated.length ? Math.round((rated.reduce((a, r) => a + (r.rating ?? 0), 0) / rated.length) * 100) / 100 : null
  const distribution: Record<1 | 2 | 3 | 4 | 5, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }
  for (const r of rated) {
    const k = Math.min(5, Math.max(1, Math.round(r.rating ?? 0))) as 1 | 2 | 3 | 4 | 5
    distribution[k] += 1
  }
  const known = (f: (r: NormReview) => boolean | null) => {
    const vals = list.map(f).filter((v): v is boolean => v !== null)
    return vals.length === 0 ? null : vals.filter(Boolean).length
  }
  const months = new Map<string, number>()
  for (const r of list) {
    if (!r.date) continue
    const d = new Date(r.date)
    if (Number.isNaN(d.getTime())) continue
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    months.set(key, (months.get(key) ?? 0) + 1)
  }
  return {
    sample: list.length,
    average,
    distribution,
    withoutReply: list.filter((r) => !r.reply).length,
    withoutComment: list.filter((r) => !r.text || !r.text.trim()).length,
    withImages: known((r) => (r.photos == null ? null : r.photos > 0)),
    localGuides: known((r) => r.localGuide),
    byMonth: [...months.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([month, count]) => ({ month, count })),
    words: topWords(list.filter((r) => (r.rating ?? 0) >= 4).map((r) => r.text ?? ''), [], 30),
  }
}
