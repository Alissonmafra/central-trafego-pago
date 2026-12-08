// Processamento do ranking local (especificação 18, seções 2 e 6). Funções puras, sem rede.
import { arp, atrp, solv, type PointRank, type SpecPoint } from './local-spec'

export interface LocalResult {
  position: number
  placeId: string
  name: string
  address: string
  rating: number | null
  reviewCount: number | null
  verified: boolean
  lat: number
  lng: number
}

export interface LocalSearchInput {
  keyword: string
  lat: number
  lng: number
  zoom: number
  language: 'pt-BR'
  limit: 20
}

// Interface do provedor de SERP local (ex.: DataForSEO Google Maps). Nunca scraping direto.
export interface LocalRankingProvider {
  readonly name: 'mock' | 'dataforseo'
  searchLocal(input: LocalSearchInput): Promise<LocalResult[]>
}

const DEG_PER_KM = 1 / 111.32

// Provedor de desenvolvimento: determinístico. O negócio-alvo aparece mais perto do centro, com posição piorando conforme a distância.
export function createMockLocalProvider(target: { placeId: string; name: string; lat: number; lng: number }): LocalRankingProvider {
  const competitors = Array.from({ length: 24 }, (_, i) => ({
    placeId: `mock-competitor-${i + 1}`,
    name: `Concorrente ${i + 1}`,
    address: `Rua Exemplo ${i + 1}, centro`,
    rating: Math.round((3.8 + ((i * 7) % 12) / 10) * 10) / 10,
    reviewCount: 20 + ((i * 37) % 400),
    verified: i % 3 !== 0,
  }))
  return {
    name: 'mock',
    async searchLocal({ lat, lng, limit }) {
      const dKm = Math.sqrt(((lat - target.lat) / DEG_PER_KM) ** 2 + ((lng - target.lng) / DEG_PER_KM) ** 2)
      const targetPos = dKm < 0.5 ? 1 : dKm < 1.5 ? 3 : dKm < 3 ? 8 : dKm < 5 ? 15 : null
      const list: LocalResult[] = []
      let ci = 0
      for (let pos = 1; pos <= limit; pos++) {
        if (targetPos === pos) {
          list.push({ position: pos, placeId: target.placeId, name: target.name, address: '', rating: null, reviewCount: null, verified: true, lat, lng })
        } else {
          const c = competitors[ci++]
          list.push({ position: pos, ...c, lat: lat + 0.001 * pos, lng: lng + 0.001 * pos })
        }
      }
      return list
    },
  }
}

export interface PointOutcome {
  point: SpecPoint
  results: LocalResult[]
  position: number | null
}

// Consulta cada ponto ativo. Pontos desativados não são consultados.
export async function processPoints(
  provider: LocalRankingProvider,
  keyword: string,
  points: SpecPoint[],
  targetPlaceId: string,
  zoom = 14,
  onProgress?: (done: number, total: number) => void,
): Promise<PointOutcome[]> {
  const outcomes: PointOutcome[] = []
  const active = points.filter((p) => p.active)
  for (const point of active) {
    const results = (await provider.searchLocal({ keyword, lat: point.lat, lng: point.lng, zoom, language: 'pt-BR', limit: 20 })).slice(0, 20)
    const found = results.find((r) => r.placeId === targetPlaceId)
    outcomes.push({ point, results, position: found ? found.position : null })
    onProgress?.(outcomes.length, active.length)
  }
  return outcomes
}

export interface TargetSummary {
  found: number
  total: number
  arp: number | null
  atrp: number | null
  solv: number
}

export function summarizeTarget(outcomes: PointOutcome[]): TargetSummary {
  const ranks: PointRank[] = outcomes.map((o) => ({ position: o.position }))
  return {
    found: ranks.filter((r) => r.position != null).length,
    total: ranks.length,
    arp: arp(ranks),
    atrp: atrp(ranks),
    solv: solv(ranks),
  }
}

export interface CompetitorSummary extends TargetSummary {
  placeId: string
  name: string
  address: string
  rating: number | null
  reviewCount: number | null
  verified: boolean
}

// Métricas de cada negócio que apareceu em qualquer ponto. Ordena por ATRP (menor melhor), desempatando por SoLV.
export function rankCompetitors(outcomes: PointOutcome[]): CompetitorSummary[] {
  const byPlace = new Map<string, { info: LocalResult; positions: (number | null)[] }>()
  const total = outcomes.length
  for (const o of outcomes) {
    for (const r of o.results) {
      const entry = byPlace.get(r.placeId) ?? { info: r, positions: Array(total).fill(null) }
      entry.positions[outcomes.indexOf(o)] = r.position
      byPlace.set(r.placeId, entry)
    }
  }
  const list: CompetitorSummary[] = [...byPlace.entries()].map(([placeId, { info, positions }]) => {
    const ranks: PointRank[] = positions.map((p) => ({ position: p }))
    return {
      placeId,
      name: info.name,
      address: info.address,
      rating: info.rating,
      reviewCount: info.reviewCount,
      verified: info.verified,
      found: ranks.filter((r) => r.position != null).length,
      total,
      arp: arp(ranks),
      atrp: atrp(ranks),
      solv: solv(ranks),
    }
  })
  list.sort((a, b) => (a.atrp ?? 99) - (b.atrp ?? 99) || b.solv - a.solv)
  return list
}

// Tempo estimado em segundos = pontos restantes × tempo médio por ponto.
export function estimateSeconds(remainingPoints: number, averageSecondsPerPoint: number): number {
  return Math.max(0, Math.round(remainingPoints * averageSecondsPerPoint))
}

