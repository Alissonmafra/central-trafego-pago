import { describe, expect, it } from 'vitest'
import { reviewStats, topWords } from './reviews-analysis'

const R = [
  { star_rating: 5, comment: 'Ótimo atendimento', review_create_time: '2026-08-10T10:00:00Z', reply_comment: 'obrigado' },
  { star_rating: 4, comment: null, review_create_time: '2026-08-20T10:00:00Z', reply_comment: null },
  { star_rating: 1, comment: 'Demorou muito', review_create_time: '2026-09-02T10:00:00Z', reply_comment: null },
]

describe('reviewStats', () => {
  it('calcula média, respostas, comentários e distribuição', () => {
    const s = reviewStats(R)
    expect(s.total).toBe(3)
    expect(s.average).toBe(3.3)
    expect(s.unanswered).toBe(2)
    expect(s.withoutComment).toBe(1)
    expect(s.responseRate).toBeCloseTo(33.3, 1)
    expect(s.byStar).toEqual({ 1: 1, 2: 0, 3: 0, 4: 1, 5: 1 })
  })

  it('agrupa por mês com média do mês', () => {
    const s = reviewStats(R)
    expect(s.byMonth).toEqual([
      { month: '2026-08', count: 2, average: 4.5 },
      { month: '2026-09', count: 1, average: 1 },
    ])
  })

  it('sem avaliações não quebra', () => {
    expect(reviewStats([])).toMatchObject({ total: 0, average: null, responseRate: null, commentRate: null })
  })
})

describe('topWords', () => {
  it('conta palavras sem palavras vazias nem termos da tradução', () => {
    const words = topWords(['O atendimento é ótimo', 'atendimento rápido, tradução original', 'ótimo local'])
    expect(words[0]).toEqual({ word: 'atendimento', count: 2 })
    expect(words.find((w) => w.word === 'tradução')).toBeUndefined()
    expect(words.find((w) => w.word === 'o')).toBeUndefined()
  })

  it('exclui nomes informados (cidade, negócio)', () => {
    const words = topWords(['campinas é boa', 'campinas'], ['Campinas'])
    expect(words.find((w) => w.word === 'campinas')).toBeUndefined()
  })
})

describe('topWords em português', () => {
  it('não conta palavras em inglês que sobram', () => {
    const words = topWords(['very good place', 'very nice dog'])
    expect(words.find((w) => w.word === 'very')).toBeUndefined()
    expect(words.find((w) => w.word === 'dog')).toBeUndefined()
  })
})
