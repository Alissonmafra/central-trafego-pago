import { describe, expect, it } from 'vitest'
import { periodFromParams } from './periodo'

describe('período do relatório avançado', () => {
  it('mês cheio vira o nome do mês', () => {
    expect(periodFromParams('2026-11-01', '2026-11-30')).toEqual({ from: '2026-11-01', to: '2026-11-30', label: 'Novembro/2026' })
  })
  it('outro intervalo mostra as datas', () => {
    expect(periodFromParams('2026-11-05', '2026-11-20')?.label).toBe('05/11/2026 a 20/11/2026')
  })
  it('inválido ou ausente: sem período', () => {
    expect(periodFromParams(null, '2026-11-30')).toBeNull()
    expect(periodFromParams('2026-11-30', '2026-11-01')).toBeNull()
    expect(periodFromParams('30/11/2026', '2026-12-01')).toBeNull()
  })
})
