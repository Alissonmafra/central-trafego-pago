import { describe, expect, it } from 'vitest'
import { generateGrid, summarizeGrid } from './grid'
import { createMockRankingProvider } from './mock'

const CENTER = { lat: -21.4, lng: -45.9 }

describe('generateGrid', () => {
  it('gera size x size pontos e o centro cai no meio', () => {
    const pts = generateGrid(CENTER, 3, 5)
    expect(pts).toHaveLength(25)
    const mid = pts[12]
    expect(mid.lat).toBeCloseTo(CENTER.lat, 9)
    expect(mid.lng).toBeCloseTo(CENTER.lng, 9)
  })

  it('a borda externa fica a aproximadamente radiusKm do centro', () => {
    const pts = generateGrid(CENTER, 3, 5)
    const corner = pts[0]
    const dLat = (corner.lat - CENTER.lat) * 110.574
    expect(Math.abs(dLat)).toBeCloseTo(3, 1)
  })

  it('rejeita tamanho par ou raio inválido', () => {
    expect(() => generateGrid(CENTER, 3, 4)).toThrow()
    expect(() => generateGrid(CENTER, 0, 5)).toThrow()
  })
})

describe('summarizeGrid', () => {
  it('calcula percentuais e posição média ignorando os não encontrados', () => {
    const pts = generateGrid(CENTER, 1, 3)
    const ranks = [1, 2, 4, null, 12, 20, null, 3, 1]
    const s = summarizeGrid(ranks.map((rank, i) => ({ point: pts[i], rank })))
    expect(s.points).toBe(9)
    expect(s.averageRank).toBeCloseTo((1 + 2 + 4 + 12 + 20 + 3 + 1) / 7, 1)
    expect(s.top3Pct).toBeCloseTo((4 / 9) * 100, 0)
    expect(s.top10Pct).toBeCloseTo((5 / 9) * 100, 0)
    expect(s.notFoundPct).toBeCloseTo((2 / 9) * 100, 0)
  })

  it('lista vazia não quebra', () => {
    expect(summarizeGrid([])).toEqual({ points: 0, averageRank: null, top3Pct: 0, top10Pct: 0, notFoundPct: 0 })
  })
})

describe('mock ranking provider', () => {
  it('piora conforme o ponto se afasta do centro', async () => {
    const provider = createMockRankingProvider(CENTER)
    const pts = generateGrid(CENTER, 6, 7)
    const results = await Promise.all(pts.map((point) => provider.checkPoint({ keyword: 'padaria', point, targetPlaceId: 'x' })))
    const centerRank = results[24].rank
    const cornerRank = results[0].rank
    expect(centerRank).toBe(1)
    expect(cornerRank).toBeNull()
  })
})
