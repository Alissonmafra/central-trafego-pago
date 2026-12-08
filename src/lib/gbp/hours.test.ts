import { describe, expect, it } from 'vitest'
import { isOpenNow } from './hours'

describe('isOpenNow', () => {
  it('retorna null sem horários cadastrados', () => {
    expect(isOpenNow(null)).toBeNull()
    expect(isOpenNow({ periods: [] })).toBeNull()
  })

  it('aberto dentro do período (terça 10h Brasília = 13h UTC)', () => {
    const hours = { periods: [{ openDay: 'TUESDAY', closeDay: 'TUESDAY', openTime: { hours: 8 }, closeTime: { hours: 18 } }] }
    const now = new Date('2026-10-27T13:00:00Z') // terça
    expect(isOpenNow(hours, now)).toBe(true)
  })

  it('fechado fora do período', () => {
    const hours = { periods: [{ openDay: 'TUESDAY', closeDay: 'TUESDAY', openTime: { hours: 8 }, closeTime: { hours: 18 } }] }
    const now = new Date('2026-10-27T23:00:00Z') // terça 20h Brasília, já fechou
    expect(isOpenNow(hours, now)).toBe(false)
  })

  it('fechado em dia sem período cadastrado', () => {
    const hours = { periods: [{ openDay: 'MONDAY', closeDay: 'MONDAY', openTime: { hours: 8 }, closeTime: { hours: 18 } }] }
    const now = new Date('2026-10-27T13:00:00Z') // terça, só segunda está cadastrada
    expect(isOpenNow(hours, now)).toBe(false)
  })

  it('período que atravessa a meia-noite conta até 24h no dia de abertura', () => {
    const hours = { periods: [{ openDay: 'FRIDAY', closeDay: 'SATURDAY', openTime: { hours: 18 }, closeTime: { hours: 2 } }] }
    const now = new Date('2026-10-23T23:30:00Z') // sexta 20h30 Brasília
    expect(isOpenNow(hours, now)).toBe(true)
  })
})
