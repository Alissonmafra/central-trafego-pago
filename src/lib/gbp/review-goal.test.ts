import { describe, expect, it } from 'vitest'
import { fiveStarsNeeded } from './review-goal'

describe('fiveStarsNeeded', () => {
  it('calcula quantas avaliações de 5 estrelas faltam', () => {
    // 100 avaliações com média 4,0: para chegar a 4,5 são precisas 100 avaliações de 5 estrelas.
    expect(fiveStarsNeeded(4.0, 100, 4.5)).toEqual({ kind: 'needed', count: 100 })
  })

  it('arredonda para cima', () => {
    // 3 avaliações com média 4,2: meta 4,8 pede 3 * 0,6 / 0,2 = 9 exatas.
    expect(fiveStarsNeeded(4.2, 3, 4.8)).toEqual({ kind: 'needed', count: 9 })
    // 10 avaliações com média 4,3: meta 4,8 pede 10 * 0,5 / 0,2 = 25.
    expect(fiveStarsNeeded(4.3, 10, 4.8)).toEqual({ kind: 'needed', count: 25 })
  })

  it('confirma o cálculo: média final chega à meta com o número devolvido', () => {
    const avg = 4.1, total = 37, target = 4.7
    const r = fiveStarsNeeded(avg, total, target)
    if (r.kind !== 'needed') throw new Error('esperava needed')
    const finalAvg = (avg * total + 5 * r.count) / (total + r.count)
    expect(finalAvg).toBeGreaterThanOrEqual(target)
    const finalAvgMinusOne = (avg * total + 5 * (r.count - 1)) / (total - 1 + r.count)
    expect(finalAvgMinusOne).toBeLessThanOrEqual(target + 1e-9)
  })

  it('meta já atingida', () => {
    expect(fiveStarsNeeded(4.8, 50, 4.5)).toEqual({ kind: 'reached' })
  })

  it('meta 5 ou acima não é alcançável com avaliações de 5 estrelas', () => {
    expect(fiveStarsNeeded(4.0, 50, 5)).toEqual({ kind: 'impossible' })
  })

  it('sem avaliações não há média para calcular', () => {
    expect(fiveStarsNeeded(null, 0, 4.5)).toEqual({ kind: 'no-reviews' })
  })
})
