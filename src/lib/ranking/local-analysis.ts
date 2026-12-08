// Monta as linhas das tabelas ranking_* a partir do processamento. Funções puras.
import { analysisCost, activeCount, type SpecPoint } from './local-spec'
import { processPoints, rankCompetitors, summarizeTarget, type LocalRankingProvider, type PointOutcome } from './local-processor'

export interface AnalysisInput {
  place: { placeId: string; name: string; address: string | null; lat: number; lng: number }
  keyword: string
  radiusKm: number
  gridSize: number
  points: SpecPoint[]
  provider: LocalRankingProvider
  onProgress?: (done: number, total: number) => void
}

export interface AnalysisRows {
  analysis: {
    place_id: string; place_name: string; place_address: string | null; center_lat: number; center_lng: number
    keyword: string; radius_m: number; grid_size: number; active_points: number; provider: string; status: 'completed'; cost_units: number
    summary: ReturnType<typeof summarizeTarget>
  }
  points: { ordem: number; lat: number; lng: number; ativo: boolean; personalizado: boolean; target_position: number | null }[]
  results: { ordem: number; posicao: number; place_id: string; nome: string; endereco: string | null; nota: number | null; avaliacoes: number | null; verificado: boolean; lat: number; lng: number }[]
  competitors: { place_id: string; nome: string; endereco: string | null; nota: number | null; avaliacoes: number | null; verificado: boolean; pontos_encontrados: number; arp: number | null; atrp: number | null; solv: number; ranking_geral: number; is_cliente: boolean }[]
  cost: number
}

export async function runLocalAnalysis(input: AnalysisInput): Promise<AnalysisRows> {
  const outcomes: PointOutcome[] = await processPoints(input.provider, input.keyword, input.points, input.place.placeId, 14, input.onProgress)
  const summary = summarizeTarget(outcomes)
  const ranked = rankCompetitors(outcomes)
  const active = activeCount(input.points)
  return {
    analysis: {
      place_id: input.place.placeId,
      place_name: input.place.name,
      place_address: input.place.address,
      center_lat: input.place.lat,
      center_lng: input.place.lng,
      keyword: input.keyword,
      radius_m: Math.round(input.radiusKm * 1000),
      grid_size: input.gridSize,
      active_points: active,
      provider: input.provider.name,
      status: 'completed',
      cost_units: analysisCost(input.points, 1),
      summary,
    },
    points: input.points.map((p, i) => ({
      ordem: i + 1, lat: p.lat, lng: p.lng, ativo: p.active, personalizado: p.custom,
      target_position: outcomes.find((o) => o.point === p)?.position ?? null,
    })),
    results: outcomes.flatMap((o) => {
      const ordem = input.points.indexOf(o.point) + 1
      return o.results.map((r) => ({
        ordem, posicao: r.position, place_id: r.placeId, nome: r.name, endereco: r.address, nota: r.rating,
        avaliacoes: r.reviewCount, verificado: r.verified, lat: r.lat, lng: r.lng,
      }))
    }),
    competitors: ranked.map((c, i) => ({
      place_id: c.placeId, nome: c.name, endereco: c.address, nota: c.rating, avaliacoes: c.reviewCount, verificado: c.verified,
      pontos_encontrados: c.found, arp: c.arp, atrp: c.atrp, solv: c.solv, ranking_geral: i + 1,
      is_cliente: c.placeId === input.place.placeId,
    })),
    cost: active,
  }
}

export interface SavedMapPoint {
  lat: number
  lng: number
  rank: number | null
  top: { title: string | null; rank: number | null }[]
}

// Pontos ativos com a posição de um negócio em cada um (o alvo por padrão), para pintar o mapa.
export function toMapPoints(
  points: { id: number; lat: number; lng: number; ativo: boolean }[],
  results: { point_id: number; posicao: number; place_id: string; nome: string }[],
  focusPlaceId: string,
): SavedMapPoint[] {
  return points
    .filter((p) => p.ativo)
    .map((p) => {
      const here = results.filter((r) => r.point_id === p.id).sort((a, b) => a.posicao - b.posicao)
      const mine = here.find((r) => r.place_id === focusPlaceId)
      return {
        lat: p.lat,
        lng: p.lng,
        rank: mine ? mine.posicao : null,
        top: here.slice(0, 20).map((r) => ({ title: r.nome, rank: r.posicao })),
      }
    })
}

export interface MetricRanks {
  arp: number | null
  atrp: number | null
  solv: number | null
}

// Posição de cada negócio em cada métrica: ARP e ATRP menores são melhores, SoLV maior é melhor.
export function metricRanks(list: { place_id: string; arp: number | null; atrp: number | null; solv: number }[]): Map<string, MetricRanks> {
  const rank = (key: 'arp' | 'atrp' | 'solv', ascending: boolean) => {
    const ordered = [...list]
      .filter((c) => c[key] != null)
      .sort((a, b) => (ascending ? (a[key] as number) - (b[key] as number) : (b[key] as number) - (a[key] as number)))
    return new Map(ordered.map((c, i) => [c.place_id, i + 1]))
  }
  const arp = rank('arp', true)
  const atrp = rank('atrp', true)
  const solv = rank('solv', false)
  return new Map(list.map((c) => [c.place_id, { arp: arp.get(c.place_id) ?? null, atrp: atrp.get(c.place_id) ?? null, solv: solv.get(c.place_id) ?? null }]))
}

export interface GridCell {
  row: number
  col: number
  rank: number | null
  lat: number
  lng: number
}

// Organiza os pontos ativos em linhas (norte→sul) e colunas (oeste→leste), como na grade de origem.
export function gridCells(points: { lat: number; lng: number; active: boolean; rank: number | null }[]): GridCell[] {
  const active = points.filter((p) => p.active)
  const lats = [...new Set(active.map((p) => p.lat.toFixed(7)))].map(Number).sort((a, b) => b - a)
  const lngs = [...new Set(active.map((p) => p.lng.toFixed(7)))].map(Number).sort((a, b) => a - b)
  return active.map((p) => ({
    row: lats.indexOf(Number(p.lat.toFixed(7))),
    col: lngs.indexOf(Number(p.lng.toFixed(7))),
    rank: p.rank,
    lat: p.lat,
    lng: p.lng,
  }))
}
