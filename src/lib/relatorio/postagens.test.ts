import { describe, expect, it } from 'vitest'
import { postsOverview, type PostRow } from './postagens'

const NOW = new Date(2026, 9, 15)
const post = (date: string, over: Partial<PostRow> = {}): PostRow => ({ create_time: date, topic_type: 'STANDARD', summary: 'x'.repeat(150), media_url: null, cta_type: null, ...over })

describe('status e visão geral', () => {
  it('sem posts: status inativo e totais zerados', () => {
    const o = postsOverview([], NOW)
    expect(o.status).toBe('inativo')
    expect(o.total).toBe(0)
    expect(o.avgInterval).toBeNull()
    expect(o.bestSequence).toBeNull()
  })
  it('status pelo último post', () => {
    expect(postsOverview([post('2026-10-12')], NOW).status).toBe('muito_ativo')
    expect(postsOverview([post('2026-09-30')], NOW).status).toBe('ativo')
    expect(postsOverview([post('2026-08-01')], NOW).status).toBe('baixa_atividade')
  })
  it('percentuais de texto, mídia e botão de ação', () => {
    const rows = [post('2026-10-01', { media_url: 'a', cta_type: 'CALL' }), post('2026-10-02', { summary: '' })]
    const o = postsOverview(rows, NOW)
    expect(o.pctText).toBe(50)
    expect(o.pctMedia).toBe(50)
    expect(o.pctCta).toBe(50)
  })
  it('qualidade = 40×texto + 30×mídia + 30×botão', () => {
    const o = postsOverview([post('2026-10-01', { media_url: 'a', cta_type: 'CALL' })], NOW)
    expect(o.quality).toBe(100)
  })
  it('tamanho do texto por faixa', () => {
    const rows = [post('2026-10-01', { summary: 'x'.repeat(50) }), post('2026-10-02', { summary: 'x'.repeat(200) }), post('2026-10-03', { summary: 'x'.repeat(400) })]
    expect(postsOverview(rows, NOW).buckets).toEqual({ curto: 1, medio: 1, longo: 1 })
  })
})

describe('intervalo e consistência', () => {
  it('intervalo médio exige dois posts ou mais', () => {
    expect(postsOverview([post('2026-10-01')], NOW).avgInterval).toBeNull()
    expect(postsOverview([post('2026-10-01'), post('2026-10-11')], NOW).avgInterval).toBe(10)
  })
  it('consistência e lacunas acima de 7 dias', () => {
    const rows = [post('2026-10-01'), post('2026-10-04'), post('2026-10-10')]
    const o = postsOverview(rows, NOW)
    expect(o.consistency?.score).toBe(100)
    expect(o.gaps).toEqual([])
    const gapped = postsOverview([post('2026-09-01'), post('2026-09-20')], NOW)
    expect(gapped.gaps).toEqual([19])
  })
  it('melhor sequência regular (intervalos de até 7 dias)', () => {
    const rows = [post('2026-08-01'), post('2026-08-03'), post('2026-08-06'), post('2026-09-20'), post('2026-09-22')]
    expect(postsOverview(rows, NOW).bestSequence?.posts).toBe(3)
  })
})

describe('análise temporal e tipos', () => {
  it('janelas de tempo: 30, 90, 6 meses, 12 meses e mais antigos', () => {
    const rows = [post('2026-10-01'), post('2026-08-01'), post('2026-05-01'), post('2026-01-01'), post('2024-01-01')]
    const w = postsOverview(rows, NOW).windows
    expect(w).toEqual({ d30: 1, d90: 1, m6: 1, m12: 1, older: 1 })
  })
  it('tipos e botões de ação', () => {
    const rows = [post('2026-10-01', { topic_type: 'OFFER', cta_type: 'CALL' }), post('2026-10-02', { topic_type: 'EVENT' })]
    const o = postsOverview(rows, NOW)
    expect(o.types).toEqual({ Oferta: 1, Evento: 1 })
    expect(o.ctas).toEqual({ CALL: 1 })
  })
})
