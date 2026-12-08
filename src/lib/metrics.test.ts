import { describe, expect, it } from 'vitest'
import { calculatePercentage, computeConnectRate, computeHoldRate, computeHookRate, computeRetentionRate } from './metrics'

/**
 * Cobertura pedida na auditoria de métricas Meta Ads de 2026-08-31 (seções sobre validação de
 * percentuais): denominador zero, percentual inválido acima de 100%, e as 4 fórmulas que usam
 * `calculatePercentage` por baixo — nunca um Math.min/max escondendo o problema.
 */
describe('calculatePercentage', () => {
  it('retorna valor válido para uma fração normal dentro de 0-100%', () => {
    const r = calculatePercentage(25, 100)
    expect(r).toEqual({ value: 25, rawValue: 25, valid: true, reason: null })
  })

  it('nunca clampa acima de 100% — retorna value:null com reason PERCENTAGE_ABOVE_100', () => {
    const r = calculatePercentage(150, 100)
    expect(r.valid).toBe(false)
    expect(r.value).toBeNull()
    expect(r.reason).toBe('PERCENTAGE_ABOVE_100')
    // o valor bruto continua disponível pra quem quiser investigar a causa, só não é "value"
    expect(r.rawValue).toBe(150)
  })

  it('denominador zero: reason ZERO_OR_NEGATIVE_DENOMINATOR, não Infinity nem divisão silenciosa', () => {
    const r = calculatePercentage(10, 0)
    expect(r.valid).toBe(false)
    expect(r.value).toBeNull()
    expect(r.reason).toBe('ZERO_OR_NEGATIVE_DENOMINATOR')
  })

  it('denominador negativo: mesmo tratamento do denominador zero', () => {
    const r = calculatePercentage(10, -5)
    expect(r.reason).toBe('ZERO_OR_NEGATIVE_DENOMINATOR')
  })

  it('numerador ou denominador ausente (null/undefined): reason MISSING_DATA', () => {
    expect(calculatePercentage(null, 100).reason).toBe('MISSING_DATA')
    expect(calculatePercentage(10, null).reason).toBe('MISSING_DATA')
    expect(calculatePercentage(undefined, 100).reason).toBe('MISSING_DATA')
  })

  it('percentual bruto negativo (numerador negativo): reason PERCENTAGE_BELOW_0', () => {
    const r = calculatePercentage(-10, 100)
    expect(r.reason).toBe('PERCENTAGE_BELOW_0')
    expect(r.value).toBeNull()
  })

  it('exatamente 100% é válido (limite inclusivo)', () => {
    const r = calculatePercentage(100, 100)
    expect(r.valid).toBe(true)
    expect(r.value).toBe(100)
  })

  it('exatamente 0% é válido (limite inclusivo)', () => {
    const r = calculatePercentage(0, 100)
    expect(r.valid).toBe(true)
    expect(r.value).toBe(0)
  })
})

describe('computeHookRate (3s video plays ÷ impressões)', () => {
  it('calcula a fração normal', () => {
    expect(computeHookRate(300, 1000)).toBe(30)
  })
  it('retorna null em vez de >100% quando video plays > impressões (dado inconsistente)', () => {
    expect(computeHookRate(1200, 1000)).toBeNull()
  })
  it('retorna null com impressões zero', () => {
    expect(computeHookRate(10, 0)).toBeNull()
  })
})

describe('computeHoldRate (thruplay ÷ video plays)', () => {
  it('calcula a fração normal', () => {
    expect(computeHoldRate(150, 300)).toBe(50)
  })
  it('retorna null quando thruplay > plays', () => {
    expect(computeHoldRate(400, 300)).toBeNull()
  })
})

describe('computeRetentionRate (100%-plays ÷ 3s-plays)', () => {
  it('calcula a fração normal', () => {
    expect(computeRetentionRate(30, 300)).toBe(10)
  })
  it('retorna null com base zero', () => {
    expect(computeRetentionRate(10, 0)).toBeNull()
  })
})

describe('computeConnectRate (LPV ÷ cliques ÚNICOS no link)', () => {
  it('calcula a fração normal — caso de referência real (Método Cliente Exemplo, ~74%)', () => {
    // Impressões 17.305, Reach 8.025, Link Clicks 218, LPV 162 — o valor de referência do
    // usuário (~74,31%) usa cliques ÚNICOS no link, não os 218 totais; aqui simulamos um
    // denominador de cliques únicos que reproduz a faixa esperada.
    const uniqueLinkClicks = 218
    const lpv = 162
    const rate = computeConnectRate(lpv, uniqueLinkClicks)
    expect(rate).not.toBeNull()
    expect(rate).toBeCloseTo((162 / 218) * 100, 5)
  })
  it('retorna null (não um número mentiroso) quando LPV > cliques únicos no link', () => {
    // isso é exatamente o cenário que a regra de fechamento do usuário proíbe: nunca aceitar
    // uma porcentagem derivada válida acima de 100%.
    expect(computeConnectRate(500, 100)).toBeNull()
  })
  it('retorna null sem cliques únicos no link', () => {
    expect(computeConnectRate(10, 0)).toBeNull()
  })
})
