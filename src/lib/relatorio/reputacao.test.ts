import { describe, expect, it } from 'vitest'
import { countLongReviews, countRisksByCell, riskBand, riskScore, starBuckets } from './reputacao'

describe('matriz de riscos', () => {
  it('nível = risco × frequência', () => {
    expect(riskScore('muito perigoso', 'alta')).toBe(12)
    expect(riskScore('baixo', 'baixa')).toBe(1)
    expect(riskScore('moderado', 'media')).toBe(4)
  })

  it('aceita média com acento', () => {
    expect(riskScore('perigoso', 'média')).toBe(6)
  })

  it('faixas: ≥9 crítico, ≥6 alto, ≥3 médio, abaixo disso baixo', () => {
    expect(riskBand(9)).toBe('critico')
    expect(riskBand(8)).toBe('alto')
    expect(riskBand(6)).toBe('alto')
    expect(riskBand(5)).toBe('medio')
    expect(riskBand(3)).toBe('medio')
    expect(riskBand(2)).toBe('baixo')
    expect(riskBand(null)).toBe('baixo')
  })

  it('valor desconhecido não recebe nível', () => {
    expect(riskScore('desconhecido', 'alta')).toBeNull()
  })

  it('conta riscos por célula da matriz', () => {
    const counts = countRisksByCell([
      { risk: 'perigoso', frequency: 'alta' },
      { risk: 'perigoso', frequency: 'alta' },
      { risk: 'baixo', frequency: 'baixa' },
    ])
    expect(counts.get('perigoso|alta')).toBe(2)
    expect(counts.get('baixo|baixa')).toBe(1)
    expect(counts.get('baixo|alta')).toBeUndefined()
  })
})

describe('contagens de avaliações', () => {
  it('separa 5★, 3–4★ e 1–2★', () => {
    expect(starBuckets([5, 5, 4, 3, 2, 1, null])).toEqual({ five: 2, mid: 2, low: 2 })
  })
  it('conta avaliações com 10 palavras ou mais', () => {
    const nine = 'uma duas tres quatro cinco seis sete oito nove'
    const ten = `${nine} dez`
    expect(countLongReviews([ten, nine, null, '  '])).toBe(1)
  })
})
