// Indicadores do módulo Mídia do Relatório Avançado. Funções puras.
import { mediaAlert } from './formulas'

export interface MediaRow {
  media_format: string | null // PHOTO | VIDEO
  create_time: string | null
  is_customer: boolean | null
  category: string | null
  thumbnail_url: string | null
  source_url: string | null
}

const DAY = 86_400_000
const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
const isVideo = (r: MediaRow) => r.media_format === 'VIDEO'

function localDay(value: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value)
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? null : d
}

/** Postagem do GMN: a foto/vídeo dela é publicada pelo proprietário, mas o Google não lista na API de mídias. */
export interface MediaPostRow {
  create_time: string | null
  media_url: string | null
}

export function mediaOverview(rows: MediaRow[], now: Date, posts: MediaPostRow[] = []) {
  const owner = rows.filter((r) => !r.is_customer)
  const customers = rows.filter((r) => !!r.is_customer)
  const ownerPhotos = owner.filter((r) => !isVideo(r)).length
  const ownerVideos = owner.length - ownerPhotos
  const customerPhotos = customers.filter((r) => !isVideo(r)).length
  const customerVideos = customers.length - customerPhotos
  const total = rows.length
  const pct = (n: number, t: number) => (t === 0 ? null : Math.round((n / t) * 1000) / 10)

  const dated = rows
    .map((r) => ({ ...r, day: r.create_time ? localDay(r.create_time) : null }))
    .map((r) => ({ ...r, usable: !!r.day && r.day.getFullYear() >= 2010 }))
  const sortedDesc = [...dated].filter((r) => r.usable).sort((a, b) => b.day!.getTime() - a.day!.getTime())
  const recent = sortedDesc.slice(0, 12)
  const oldest = [...sortedDesc].reverse().slice(0, 12)

  const weekdays = WEEKDAYS.map((name, i) => ({ name, count: dated.filter((r) => r.usable && r.day!.getDay() === i).length }))

  const monthMap = new Map<string, { ownerPhoto: number; ownerVideo: number; customerPhoto: number; customerVideo: number }>()
  for (const r of dated) {
    if (!r.usable) continue
    const k = `${r.day!.getFullYear()}-${String(r.day!.getMonth() + 1).padStart(2, '0')}`
    const cur = monthMap.get(k) ?? { ownerPhoto: 0, ownerVideo: 0, customerPhoto: 0, customerVideo: 0 }
    if (r.is_customer) { if (isVideo(r)) cur.customerVideo++; else cur.customerPhoto++ }
    else if (isVideo(r)) cur.ownerVideo++
    else cur.ownerPhoto++
    monthMap.set(k, cur)
  }
  const monthly = [...monthMap.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([month, v]) => ({ month, ...v }))
  let runOwner = 0, runCustomer = 0
  const cumulative = monthly.map((m) => {
    runOwner += m.ownerPhoto + m.ownerVideo
    runCustomer += m.customerPhoto + m.customerVideo
    return { month: m.month, owner: runOwner, customers: runCustomer, total: runOwner + runCustomer }
  })

  // Última foto/vídeo do proprietário: vale tanto a mídia do perfil quanto a de uma postagem.
  const dayOf = (v: string | null) => (v ? localDay(v) : null)
  const lastMediaTime = Math.max(-Infinity, ...owner.map((r) => dayOf(r.create_time)?.getTime() ?? -Infinity))
  const lastPostTime = Math.max(-Infinity, ...posts.filter((p) => !!p.media_url).map((p) => dayOf(p.create_time)?.getTime() ?? -Infinity))
  const lastOwnerTime = Math.max(lastMediaTime, lastPostTime)
  const lastOwnerDays = Number.isFinite(lastOwnerTime) ? Math.floor((now.getTime() - lastOwnerTime) / DAY) : null
  const lastOwnerDate = Number.isFinite(lastOwnerTime) ? new Date(lastOwnerTime) : null
  const lastOwnerSource: 'midia' | 'postagem' | null = !Number.isFinite(lastOwnerTime) ? null : lastPostTime > lastMediaTime ? 'postagem' : 'midia'

  return {
    total,
    owner: { photos: ownerPhotos, videos: ownerVideos, total: owner.length, pct: pct(owner.length, total) },
    customers: { photos: customerPhotos, videos: customerVideos, total: customers.length, pct: pct(customers.length, total) },
    recent: recent.map(toItem),
    oldest: oldest.map(toItem),
    weekdays,
    monthly,
    cumulative,
    lastOwnerDays,
    lastOwnerDate,
    lastOwnerSource,
    lastOwnerAlert: lastOwnerDays != null && mediaAlert(lastOwnerDays),
    resolutionAvailable: false,
  }
}

function toItem(r: MediaRow & { day: Date | null }) {
  return { day: r.day, isVideo: isVideo(r), isCustomer: !!r.is_customer, url: r.thumbnail_url ?? r.source_url }
}
