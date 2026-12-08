import { describe, expect, it } from 'vitest'
import { filterByPeriod, reviewsOverview, type ReviewRow } from './avaliacoes'

const NOW = new Date(2026, 9, 15)
const r = (rating: number | null, date: string, reply = false, text: string | null = 'ótimo'): ReviewRow => ({ rating, text, date, reply })

describe('visão geral das avaliações', () => {
  it('conta positivas, neutras e negativas e calcula o ISR', () => {
    const rows = [r(5, '2026-09-10'), r(4, '2026-09-11'), r(3, '2026-09-12'), r(1, '2026-09-13')]
    const o = reviewsOverview(rows, NOW)
    expect(o.sentiments).toEqual({ positivas: 2, neutras: 1, negativas: 1 })
    expect(o.isr).toBe(25)
  })
  it('taxa de resposta e taxa de comentário em %', () => {
    const rows = [r(5, '2026-09-10', true), r(5, '2026-09-11', false, null), r(4, '2026-09-12', false, '  ')]
    const o = reviewsOverview(rows, NOW)
    expect(o.replyRate).toBe(33.3)
    expect(o.commentRate).toBe(33.3)
  })
  it('média e cor da nota', () => {
    const o = reviewsOverview([r(5, '2026-09-10'), r(4, '2026-09-11')], NOW)
    expect(o.average).toBe(4.5)
    expect(o.averageColor).toBe('verde-escuro')
  })
  it('sem avaliações não quebra', () => {
    const o = reviewsOverview([], NOW)
    expect(o.total).toBe(0)
    expect(o.average).toBeNull()
    expect(o.isr).toBeNull()
    expect(o.replyRate).toBeNull()
    expect(o.stalled).toBe(false)
  })
})

describe('crescimento e meta', () => {
  it('meta mensal usa os meses com dados (do primeiro ao último)', () => {
    const rows = [r(5, '2026-01-05'), r(5, '2026-01-06'), r(5, '2026-03-05'), r(5, '2026-03-06')]
    const o = reviewsOverview(rows, new Date(2026, 3, 10))
    expect(o.goal.average).toBe(1.3)
    expect(o.goal.goal).toBe(1)
  })
  it('acumulado mês a mês', () => {
    const rows = [r(5, '2026-01-05'), r(5, '2026-01-06'), r(5, '2026-02-05')]
    expect(reviewsOverview(rows, new Date(2026, 2, 1)).cumulative).toEqual([
      { month: '2026-01', total: 2 },
      { month: '2026-02', total: 3 },
    ])
  })
  it('último mês completo é comparado com a meta', () => {
    const rows = [r(5, '2026-09-05'), r(5, '2026-09-06'), r(5, '2026-08-05')]
    const o = reviewsOverview(rows, NOW)
    expect(o.lastMonth.month).toBe('2026-09')
    expect(o.lastMonth.count).toBe(2)
  })
  it('perfil parado quando a última avaliação tem mais de 3 meses', () => {
    expect(reviewsOverview([r(5, '2026-01-05')], NOW).stalled).toBe(true)
    expect(reviewsOverview([r(5, '2026-09-05')], NOW).stalled).toBe(false)
  })
})

describe('distribuição e padrões', () => {
  it('distribuição por estrela e taxa de resposta por nota', () => {
    const rows = [r(5, '2026-09-01', true), r(5, '2026-09-02', false), r(1, '2026-09-03', true)]
    const o = reviewsOverview(rows, NOW)
    expect(o.distribution).toEqual({ 1: 1, 2: 0, 3: 0, 4: 0, 5: 2 })
    expect(o.replyByStar[5]).toBe(50)
    expect(o.replyByStar[1]).toBe(100)
  })
  it('avaliações por dia da semana (Dom a Sáb)', () => {
    // 2026-09-14 é segunda-feira
    const o = reviewsOverview([r(5, '2026-09-14'), r(5, '2026-09-15')], NOW)
    expect(o.weekdays.find((w) => w.name === 'Seg')?.count).toBe(1)
    expect(o.weekdays.find((w) => w.name === 'Ter')?.count).toBe(1)
  })
})

describe('filtro de período', () => {
  it('30 dias mantém só as avaliações recentes', () => {
    const rows = [r(5, '2026-10-01'), r(5, '2026-06-01')]
    expect(filterByPeriod(rows, '30', NOW)).toHaveLength(1)
    expect(filterByPeriod(rows, 'tudo', NOW)).toHaveLength(2)
  })
})
