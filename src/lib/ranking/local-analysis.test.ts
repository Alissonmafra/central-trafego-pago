import { describe, expect, it } from 'vitest'
import { buildGrid } from './local-spec'
import { createMockLocalProvider } from './local-processor'
import { gridCells, metricRanks, runLocalAnalysis, toMapPoints } from './local-analysis'

const place = { placeId: 'ChIJ-alvo', name: 'Negócio alvo', address: 'Rua A, 1', lat: -21.2357, lng: -45.0056 }

describe('análise de ranking local', () => {
  it('uma linha de ponto e uma de resultado por ponto consultado', async () => {
    const points = buildGrid({ lat: place.lat, lng: place.lng }, 1, 3)
    const rows = await runLocalAnalysis({ place, keyword: 'dentista', radiusKm: 1, gridSize: 3, points, provider: createMockLocalProvider(place) })
    expect(rows.points).toHaveLength(9)
    expect(rows.results.length).toBeGreaterThan(0)
    expect(rows.analysis.active_points).toBe(9)
  })
  it('custo = pontos ativos × 1 palavra', async () => {
    const points = buildGrid({ lat: place.lat, lng: place.lng }, 1, 3)
    points[0].active = false
    const rows = await runLocalAnalysis({ place, keyword: 'dentista', radiusKm: 1, gridSize: 3, points, provider: createMockLocalProvider(place) })
    expect(rows.cost).toBe(8)
    expect(rows.analysis.cost_units).toBe(8)
  })
  it('o cliente aparece no ranking marcado como cliente, com o raio em metros', async () => {
    const points = buildGrid({ lat: place.lat, lng: place.lng }, 1.5, 3)
    const rows = await runLocalAnalysis({ place, keyword: 'dentista', radiusKm: 1.5, gridSize: 3, points, provider: createMockLocalProvider(place) })
    expect(rows.analysis.radius_m).toBe(1500)
    const me = rows.competitors.find((c) => c.is_cliente)
    expect(me?.place_id).toBe(place.placeId)
    expect(rows.competitors[0].ranking_geral).toBe(1)
  })
})

describe('pontos do mapa salvos', () => {
  it('mostra a posição do negócio focado e ignora pontos desativados', () => {
    const points = [
      { id: 1, lat: 0, lng: 0, ativo: true },
      { id: 2, lat: 0, lng: 1, ativo: false },
      { id: 3, lat: 1, lng: 0, ativo: true },
    ]
    const results = [
      { point_id: 1, posicao: 2, place_id: 'A', nome: 'Outro' },
      { point_id: 1, posicao: 1, place_id: 'B', nome: 'Alvo' },
      { point_id: 3, posicao: 5, place_id: 'A', nome: 'Outro' },
    ]
    const mapped = toMapPoints(points, results, 'B')
    expect(mapped).toHaveLength(2)
    expect(mapped[0].rank).toBe(1)
    expect(mapped[0].top.map((t) => t.title)).toEqual(['Alvo', 'Outro'])
    expect(mapped[1].rank).toBeNull()
  })
})

describe('ranking por métrica', () => {
  it('ARP e ATRP ascendentes, SoLV descendente, sem ARP fica sem posição', () => {
    const ranks = metricRanks([
      { place_id: 'A', arp: 14, atrp: 16.8, solv: 4 },
      { place_id: 'B', arp: 9, atrp: 18, solv: 12 },
      { place_id: 'C', arp: null, atrp: 21, solv: 0 },
    ])
    expect(ranks.get('B')).toEqual({ arp: 1, atrp: 2, solv: 1 })
    expect(ranks.get('A')).toEqual({ arp: 2, atrp: 1, solv: 2 })
    expect(ranks.get('C')).toEqual({ arp: null, atrp: 3, solv: 3 })
  })
})

describe('organização da grade', () => {
  it('ordena linhas do norte ao sul e colunas do oeste ao leste, sem pontos desativados', () => {
    const cells = gridCells([
      { lat: 0, lng: 0, active: true, rank: 1 },
      { lat: 1, lng: 1, active: true, rank: 2 },
      { lat: 1, lng: 0, active: true, rank: null },
      { lat: 0, lng: 1, active: false, rank: 5 },
    ])
    const at = (lat: number, lng: number) => cells.find((c) => c.lat === lat && c.lng === lng)
    expect(at(1, 0)).toMatchObject({ row: 0, col: 0 })
    expect(at(1, 1)).toMatchObject({ row: 0, col: 1 })
    expect(at(0, 0)).toMatchObject({ row: 1, col: 0 })
    expect(cells).toHaveLength(3)
  })
})
