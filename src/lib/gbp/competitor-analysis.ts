// Análise de Concorrentes (doc 22). Funções puras: score de completude, raios automáticos, faixas e oportunidade.

export interface CompetitorItem {
  place_id: string
  name: string | null
  rating: number | null
  review_count: number | null
  website: string | null
  verified: boolean | null
  photo_count: number | null
  post_count: number | null
  additional_categories: string[]
  distance_km: number | null
  is_target: boolean
}

// Score de completude (0–100), exatamente como a seção 2.1 do doc.
export function completenessScore(item: CompetitorItem): number {
  const reviews = Math.min((item.review_count ?? 0) / 100, 10) * 2
  const rating = ((item.rating ?? 0) / 5) * 20
  const photos = Math.min(item.photo_count ?? 0, 20)
  const posts = Math.min((item.post_count ?? 0) * 2, 15)
  const site = item.website ? 10 : 0
  const verified = item.verified ? 10 : 0
  const extraCategories = Math.min(item.additional_categories.length * 2, 5)
  const total = reviews + rating + photos + posts + site + verified + extraCategories
  return Math.round(Math.max(0, Math.min(100, total)))
}

export function completenessColor(score: number): string {
  if (score >= 80) return '#00995C'
  if (score >= 60) return '#51CF66'
  if (score >= 40) return '#FCC111'
  if (score >= 20) return '#F97316'
  return '#D33D44'
}

export interface RadiusShortcut {
  km: number
  count: number
  label: string
}

// Atalhos de raio calculados a partir das distâncias reais (doc 22, seção 2.1).
export function radiusShortcuts(distances: number[]): RadiusShortcut[] {
  const finite = distances.filter((d) => Number.isFinite(d) && d >= 0)
  if (finite.length === 0) return []
  const max = Math.max(...finite)
  const countWithin = (km: number) => finite.filter((d) => d <= km).length

  const out: RadiusShortcut[] = []
  const near = countWithin(2)
  if (near >= 2) out.push({ km: 2, count: near, label: `Até 2 km (${near})` })

  const levels = [Math.ceil(max / 3), Math.ceil((max * 2) / 3), Math.ceil(max)]
  const seen = new Set(out.map((o) => o.km))
  for (const km of levels) {
    if (km <= 0 || seen.has(km)) continue
    const count = countWithin(km)
    if (count > 0) {
      out.push({ km, count, label: `Até ${km} km (${count})` })
      seen.add(km)
    }
  }
  return out
}

export interface ReviewCountBand {
  label: string
  min: number
  max: number
}

export const REVIEW_COUNT_BANDS: ReviewCountBand[] = [
  { label: 'Até 50', min: 0, max: 50 },
  { label: '51–100', min: 51, max: 100 },
  { label: '101–250', min: 101, max: 250 },
  { label: '251–500', min: 251, max: 500 },
  { label: '501–1.000', min: 501, max: 1000 },
  { label: '1.001–2.000', min: 1001, max: 2000 },
  { label: '2.001–5.000', min: 2001, max: 5000 },
]

export function reviewCountBand(n: number): ReviewCountBand {
  return REVIEW_COUNT_BANDS.find((b) => n >= b.min && n <= b.max) ?? REVIEW_COUNT_BANDS[REVIEW_COUNT_BANDS.length - 1]
}

export interface RatingBand {
  label: string
  min: number
  max: number
  color: string
}

export const RATING_BANDS: RatingBand[] = [
  { label: 'Ruim', min: 1.0, max: 2.9, color: '#D33D44' },
  { label: 'Alerta', min: 3.0, max: 3.8, color: '#F97316' },
  { label: 'Atenção', min: 3.9, max: 4.2, color: '#FCC111' },
  { label: 'Confiável', min: 4.3, max: 4.6, color: '#0099EE' },
  { label: 'Excelente', min: 4.7, max: 5.0, color: '#0099EE' },
]

export function ratingBand(rating: number): RatingBand {
  return RATING_BANDS.find((b) => rating >= b.min && rating <= b.max) ?? RATING_BANDS[0]
}

export function categoryCountLabel(n: number): string {
  if (n <= 1) return 'Somente principal'
  if (n >= 7) return '7+'
  return String(n)
}

// Cor da barra de ranking pelo % em relação ao líder (doc 22, seção 2.2).
export function rankBarColor(value: number, leader: number, kind: 'count' | 'rating'): string {
  if (leader <= 0) return '#D33D44'
  const pct = value / leader
  if (kind === 'count') {
    if (pct >= 0.6) return '#51CF66'
    if (pct >= 0.3) return '#F97316'
    return '#D33D44'
  }
  if (value >= 4.5) return '#51CF66'
  if (value >= 4.0) return '#F97316'
  if (value >= 3.5) return '#FCC111'
  return '#D33D44'
}

export function ratingSealLabel(avg: number): string {
  if (avg >= 4.5) return 'Excelente'
  if (avg >= 4.0) return 'Bom'
  if (avg >= 3.5) return 'Regular'
  return 'Atenção'
}

export interface Stats {
  min: number
  max: number
  mean: number
  median: number
}

export function statsOf(values: number[]): Stats {
  if (values.length === 0) return { min: 0, max: 0, mean: 0, median: 0 }
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  const median = sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid]
  return {
    min: sorted[0],
    max: sorted[sorted.length - 1],
    mean: values.reduce((a, b) => a + b, 0) / values.length,
    median,
  }
}

export interface AttributeOpportunity {
  group: string
  name: string
  count: number
  percent: number
  hasSubject: boolean
  isOpportunity: boolean
}

// Formato real salvo pelo DataForSEO (my_business_info): duas listas, não um mapa {grupo: {nome: bool}}
// como a implementação anterior assumia — "unavailable_attributes" costuma vir null, e o código
// antigo fazia Object.entries(null), que lança e derrubava a tela inteira em branco (relatado pelo
// Admin 2026-10-29, Análise de Concorrentes em perfil externo).
export interface RawCompetitorAttributes {
  available_attributes?: Record<string, string[]> | null
  unavailable_attributes?: Record<string, string[]> | null
}

function forEachPresentAttribute(raw: RawCompetitorAttributes | null | undefined, cb: (group: string, name: string) => void) {
  if (!raw?.available_attributes) return
  for (const [group, names] of Object.entries(raw.available_attributes)) {
    for (const name of names ?? []) cb(group, name)
  }
}

// Atributos agrupados: % dos negócios que têm cada atributo, e "Oportunidade" quando o seu negócio não tem mas ≥30% dos concorrentes têm.
export function attributeOpportunities(
  items: { attributes: RawCompetitorAttributes | null; is_target: boolean }[],
): AttributeOpportunity[] {
  const competitors = items.filter((i) => !i.is_target)
  const subject = items.find((i) => i.is_target)
  const subjectKeys = new Set<string>()
  forEachPresentAttribute(subject?.attributes, (group, name) => subjectKeys.add(`${group}|${name}`))

  const counts = new Map<string, { group: string; name: string; count: number }>()
  for (const item of competitors) {
    forEachPresentAttribute(item.attributes, (group, name) => {
      const key = `${group}|${name}`
      const cur = counts.get(key) ?? { group, name, count: 0 }
      cur.count++
      counts.set(key, cur)
    })
  }
  const total = competitors.length || 1
  return [...counts.values()]
    .map((c) => ({
      group: c.group,
      name: c.name,
      count: c.count,
      percent: Math.round((c.count / total) * 100),
      hasSubject: subjectKeys.has(`${c.group}|${c.name}`),
      isOpportunity: !subjectKeys.has(`${c.group}|${c.name}`) && c.count / total >= 0.3,
    }))
    .sort((a, b) => b.count - a.count)
}
