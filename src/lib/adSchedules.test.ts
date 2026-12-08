import { describe, expect, it } from 'vitest'
import { adsManagerUrl, needsAttention, timeLeft } from './adSchedules'

const now = new Date('2026-11-24T17:00:00-03:00')
describe('timeLeft', () => {
  it('mostra dias e horas, só horas, minutos e passado', () => {
    expect(timeLeft('2026-11-26T19:05:00-03:00', now)).toBe('em 2 dias e 2 h')
    expect(timeLeft('2026-12-10T19:00:00-03:00', now)).toBe('em 16 dias')
    expect(timeLeft('2026-11-24T22:30:00-03:00', now)).toBe('em 5 h')
    expect(timeLeft('2026-11-24T17:20:00-03:00', now)).toBe('em 20 min')
    expect(timeLeft('2026-11-23T09:00:00-03:00', now)).toBe('há 1 dia')
  })
})
describe('needsAttention', () => {
  const s = (situacao: never, dias: number, tem_substituto = false) => ({ situacao, dias, tem_substituto })
  it('avisa até 3 dias e encerrado recente sem substituto', () => {
    expect(needsAttention(s('ate_3d' as never, 2))).toBe(true)
    expect(needsAttention(s('ate_24h' as never, 0.5))).toBe(true)
    expect(needsAttention(s('encerrado' as never, -1))).toBe(true)
    expect(needsAttention(s('encerrado' as never, -1, true))).toBe(false)
    expect(needsAttention(s('encerrado' as never, -5))).toBe(false)
    expect(needsAttention(s('no_prazo' as never, 20))).toBe(false)
  })
})
it('abre a edição do conjunto certo', () => {
  expect(adsManagerUrl({ plataforma: 'meta', nivel: 'conjunto', meta_id: '12', meta_account_id: '34' })).toContain('adsets/edit?act=34&selected_adset_ids=12')
})
