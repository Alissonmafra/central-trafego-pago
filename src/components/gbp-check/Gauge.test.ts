import { describe, expect, it } from 'vitest'
import { gaugeAngle } from './gauge-math'

describe('gaugeAngle', () => {
  it('nota 0 aponta para a esquerda e nota 100 para a direita', () => {
    expect(gaugeAngle(0)).toBe(-180)
    expect(gaugeAngle(100)).toBe(0)
  })

  it('nota 50 aponta para o topo', () => {
    expect(gaugeAngle(50)).toBe(-90)
  })

  it('nota 68 fica dentro do arco, acima da linha do centro', () => {
    const a = gaugeAngle(68)
    expect(a).toBeLessThan(0)
    expect(a).toBeGreaterThan(-180)
  })

  it('limita valores fora de 0 a 100', () => {
    expect(gaugeAngle(-20)).toBe(-180)
    expect(gaugeAngle(140)).toBe(0)
  })
})
