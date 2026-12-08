import { describe, expect, it } from 'vitest'
import {
  addDaysIso,
  aggregateMetrics,
  average,
  comparePeriodTotals,
  compareMetrics,
  impressionDonutSlices,
  impressionTotals,
  interactionDonutSlices,
  interactionTotals,
  interactionsByWeekday,
  interactionsByWeekdayByType,
  lastNDaysRange,
  monthStartIso,
  monthToDateRange,
  previousRange,
  sameRangeLastYear,
  weekStartIso,
  type MetricDay,
} from './insights'

const ROWS: MetricDay[] = [
  { date: '2026-09-27', impressions_desktop_maps: 1, impressions_desktop_search: 2, impressions_mobile_maps: 3, impressions_mobile_search: 4, call_clicks: 1, direction_requests: 2, website_clicks: 3, conversations: 0 },
  { date: '2026-09-28', impressions_desktop_maps: 10, impressions_desktop_search: 0, impressions_mobile_maps: 0, impressions_mobile_search: 5, call_clicks: 0, direction_requests: 1, website_clicks: 0, conversations: 2 },
]

describe('insights', () => {
  it('soma impressões por canal e no total', () => {
    const t = impressionTotals(ROWS)
    expect(t.total).toBe(25)
    expect(t.search).toBe(11)
    expect(t.maps).toBe(14)
  })

  it('soma interações', () => {
    expect(interactionTotals(ROWS)).toEqual({ calls: 1, directions: 3, website: 3, conversations: 2 })
  })

  it('agrupa interações por dia da semana, começando no domingo', () => {
    const w = interactionsByWeekday(ROWS)
    expect(w[0]).toBe(6) // 2026-09-27 é domingo
    expect(w[1]).toBe(3) // 2026-09-28 é segunda
  })
})

describe('compareMetrics', () => {
  it('calcula diferença e porcentagem contra o período anterior', () => {
    const r = compareMetrics({ total: 120, calls: 10 }, { total: 100, calls: 0 }, { total: 'Impressões', calls: 'Ligações' })
    expect(r[0]).toEqual({ label: 'Impressões', current: 120, previous: 100, diff: 20, percent: 20 })
    expect(r[1].percent).toBeNull()
  })
})

describe('weekStartIso / monthStartIso', () => {
  it('acha a segunda-feira da semana, inclusive quando a data é domingo', () => {
    expect(weekStartIso('2026-09-28')).toBe('2026-09-28') // segunda
    expect(weekStartIso('2026-10-04')).toBe('2026-09-28') // domingo da mesma semana
    expect(weekStartIso('2026-10-01')).toBe('2026-09-28') // quinta da mesma semana
  })
  it('acha o primeiro dia do mês', () => {
    expect(monthStartIso('2026-02-28')).toBe('2026-02-01')
  })
})

describe('aggregateMetrics', () => {
  const day = (date: string, v: number): MetricDay => ({
    date, impressions_desktop_maps: v, impressions_desktop_search: 0, impressions_mobile_maps: 0, impressions_mobile_search: 0,
    call_clicks: 0, direction_requests: 0, website_clicks: 0, conversations: 0,
  })

  it('não altera a agregação diária', () => {
    const rows = [day('2026-09-28', 1), day('2026-09-27', 2)]
    expect(aggregateMetrics(rows, 'day').map((r) => r.date)).toEqual(['2026-09-27', '2026-09-28'])
  })

  it('agrupa por semana sem perder dias na borda (domingo fica na semana anterior)', () => {
    // 27/09 (dom) pertence à semana de 21/09; 28/09 (seg) abre a semana seguinte
    const rows = [day('2026-09-27', 5), day('2026-09-28', 7), day('2026-10-02', 3)]
    const weeks = aggregateMetrics(rows, 'week')
    expect(weeks).toHaveLength(2)
    expect(weeks[0]).toMatchObject({ date: '2026-09-21', impressions_desktop_maps: 5 })
    expect(weeks[1]).toMatchObject({ date: '2026-09-28', impressions_desktop_maps: 10 })
  })

  it('agrupa por mês sem perder dias na virada (31 e 1 ficam em meses diferentes)', () => {
    const rows = [day('2026-01-31', 4), day('2026-02-01', 6), day('2026-02-02', 1)]
    const months = aggregateMetrics(rows, 'month')
    expect(months).toEqual([
      expect.objectContaining({ date: '2026-01-01', impressions_desktop_maps: 4 }),
      expect.objectContaining({ date: '2026-02-01', impressions_desktop_maps: 7 }),
    ])
  })
})

describe('average', () => {
  it('calcula a média simples e devolve 0 para lista vazia', () => {
    expect(average([1, 2, 3])).toBe(2)
    expect(average([])).toBe(0)
  })
})

describe('interactionsByWeekdayByType', () => {
  it('começa na segunda e termina no domingo, somando por tipo', () => {
    const rows: MetricDay[] = [
      { date: '2026-09-28', impressions_desktop_maps: 0, impressions_desktop_search: 0, impressions_mobile_maps: 0, impressions_mobile_search: 0, call_clicks: 5, direction_requests: 1, website_clicks: 0, conversations: 0 }, // segunda
      { date: '2026-10-04', impressions_desktop_maps: 0, impressions_desktop_search: 0, impressions_mobile_maps: 0, impressions_mobile_search: 0, call_clicks: 0, direction_requests: 0, website_clicks: 9, conversations: 0 }, // domingo
    ]
    const w = interactionsByWeekdayByType(rows)
    expect(w.map((r) => r.day)).toEqual(['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'])
    expect(w[0]).toEqual({ day: 'Segunda', calls: 5, directions: 1, website: 0 })
    expect(w[6]).toEqual({ day: 'Domingo', calls: 0, directions: 0, website: 9 })
  })
})

describe('períodos do comparativo', () => {
  it('últimos N dias', () => {
    expect(lastNDaysRange('2026-10-24', 30)).toEqual({ start: '2026-09-25', end: '2026-10-24' })
  })
  it('período anterior de mesma duração', () => {
    expect(previousRange({ start: '2026-09-25', end: '2026-10-24' })).toEqual({ start: '2026-08-26', end: '2026-09-24' })
    expect(previousRange({ start: '2026-10-01', end: '2026-10-01' })).toEqual({ start: '2026-09-30', end: '2026-09-30' })
  })
  it('mesmo intervalo um ano antes', () => {
    expect(sameRangeLastYear({ start: '2026-10-01', end: '2026-10-24' })).toEqual({ start: '2025-10-01', end: '2025-10-24' })
  })
  it('mês até a data', () => {
    expect(monthToDateRange('2026-10-24')).toEqual({ start: '2026-10-01', end: '2026-10-24' })
  })
  it('addDaysIso soma e subtrai dias cruzando mês', () => {
    expect(addDaysIso('2026-10-01', -1)).toBe('2026-09-30')
    expect(addDaysIso('2026-09-30', 1)).toBe('2026-10-01')
  })
})

describe('comparePeriodTotals', () => {
  const mk = (date: string, overrides: Partial<MetricDay> = {}): MetricDay => ({
    date, impressions_desktop_maps: 0, impressions_desktop_search: 0, impressions_mobile_maps: 0, impressions_mobile_search: 0,
    call_clicks: 0, direction_requests: 0, website_clicks: 0, conversations: 0, ...overrides,
  })

  it('calcula variação em 2 casas e mostra "—" quando o período anterior é zero', () => {
    const cur = [mk('2026-09-01', { call_clicks: 15 })]
    const prev = [mk('2026-08-01', { call_clicks: 10 })]
    const cards = comparePeriodTotals(cur, prev)
    const calls = cards.find((c) => c.key === 'calls')!
    expect(calls.current).toBe(15)
    expect(calls.previous).toBe(10)
    expect(calls.diff).toBe(5)
    expect(calls.percent).toBe(50)

    const website = cards.find((c) => c.key === 'website')!
    expect(website.percent).toBeNull()
  })

  it('esconde mensagens/reservas/pedidos quando zerados nos dois períodos, mostra quando algum tem valor', () => {
    const cur = [mk('2026-09-01')]
    const prev = [mk('2026-08-01')]
    expect(comparePeriodTotals(cur, prev).some((c) => c.key === 'conversations')).toBe(false)
    const cur2 = [mk('2026-09-01', { conversations: 3 })]
    expect(comparePeriodTotals(cur2, prev).some((c) => c.key === 'conversations')).toBe(true)
  })

  it('percentual com 2 casas decimais exatas', () => {
    const cur = [mk('2026-09-01', { call_clicks: 7 })]
    const prev = [mk('2026-08-01', { call_clicks: 3 })]
    const calls = comparePeriodTotals(cur, prev).find((c) => c.key === 'calls')!
    expect(calls.percent).toBe(133.33)
  })
})

describe('donut slices', () => {
  it('impressões sempre traz as 4 fatias, mesmo zeradas', () => {
    const slices = impressionDonutSlices([])
    expect(slices).toHaveLength(4)
    expect(slices.every((s) => s.value === 0)).toBe(true)
  })

  it('interações esconde mensagens/reservas/pedidos quando zerados e mostra quando > 0', () => {
    const base: MetricDay = { date: '2026-09-28', impressions_desktop_maps: 0, impressions_desktop_search: 0, impressions_mobile_maps: 0, impressions_mobile_search: 0, call_clicks: 1, direction_requests: 1, website_clicks: 1, conversations: 0 }
    expect(interactionDonutSlices([base])).toHaveLength(3)
    expect(interactionDonutSlices([{ ...base, conversations: 2 }])).toHaveLength(4)
    expect(interactionDonutSlices([{ ...base, bookings: 1, food_orders: 1 }])).toHaveLength(5)
  })
})
