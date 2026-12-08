import { describe, expect, it } from 'vitest'
import { compareValues, consolidateGroup, itemClass, metricTotals, reviewTotals, stabilityLabel, variance, windowsFor } from './comparativo'

describe('janelas de comparação', () => {
  it('período atual e o anterior de mesmo tamanho, sem sobreposição', () => {
    const { current, previous } = windowsFor(new Date(2026, 9, 31), 30)
    expect(current).toEqual({ start: '2026-10-01', end: '2026-10-31' })
    expect(previous).toEqual({ start: '2026-09-01', end: '2026-10-01' })
  })
})

describe('variação', () => {
  it('sobe com seta para cima e calcula % sobre o período B', () => {
    const c = compareValues(120, 100)
    expect(c.delta).toBe(20)
    expect(c.pct).toBe(20)
    expect(c.direction).toBe('up')
  })
  it('queda e zero', () => {
    expect(compareValues(80, 100).direction).toBe('down')
    expect(compareValues(100, 100).direction).toBe('flat')
  })
  it('sem base ou sem dado não inventa variação', () => {
    expect(compareValues(10, 0).pct).toBeNull()
    expect(compareValues(null, 10).direction).toBeNull()
  })
})

describe('estabilidade da nota', () => {
  it('variância < 5 estável, > 15 instável, entre os dois intermediária', () => {
    expect(stabilityLabel(variance([80, 81, 80, 79]))).toBe('estavel')
    expect(stabilityLabel(variance([60, 90, 60, 90]))).toBe('instavel')
    expect(stabilityLabel(variance([70, 75, 70, 75]))).toBe('intermediaria')
  })
  it('sem série não classifica', () => {
    expect(variance([])).toBeNull()
    expect(stabilityLabel(null)).toBeNull()
  })
})

describe('classificação dos itens', () => {
  it('≥80 bom, ≥50 razoável, abaixo fraco', () => {
    expect(itemClass(80)).toBe('bom')
    expect(itemClass(50)).toBe('razoavel')
    expect(itemClass(49)).toBe('fraco')
    expect(itemClass(null)).toBeNull()
  })
})

describe('consolidação de grupo', () => {
  it('soma os locais e calcula média ponderada e taxa de resposta', () => {
    const g = consolidateGroup([
      { reviews: 10, ratingSum: 45, ratedReviews: 10, responded: 5, impressions: 1000, actions: 50 },
      { reviews: 30, ratingSum: 120, ratedReviews: 30, responded: 30, impressions: 3000, actions: 150 },
    ])
    expect(g.locations).toBe(2)
    expect(g.reviews).toBe(40)
    expect(g.averageRating).toBe(4.13)
    expect(g.responseRate).toBe(87.5)
    expect(g.impressions).toBe(4000)
  })
  it('grupo vazio e sem avaliações não divide por zero', () => {
    expect(consolidateGroup([]).averageRating).toBeNull()
    expect(consolidateGroup([{ reviews: 0, ratingSum: 0, ratedReviews: 0, responded: 0, impressions: 0, actions: 0 }]).responseRate).toBeNull()
  })
})

describe('totais por período', () => {
  const w = { start: '2026-10-01', end: '2026-10-31' }
  it('avaliações só dentro da janela, com nota, resposta e comentário', () => {
    const t = reviewTotals(
      [
        { star_rating: 5, review_create_time: '2026-10-05T10:00:00Z', comment: 'bom', comment_pt: null, reply_comment: 'obrigado' },
        { star_rating: 3, review_create_time: '2026-10-20T10:00:00Z', comment: null, comment_pt: null, reply_comment: null },
        { star_rating: 1, review_create_time: '2026-09-30T23:00:00Z', comment: 'ruim', comment_pt: null, reply_comment: null },
      ],
      w,
    )
    expect(t).toEqual({ reviews: 2, ratingSum: 8, ratedReviews: 2, responded: 1, commented: 1 })
  })
  it('métricas somam impressões e ações na janela', () => {
    const m = metricTotals(
      [
        { date: '2026-10-02', impressions_desktop_maps: 10, impressions_desktop_search: 5, impressions_mobile_maps: 20, impressions_mobile_search: 5, direction_requests: 2, call_clicks: 3, website_clicks: 1 },
        { date: '2026-11-02', impressions_desktop_maps: 999, impressions_desktop_search: 0, impressions_mobile_maps: 0, impressions_mobile_search: 0, direction_requests: 0, call_clicks: 0, website_clicks: 0 },
      ],
      w,
    )
    expect(m).toEqual({ impressions: 40, actions: 6 })
  })
})
