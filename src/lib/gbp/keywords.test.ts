import { describe, expect, it } from 'vitest'
import { applyKeywordFilters, buildKeywordTable, changeVsPrevious, isLostKeyword, isNewKeyword } from './keywords'

const ROWS = [
  { month: '2026-08-01', keyword: 'padaria', impressions: 120, below_threshold: false },
  { month: '2026-09-01', keyword: 'padaria', impressions: 150, below_threshold: false },
  { month: '2026-09-01', keyword: 'pão', impressions: null, below_threshold: true },
  { month: '2026-08-01', keyword: 'pão', impressions: null, below_threshold: true },
]

describe('buildKeywordTable', () => {
  it('ordena meses do mais recente para o mais antigo e soma o total', () => {
    const t = buildKeywordTable(ROWS)
    expect(t.months).toEqual(['2026-09-01', '2026-08-01'])
    expect(t.rows[0]).toMatchObject({ keyword: 'padaria', total: 270 })
  })

  it('"menos de 15" vale 15 no total, sem inventar o valor exato (doc 25, §7)', () => {
    const t = buildKeywordTable(ROWS)
    const pao = t.rows.find((r) => r.keyword === 'pão')!
    expect(pao.byMonth['2026-09-01']).toEqual({ value: null, below: true })
    expect(pao.total).toBe(30)
  })

  it('exemplo do doc: <15, 17, 19, <15, <15, <15 soma 96', () => {
    const rows = [
      { month: '2026-01-01', keyword: 'x', impressions: null, below_threshold: true },
      { month: '2026-02-01', keyword: 'x', impressions: 17, below_threshold: false },
      { month: '2026-03-01', keyword: 'x', impressions: 19, below_threshold: false },
      { month: '2026-04-01', keyword: 'x', impressions: null, below_threshold: true },
      { month: '2026-05-01', keyword: 'x', impressions: null, below_threshold: true },
      { month: '2026-06-01', keyword: 'x', impressions: null, below_threshold: true },
    ]
    expect(buildKeywordTable(rows).rows[0].total).toBe(96)
  })
})

describe('changeVsPrevious', () => {
  it('calcula a variação em percentual contra o mês anterior', () => {
    const t = buildKeywordTable(ROWS)
    expect(changeVsPrevious(t.rows[0], t.months)).toBe(25)
  })

  it('"menos de 15" entra na variação como 15, não fica sem nota', () => {
    const t = buildKeywordTable(ROWS)
    const pao = t.rows.find((r) => r.keyword === 'pão')!
    expect(changeVsPrevious(pao, t.months)).toBe(0)
  })

  it('só fica null quando falta o mês por completo', () => {
    const t = buildKeywordTable(ROWS)
    expect(changeVsPrevious(t.rows[0], ['2026-09-01'])).toBeNull()
  })
})

describe('isNewKeyword / isLostKeyword', () => {
  const rows = [
    { month: '2026-07-01', keyword: 'nova', impressions: 20, below_threshold: false },
    { month: '2026-06-01', keyword: 'perdida', impressions: 30, below_threshold: false },
    { month: '2026-07-01', keyword: 'constante', impressions: 10, below_threshold: false },
    { month: '2026-06-01', keyword: 'constante', impressions: 10, below_threshold: false },
  ]
  const t = buildKeywordTable(rows) // months: 2026-07-01, 2026-06-01

  it('palavra nova: só tem dado no(s) mês(es) mais recente(s)', () => {
    const nova = t.rows.find((r) => r.keyword === 'nova')!
    expect(isNewKeyword(nova, t.months, 1)).toBe(true)
    const constante = t.rows.find((r) => r.keyword === 'constante')!
    expect(isNewKeyword(constante, t.months, 1)).toBe(false)
  })

  it('palavra perdida: tinha dado antes, não aparece no(s) mês(es) mais recente(s)', () => {
    const perdida = t.rows.find((r) => r.keyword === 'perdida')!
    expect(isLostKeyword(perdida, t.months, 1)).toBe(true)
    const constante = t.rows.find((r) => r.keyword === 'constante')!
    expect(isLostKeyword(constante, t.months, 1)).toBe(false)
  })
})

describe('applyKeywordFilters', () => {
  const rows = [
    { month: '2026-03-01', keyword: 'subindo', impressions: 30, below_threshold: false },
    { month: '2026-02-01', keyword: 'subindo', impressions: 20, below_threshold: false },
    { month: '2026-01-01', keyword: 'subindo', impressions: 10, below_threshold: false },
    { month: '2026-03-01', keyword: 'caindo', impressions: 10, below_threshold: false },
    { month: '2026-02-01', keyword: 'caindo', impressions: 20, below_threshold: false },
    { month: '2026-01-01', keyword: 'caindo', impressions: 30, below_threshold: false },
    { month: '2026-03-01', keyword: 'so-pouco', impressions: null, below_threshold: true },
  ]
  const t = buildKeywordTable(rows) // months: 03, 02, 01

  it('crescimento consecutivo', () => {
    const out = applyKeywordFilters(t.rows, t.months, { growthMonths: 3 })
    expect(out.map((r) => r.keyword)).toEqual(['subindo'])
  })

  it('queda consecutiva', () => {
    const out = applyKeywordFilters(t.rows, t.months, { declineMonths: 3 })
    expect(out.map((r) => r.keyword)).toEqual(['caindo'])
  })

  it('ignora dados insuficientes (só "<15")', () => {
    const out = applyKeywordFilters(t.rows, t.months, { ignoreInsufficient: true })
    expect(out.map((r) => r.keyword)).not.toContain('so-pouco')
  })
})
