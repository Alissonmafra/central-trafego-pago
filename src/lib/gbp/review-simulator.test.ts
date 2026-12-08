import { describe, expect, it } from 'vitest'
import {
  displayedRating,
  dropRisk,
  fiveStarsNeeded,
  growthEffort,
  levelForRating,
  levelsAbove,
  magicNumberWarning,
  realAverage,
  starSum,
  timeProjection,
  totalReviews,
  type StarDistribution,
} from './review-simulator'

describe('distribuição de estrelas', () => {
  const dist: StarDistribution = { 1: 10, 2: 5, 3: 5, 4: 20, 5: 60 }
  it('soma e total', () => {
    expect(totalReviews(dist)).toBe(100)
    expect(starSum(dist)).toBe(1 * 10 + 2 * 5 + 3 * 5 + 4 * 20 + 5 * 60)
  })
  it('média real e nota exibida', () => {
    expect(realAverage(dist)).toBeCloseTo(4.15, 5)
    expect(displayedRating(dist)).toBe(4.2)
  })
})

describe('escala de saúde', () => {
  it('acha o nível certo em cada faixa', () => {
    expect(levelForRating(1.5).name).toBe('Ruim')
    expect(levelForRating(3.5).name).toBe('Alerta')
    expect(levelForRating(4.0).name).toBe('Atenção')
    expect(levelForRating(4.5).name).toBe('Confiável')
    expect(levelForRating(4.9).name).toBe('Excelente')
  })
  it('limites exatos: 2,9/3,0, 3,8/3,9, 4,2/4,3, 4,6/4,7', () => {
    expect(levelForRating(2.9).name).toBe('Ruim')
    expect(levelForRating(3.0).name).toBe('Alerta')
    expect(levelForRating(3.8).name).toBe('Alerta')
    expect(levelForRating(3.9).name).toBe('Atenção')
    expect(levelForRating(4.2).name).toBe('Atenção')
    expect(levelForRating(4.3).name).toBe('Confiável')
    expect(levelForRating(4.6).name).toBe('Confiável')
    expect(levelForRating(4.7).name).toBe('Excelente')
  })
  it('níveis acima do atual', () => {
    expect(levelsAbove(3.5).map((l) => l.name)).toEqual(['Atenção', 'Confiável', 'Excelente'])
    expect(levelsAbove(4.5).map((l) => l.name)).toEqual(['Excelente'])
    expect(levelsAbove(4.9)).toEqual([])
  })
})

// Caso real conferido no doc 18/24: 2.857 avaliações, soma 12.769 (média real ≈ 4,47).
describe('número mágico (caso real do doc)', () => {
  const total = 2857
  const sum = 12769

  it('meta 4,7 precisa de 1.475 avaliações 5★', () => {
    const r = fiveStarsNeeded(total, sum, 4.7)
    expect(r).toEqual({ n: 1475 })
  })

  it('nota já na meta → 0', () => {
    expect(fiveStarsNeeded(100, 440, 4.4)).toEqual({ n: 0 }) // média exata 4,4
  })

  it('meta 5,0 é só um N enorme (limiar 4,95 ainda deixa 0,05 de folga) — "impossível" é uma guarda de segurança para 5 − limiar < 0,001, que a fórmula nunca atinge com T ≤ 5', () => {
    const r = fiveStarsNeeded(total, sum, 5.0)
    expect(r).toEqual({ n: 27464 })
  })

  it('total 0 não quebra o cálculo', () => {
    expect(fiveStarsNeeded(0, 0, 4.7).n).toBe(0)
  })
})

describe('aviso do número mágico', () => {
  it('sem aviso até 500', () => {
    expect(magicNumberWarning(500)).toBeNull()
  })
  it('amanbiciosa acima de 500', () => {
    expect(magicNumberWarning(501)?.level).toBe('amber')
  })
  it('longo prazo acima de 2000', () => {
    expect(magicNumberWarning(2001)?.level).toBe('red')
  })
  it('praticamente impossível a partir de 9999', () => {
    expect(magicNumberWarning(9999)?.text).toBe('Meta praticamente impossível')
  })
})

describe('risco de queda (caso real do doc)', () => {
  it('193 de 1★, 279 de 2★, 502 de 3★ — faixa atual Confiável (limiar 4,25)', () => {
    const r = dropRisk(2857, 12769, 4.3)
    expect(r).toEqual({ oneStar: 193, twoStar: 279, threeStar: 502 })
  })
})

describe('esforço de crescimento', () => {
  it('bandas exatas: ≤20 fácil, ≤80 moderado, ≤300 exigente, acima longo prazo', () => {
    expect(growthEffort(20).label).toBe('Fácil')
    expect(growthEffort(21).label).toBe('Moderado')
    expect(growthEffort(80).label).toBe('Moderado')
    expect(growthEffort(81).label).toBe('Exigente')
    expect(growthEffort(300).label).toBe('Exigente')
    expect(growthEffort(301).label).toBe('Longo prazo')
  })
})

describe('projeção de tempo', () => {
  it('1.475 avaliações a 5 por semana ≈ 295 semanas / 2.065 dias', () => {
    const p = timeProjection(1475, 5, 'week')
    expect(p.days).toBe(2065)
    expect(p.weeks).toBe(295)
  })
})
