import { describe, expect, it } from 'vitest'
import { keywordStats, keywordsOverview, type KeywordRow } from './palavras'

const kw = (keyword: string, month: string, impressions: number): KeywordRow => ({ keyword, month, impressions })

describe('visão geral', () => {
  it('palavras únicas, total de buscas e média por palavra', () => {
    const rows = [kw('hotel', '2026-01', 10), kw('hotel', '2026-02', 20), kw('apart', '2026-02', 30)]
    const o = keywordsOverview(rows)
    expect(o.uniqueKeywords).toBe(2)
    expect(o.totalSearches).toBe(60)
    expect(o.averagePerKeyword).toBe(30)
  })
  it('mês de pico (mais palavras) e mês mais fraco', () => {
    const rows = [kw('a', '2026-01', 1), kw('b', '2026-01', 1), kw('a', '2026-02', 1)]
    const o = keywordsOverview(rows)
    expect(o.peakMonth?.month).toBe('2026-01')
    expect(o.lowMonth?.month).toBe('2026-02')
  })
  it('sem dados não quebra', () => {
    const o = keywordsOverview([])
    expect(o.uniqueKeywords).toBe(0)
    expect(o.averagePerKeyword).toBe(0)
    expect(o.volatility).toBe(0)
    expect(o.peakMonth).toBeNull()
  })
})

describe('classificação e tendência', () => {
  it('em crescimento quando a segunda metade supera a primeira em mais de 20%', () => {
    const rows = [kw('a', '2026-01', 10), kw('a', '2026-02', 10), kw('a', '2026-03', 20), kw('a', '2026-04', 20)]
    expect(keywordStats(rows)[0].trend).toBe('crescimento')
  })
  it('em declínio quando cai mais de 20%', () => {
    const rows = [kw('a', '2026-01', 20), kw('a', '2026-02', 20), kw('a', '2026-03', 10), kw('a', '2026-04', 10)]
    expect(keywordStats(rows)[0].trend).toBe('declinio')
  })
  it('pico de cada palavra e intervalo de meses', () => {
    const rows = [kw('a', '2026-01', 5), kw('a', '2026-03', 50), kw('a', '2026-04', 7)]
    const s = keywordStats(rows)[0]
    expect(s.peak).toEqual({ value: 50, month: '2026-03' })
    expect(s.first).toBe('2026-01')
    expect(s.last).toBe('2026-04')
    expect(s.activeMonths).toBe(3)
  })
})

describe('emergentes, desaparecidas e volatilidade', () => {
  const months = ['2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06']
  it('emergente: aparece só nos últimos 3 meses', () => {
    const rows = [kw('velha', '2026-01', 5), ...months.map((m) => kw('velha', m, 1)), kw('nova', '2026-05', 9), kw('nova', '2026-06', 4)]
    const o = keywordsOverview(rows)
    expect(o.emerging).toEqual(['nova'])
  })
  it('desaparecida: apareceu antes e não aparece nos últimos 3 meses', () => {
    const rows = [kw('sumiu', '2026-01', 5), kw('sumiu', '2026-02', 5), kw('ativa', '2026-04', 1), kw('ativa', '2026-06', 1)]
    const o = keywordsOverview(rows)
    expect(o.disappeared).toContain('sumiu')
  })
  it('volatilidade = (emergentes + desaparecidas) ÷ total × 100', () => {
    const rows = [kw('a', '2026-01', 1), kw('b', '2026-01', 1), kw('c', '2026-06', 1), kw('d', '2026-06', 1)]
    const o = keywordsOverview(rows)
    // a e b desapareceram (não aparecem em 04–06), c e d são emergentes (aparecem só nos últimos 3 meses)
    expect(o.emerging.sort()).toEqual(['c', 'd'])
    expect(o.disappeared.sort()).toEqual(['a', 'b'])
    expect(o.volatility).toBe(100)
  })
})

describe('top 10', () => {
  it('ordena por total de buscas e limita a 10', () => {
    const rows = Array.from({ length: 12 }, (_, i) => kw(`p${i}`, '2026-01', i + 1))
    const top = keywordsOverview(rows).top10
    expect(top).toHaveLength(10)
    expect(top[0].keyword).toBe('p11')
  })
})
