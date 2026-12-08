// Indicadores do módulo Postagens do Relatório Avançado. Funções puras.
import * as f from './formulas'

export interface PostRow {
  create_time: string | null
  topic_type: string | null
  summary: string | null
  media_url: string | null
  cta_type: string | null
}

const DAY = 86_400_000
const TYPE_LABEL: Record<string, string> = { STANDARD: 'Novidade', OFFER: 'Oferta', EVENT: 'Evento' }

export function postsOverview(rows: PostRow[], now: Date) {
  const dated = rows.filter((r) => r.create_time).map((r) => ({ ...r, t: new Date(r.create_time!) })).filter((r) => !Number.isNaN(r.t.getTime()))
  dated.sort((a, b) => a.t.getTime() - b.t.getTime())
  const total = rows.length
  const last = dated[dated.length - 1]?.t ?? null
  const daysSince = last ? Math.floor((now.getTime() - last.getTime()) / DAY) : null
  const dates = dated.map((r) => r.t)
  const intervals = f.postIntervals(dates)
  const avgInterval = f.averageInterval(intervals)
  const pctText = total ? (rows.filter((r) => (r.summary ?? '').trim()).length / total) * 100 : 0
  const pctMedia = total ? (rows.filter((r) => !!r.media_url).length / total) * 100 : 0
  const pctCta = total ? (rows.filter((r) => !!r.cta_type && r.cta_type !== 'NONE').length / total) * 100 : 0
  const chars = rows.map((r) => (r.summary ?? '').trim().length).filter((n) => n > 0)
  const avgChars = chars.length ? Math.round(chars.reduce((a, b) => a + b, 0) / chars.length) : 0
  const buckets = { curto: 0, medio: 0, longo: 0 }
  for (const r of rows) {
    const c = (r.summary ?? '').trim().length
    if (c > 0) buckets[f.contentLengthBucket(c)]++
  }
  const windows = { d30: 0, d90: 0, m6: 0, m12: 0, older: 0 }
  for (const r of dated) {
    const d = (now.getTime() - r.t.getTime()) / DAY
    if (d <= 30) windows.d30++
    else if (d <= 90) windows.d90++
    else if (d <= 180) windows.m6++
    else if (d <= 365) windows.m12++
    else windows.older++
  }
  const perMonth = new Map<string, number>()
  for (const r of dated) {
    const k = `${r.t.getFullYear()}-${String(r.t.getMonth() + 1).padStart(2, '0')}`
    perMonth.set(k, (perMonth.get(k) ?? 0) + 1)
  }
  const types: Record<string, number> = {}
  const ctas: Record<string, number> = {}
  for (const r of rows) {
    const t = TYPE_LABEL[r.topic_type ?? 'STANDARD'] ?? r.topic_type ?? 'Outro'
    types[t] = (types[t] ?? 0) + 1
    if (r.cta_type && r.cta_type !== 'NONE') ctas[r.cta_type] = (ctas[r.cta_type] ?? 0) + 1
  }
  const cons = f.consistency(intervals)
  // Sequências regulares: intervalos de até 7 dias seguidos.
  let run = 1, bestRun = dated.length ? 1 : 0, runStart = 0, bestStart = 0
  for (let i = 1; i < dated.length; i++) {
    const gap = (dated[i].t.getTime() - dated[i - 1].t.getTime()) / DAY
    if (gap <= 7) run++
    else { run = 1; runStart = i }
    if (run > bestRun) { bestRun = run; bestStart = runStart }
  }
  const bestSequence = dated.length ? { posts: bestRun, from: dated[bestStart].t, to: dated[Math.min(dated.length - 1, bestStart + bestRun - 1)].t } : null

  return {
    total,
    status: f.postingStatus(daysSince),
    lastDate: last,
    daysSince,
    avgInterval: avgInterval == null ? null : Math.round(avgInterval * 10) / 10,
    pctText: Math.round(pctText * 10) / 10,
    pctMedia: Math.round(pctMedia * 10) / 10,
    pctCta: Math.round(pctCta * 10) / 10,
    avgChars,
    quality: f.contentQuality(pctText, pctMedia, pctCta),
    buckets,
    windows,
    perMonth: [...perMonth.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([month, count]) => ({ month, count })),
    types,
    ctas,
    consistency: cons,
    gaps: cons?.gaps ?? [],
    bestSequence,
    recent: [...dated].reverse().slice(0, 12),
  }
}
