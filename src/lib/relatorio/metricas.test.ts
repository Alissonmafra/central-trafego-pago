import { describe, expect, it } from 'vitest'
import { metricsOverview, type DailyRow } from './metricas'

const day = (date: string, over: Partial<DailyRow> = {}): DailyRow => ({
  date,
  impressions_desktop_maps: 0, impressions_desktop_search: 0, impressions_mobile_maps: 0, impressions_mobile_search: 0,
  conversations: 0, direction_requests: 0, call_clicks: 0, website_clicks: 0, bookings: 0, food_orders: 0,
  ...over,
})

describe('métricas gerais', () => {
  it('visualizações, interações e taxa de interesse', () => {
    const rows = [
      day('2026-09-01', { impressions_mobile_search: 60, impressions_desktop_maps: 40, call_clicks: 5, direction_requests: 5 }),
      day('2026-09-02', { impressions_mobile_maps: 100, website_clicks: 10 }),
    ]
    const o = metricsOverview(rows)
    expect(o.views).toBe(200)
    expect(o.interactions).toBe(20)
    expect(o.rate).toBe(10)
  })
  it('percentual mobile e desktop', () => {
    const o = metricsOverview([day('2026-09-01', { impressions_mobile_search: 75, impressions_desktop_search: 25 })])
    expect(o.mobilePct).toBe(75)
    expect(o.desktopPct).toBe(25)
  })
  it('ação mais popular e principal fonte', () => {
    const o = metricsOverview([day('2026-09-01', { impressions_desktop_search: 10, call_clicks: 3, website_clicks: 9, impressions_mobile_maps: 50 })])
    expect(o.topAction).toBe('Cliques no site')
    expect(o.mainSource).toBe('Google Maps')
  })
  it('sem dados não quebra', () => {
    const o = metricsOverview([])
    expect(o.views).toBe(0)
    expect(o.rate).toBe(0)
    expect(o.mobilePct).toBeNull()
    expect(o.topAction).toBeNull()
    expect(o.mainSource).toBeNull()
  })
  it('dia da semana mais ativo pela soma de visualizações', () => {
    // 2026-09-05 é sábado; 2026-09-07 é segunda
    const o = metricsOverview([day('2026-09-05', { impressions_mobile_search: 50 }), day('2026-09-07', { impressions_mobile_search: 10 })])
    expect(o.topDay).toBe('SÁB')
    expect(o.weekdays[0]).toEqual({ name: 'SÁB', views: 50 })
  })
})

describe('funil e engajamento', () => {
  it('funil: de cada 100 visualizações, quantas interagem', () => {
    const o = metricsOverview([day('2026-09-01', { impressions_mobile_search: 200, call_clicks: 10 })])
    expect(o.funnel).toEqual({ perHundred: 5, noInteraction: 95 })
  })
  it('pontuação de engajamento com os cálculos da seção 3.3', () => {
    const rows = [
      day('2026-01-01', { impressions_mobile_search: 1000, call_clicks: 60, direction_requests: 60, website_clicks: 60, conversations: 60 }),
      day('2026-02-01', { impressions_mobile_search: 1000, call_clicks: 60, direction_requests: 60, website_clicks: 60, conversations: 60 }),
    ]
    const o = metricsOverview(rows)
    expect(o.rate).toBe(24)
    expect(o.engagement.parts.conversion).toBe(40)
    expect(o.engagement.parts.diversity).toBe(20)
    expect(o.engagement.label).toBe('Excelente')
  })
})

describe('tendências', () => {
  it('média móvel de 3 meses das visualizações', () => {
    const rows = [
      day('2026-01-01', { impressions_mobile_search: 100 }),
      day('2026-02-01', { impressions_mobile_search: 200 }),
      day('2026-03-01', { impressions_mobile_search: 300 }),
    ]
    expect(metricsOverview(rows).movingAverage).toEqual([100, 150, 200])
  })
})
