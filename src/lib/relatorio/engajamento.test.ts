import { describe, expect, it } from 'vitest'
import { engagementOverview } from './engajamento'
import type { DailyRow } from './metricas'

const row = (date: string, over: Partial<DailyRow> = {}): DailyRow => ({
  date,
  impressions_desktop_maps: 0, impressions_desktop_search: 0, impressions_mobile_maps: 0, impressions_mobile_search: 0,
  conversations: 0, direction_requests: 0, call_clicks: 0, website_clicks: 0, bookings: 0, food_orders: 0,
  ...over,
})

describe('visão geral de interações', () => {
  it('total e % de cada tipo', () => {
    const o = engagementOverview([row('2026-09-01', { call_clicks: 67, direction_requests: 32, website_clicks: 1 })])
    expect(o.total).toBe(100)
    expect(o.shares.call_clicks).toBe(67)
    expect(o.shares.direction_requests).toBe(32)
    expect(o.shares.website_clicks).toBe(1)
  })
  it('sem interações: percentuais zero, sem divisão por zero', () => {
    const o = engagementOverview([row('2026-09-01')])
    expect(o.total).toBe(0)
    expect(o.shares.call_clicks).toBe(0)
  })
})

describe('evolução mensal por tipo', () => {
  it('média, máximo e mínimo por mês', () => {
    const rows = [
      row('2026-01-05', { call_clicks: 10 }),
      row('2026-01-20', { call_clicks: 10 }),
      row('2026-02-05', { call_clicks: 30 }),
    ]
    const o = engagementOverview(rows)
    expect(o.perType.call_clicks).toEqual({ average: 25, max: 30, min: 20 })
  })
  it('variação mês a mês contra o mês anterior', () => {
    const o = engagementOverview([row('2026-01-05', { call_clicks: 10 }), row('2026-02-05', { call_clicks: 15 })])
    expect(o.growth[0].values.call_clicks.variation).toBeNull()
    expect(o.growth[1].values.call_clicks.variation).toBe(50)
  })
  it('com menos de 2 meses, crescimento fica insuficiente', () => {
    expect(engagementOverview([row('2026-01-05', { call_clicks: 1 })]).insufficientGrowth).toBe(true)
    expect(engagementOverview([row('2026-01-05', { call_clicks: 1 }), row('2026-02-05', { call_clicks: 1 })]).insufficientGrowth).toBe(false)
  })
})

describe('padrões semanais', () => {
  it('interações por dia da semana, ordenado do mais forte', () => {
    // 2026-09-05 é sábado; 2026-09-07 é segunda
    const o = engagementOverview([row('2026-09-05', { call_clicks: 9 }), row('2026-09-07', { call_clicks: 4 })])
    expect(o.rankedWeekdays[0]).toEqual({ name: 'Sáb', total: 9 })
    expect(o.rankedWeekdays[1]).toEqual({ name: 'Seg', total: 4 })
  })
})
