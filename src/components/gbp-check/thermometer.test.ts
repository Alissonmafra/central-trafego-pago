import { describe, expect, it } from 'vitest'
import { displayValue, idealText, parseValue, thermometerPosition } from './thermometer'

describe('termômetro dos critérios', () => {
  it('lê o número do valor salvo', () => {
    expect(parseValue('47%')).toBe(47)
    expect(parseValue('4,84')).toBe(4.84)
    expect(parseValue('138 dias atrás')).toBe(138)
    expect(parseValue('preenchido')).toBeNull()
  })
  it('ponteiro anda dentro da faixa conforme o valor real', () => {
    const a = thermometerPosition('reviews_with_comment', 50, '47%')
    const b = thermometerPosition('reviews_with_comment', 50, '65%')
    expect(a).toBeGreaterThan(33.4)
    expect(a).toBeLessThan(b)
    expect(b).toBeLessThan(80.1)
  })
  it('dias desde a última postagem: mais dias, ponteiro mais à esquerda', () => {
    expect(thermometerPosition('last_post', 0, '138 dias atrás')).toBeLessThan(thermometerPosition('last_post', 0, '70 dias atrás'))
    expect(thermometerPosition('last_post', 100, '4 dias atrás')).toBeGreaterThan(80.1)
  })
  it('nunca sai da faixa do status (limites por nicho)', () => {
    const p = thermometerPosition('last_post', 50, '20 dias atrás')
    expect(p).toBeGreaterThan(33.4)
    expect(p).toBeLessThan(80.1)
  })
  it('sem número ou regra conhecida, fica no meio da faixa', () => {
    expect(thermometerPosition('phone', 100, 'preenchido')).toBe(90)
    expect(thermometerPosition('last_post_days', 0, null)).toBe(16)
  })
  it('textos mostrados', () => {
    expect(displayValue('138 dias atrás')).toBe('138 dias')
    expect(displayValue('preenchido')).toBe('Preenchido')
    expect(displayValue('—')).toBeNull()
    expect(idealText('70%+ (50% a partir de 40%)')).toBe('70%+')
  })
})
