import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { dateInAccountTz, formatDateBR, previousPeriod, resolvePreset } from './period'

/**
 * Cobertura pedida na auditoria de métricas Meta Ads de 2026-08-31: timezone explícito e
 * centralizado (nunca implícito do navegador/servidor), período "Últimos N dias" fechado em
 * ontem, datas reais resolvidas. O bug real corrigido: `.toISOString().slice(0,10)` calculado
 * com o relógio local do navegador virava o dia seguinte sempre que o horário de Brasília
 * (UTC-3) estava entre 21h00 e 23h59, porque `.toISOString()` converte pra UTC antes de truncar.
 */
describe('resolvePreset — timezone America/Sao_Paulo, imune ao horário local de quem executa', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('"hoje" não avança um dia quando o relógio do sistema está em UTC entre 00h-02h59 (21h-23h59 em Brasília)', () => {
    // 2026-08-31T23:30:00-03:00 == 2026-09-01T02:30:00Z — o bug antigo faria .toISOString()
    // devolver "2026-09-01", um dia à frente do calendário real em Brasília (ainda 31/08 às 23h30).
    vi.setSystemTime(new Date('2026-09-01T02:30:00Z'))
    const { start, end } = resolvePreset('today')
    expect(start).toBe('2026-08-31')
    expect(end).toBe('2026-08-31')
  })

  it('mesmo teste em outro horário do dia (meio da tarde em Brasília) continua correto', () => {
    // 2026-08-31T15:00:00-03:00 == 2026-08-31T18:00:00Z — fora da janela de risco, serve de
    // controle pra confirmar que o teste acima não passaria "por acaso".
    vi.setSystemTime(new Date('2026-08-31T18:00:00Z'))
    const { start, end } = resolvePreset('today')
    expect(start).toBe('2026-08-31')
    expect(end).toBe('2026-08-31')
  })

  it('"últimos 7 dias" fecha em ONTEM, não inclui hoje (dado de hoje ainda incompleto na Meta)', () => {
    vi.setSystemTime(new Date('2026-08-31T18:00:00Z')) // 15h em Brasília, 31/08
    const { start, end } = resolvePreset('last7')
    expect(end).toBe('2026-08-30') // ontem
    expect(start).toBe('2026-08-24') // 7 dias fechando em 30/08
  })

  it('"este mês" inclui hoje (mês-até-hoje, diferente de "últimos N dias" de propósito)', () => {
    vi.setSystemTime(new Date('2026-08-15T18:00:00Z'))
    const { start, end } = resolvePreset('thisMonth')
    expect(start).toBe('2026-08-01')
    expect(end).toBe('2026-08-15')
  })

  it('"mês passado" cobre o mês inteiro anterior, mesmo em janeiro (virada de ano)', () => {
    vi.setSystemTime(new Date('2026-01-15T18:00:00Z'))
    const { start, end } = resolvePreset('lastMonth')
    expect(start).toBe('2025-12-01')
    expect(end).toBe('2025-12-31')
  })
})

describe('previousPeriod', () => {
  it('período anterior tem a mesma duração e termina um dia antes do início do atual', () => {
    const prev = previousPeriod({ start: '2026-08-24', end: '2026-08-30' }) // 7 dias
    expect(prev).toEqual({ start: '2026-08-17', end: '2026-08-23' })
  })
  it('funciona pra período de 1 dia só', () => {
    const prev = previousPeriod({ start: '2026-08-30', end: '2026-08-30' })
    expect(prev).toEqual({ start: '2026-08-29', end: '2026-08-29' })
  })
})

describe('formatDateBR', () => {
  it('formata sem reconverter timezone (evita reintroduzir o mesmo bug via new Date(iso))', () => {
    expect(formatDateBR('2026-08-01')).toBe('01/08/2026')
    expect(formatDateBR('2026-12-31')).toBe('31/12/2026')
  })
})

describe('dateInAccountTz', () => {
  it('usa o dia de São Paulo, não o de UTC', () => {
    expect(dateInAccountTz(new Date('2026-09-01T02:30:00Z'))).toBe('2026-08-31')
    expect(dateInAccountTz(new Date('2026-09-01T03:00:00Z'))).toBe('2026-09-01')
  })
})
