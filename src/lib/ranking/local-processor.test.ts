import { describe, expect, it } from 'vitest'
import { buildGrid } from './local-spec'
import { createMockLocalProvider, estimateSeconds, processPoints, rankCompetitors, summarizeTarget } from './local-processor'

const CENTER = { lat: -21.2357, lng: -45.0056 }
const TARGET = { placeId: 'ChIJ-alvo', name: 'Negócio alvo', lat: CENTER.lat, lng: CENTER.lng }

describe('processamento por pontos', () => {
  it('consulta só os pontos ativos', async () => {
    const pts = buildGrid(CENTER, 1, 3)
    pts[0].active = false
    const out = await processPoints(createMockLocalProvider(TARGET), 'dentista', pts, TARGET.placeId)
    expect(out).toHaveLength(8)
  })
  it('cada ponto guarda no máximo 20 resultados', async () => {
    const pts = buildGrid(CENTER, 1, 3)
    const out = await processPoints(createMockLocalProvider(TARGET), 'dentista', pts, TARGET.placeId)
    expect(out.every((o) => o.results.length <= 20)).toBe(true)
  })
  it('o alvo no centro aparece na posição 1; longe, não aparece', async () => {
    const near = await processPoints(createMockLocalProvider(TARGET), 'dentista', [{ lat: CENTER.lat, lng: CENTER.lng, active: true, custom: false }], TARGET.placeId)
    expect(near[0].position).toBe(1)
    const far = await processPoints(createMockLocalProvider(TARGET), 'dentista', [{ lat: CENTER.lat + 0.2, lng: CENTER.lng, active: true, custom: false }], TARGET.placeId)
    expect(far[0].position).toBeNull()
  })
})

describe('resumo do alvo e concorrentes', () => {
  it('resumo do alvo com ARP, ATRP e SoLV', async () => {
    const pts = buildGrid(CENTER, 2, 5)
    const out = await processPoints(createMockLocalProvider(TARGET), 'dentista', pts, TARGET.placeId)
    const s = summarizeTarget(out)
    expect(s.total).toBe(25)
    expect(s.found).toBeGreaterThan(0)
    expect(s.atrp).not.toBeNull()
  })
  it('concorrentes ordenados por ATRP e cada um com métricas próprias', async () => {
    const pts = buildGrid(CENTER, 2, 5)
    const out = await processPoints(createMockLocalProvider(TARGET), 'dentista', pts, TARGET.placeId)
    const list = rankCompetitors(out)
    expect(list.length).toBeGreaterThan(0)
    for (let i = 1; i < list.length; i++) {
      expect((list[i - 1].atrp ?? 99)).toBeLessThanOrEqual(list[i].atrp ?? 99)
    }
    expect(list.some((c) => c.placeId === TARGET.placeId)).toBe(true)
  })
  it('tempo estimado = pontos restantes × tempo médio', () => {
    expect(estimateSeconds(10, 2.5)).toBe(25)
    expect(estimateSeconds(0, 2.5)).toBe(0)
  })
})

describe('progresso do processamento', () => {
  it('avisa a cada ponto ativo consultado, sem contar os desativados', async () => {
    const points = [
      { lat: 0, lng: 0, active: true, custom: false },
      { lat: 0, lng: 1, active: false, custom: false },
      { lat: 1, lng: 0, active: true, custom: false },
    ]
    const calls: [number, number][] = []
    await processPoints(createMockLocalProvider({ placeId: 'x', name: 'x', lat: 0, lng: 0 }), 'dentista', points, 'x', 14, (d, t) => calls.push([d, t]))
    expect(calls).toEqual([[1, 2], [2, 2]])
  })
})
