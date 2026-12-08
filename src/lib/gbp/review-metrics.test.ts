import { describe, expect, it } from 'vitest'
import { reviewMetrics, type NormReview } from './review-metrics'

const base: NormReview = { rating: 5, text: 'Ótimo atendimento', date: '2026-09-10T10:00:00Z', reply: false, localGuide: null, photos: null }

describe('reviewMetrics', () => {
  it('calcula média, distribuição, sem resposta e sem comentário', () => {
    const m = reviewMetrics([
      base,
      { ...base, rating: 4, reply: true },
      { ...base, rating: 1, text: null },
    ])
    expect(m.sample).toBe(3)
    expect(m.average).toBe(3.33)
    expect(m.distribution).toEqual({ 1: 1, 2: 0, 3: 0, 4: 1, 5: 1 })
    expect(m.withoutReply).toBe(2)
    expect(m.withoutComment).toBe(1)
  })

  it('deixa local guides e imagens nulos quando a fonte não tem o dado', () => {
    const m = reviewMetrics([base])
    expect(m.localGuides).toBeNull()
    expect(m.withImages).toBeNull()
  })

  it('conta locais guides e imagens quando o dado existe', () => {
    const m = reviewMetrics([
      { ...base, localGuide: true, photos: 2 },
      { ...base, localGuide: false, photos: 0 },
    ])
    expect(m.localGuides).toBe(1)
    expect(m.withImages).toBe(1)
  })
})
