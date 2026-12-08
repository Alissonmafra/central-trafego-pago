import { describe, expect, it } from 'vitest'
import { aggregateByEntity, type ReachOverride } from './aggregate'

interface Row {
  spend: number
  impressions: number
  clicks: number
  results: number
  link_clicks: number
  unique_link_clicks: number
  reach: number
  landing_page_views: number
}

function row(overrides: Partial<Row>): Row {
  return {
    spend: 0,
    impressions: 0,
    clicks: 0,
    results: 0,
    link_clicks: 0,
    unique_link_clicks: 0,
    reach: 0,
    landing_page_views: 0,
    ...overrides,
  }
}

/**
 * Cobertura pedida na auditoria de métricas Meta Ads de 2026-08-31: reach/unique_link_clicks
 * nunca somados como se fossem o valor real do período — só spend/impressions/clicks/results são
 * legitimamente aditivos dia a dia. Sem `reachCache`, o fallback de soma diária é uma aproximação
 * documentada (não o bug em si); COM o cache, o valor real do período deve substituir a soma.
 */
describe('aggregateByEntity — métricas aditivas somam normalmente entre dias', () => {
  it('spend/impressions/clicks/results somam corretamente entre dias da mesma entidade', () => {
    const rows = [
      row({ spend: 100, impressions: 1000, clicks: 50, results: 5 }),
      row({ spend: 150, impressions: 1500, clicks: 60, results: 7 }),
    ]
    const [entity] = aggregateByEntity(rows, () => 1, () => 'Campanha X')
    expect(entity.spend).toBe(250)
    expect(entity.impressions).toBe(2500)
    expect(entity.clicks).toBe(110)
    expect(entity.results).toBe(12)
  })
})

describe('aggregateByEntity — reach/frequência sem cache (fallback documentado)', () => {
  it('sem reachCache, soma o reach diário como aproximação (comportamento conhecido, não o valor real)', () => {
    const rows = [
      row({ spend: 10, impressions: 1000, reach: 800 }),
      row({ spend: 10, impressions: 1000, reach: 900 }),
    ]
    const [entity] = aggregateByEntity(rows, () => 1, () => 'Campanha X')
    // fallback = soma diária = 1700 (aproximação, pode superestimar por overlap de pessoas entre dias)
    expect(entity.reach).toBe(1700)
    expect(entity.frequency).toBeCloseTo(2000 / 1700, 5)
  })
})

describe('aggregateByEntity — reach/frequência COM cache (valor real do período, nunca somado)', () => {
  it('usa o reach real do cache em vez da soma diária quando reachCache cobre a entidade', () => {
    const rows = [
      row({ spend: 10, impressions: 1000, reach: 800 }),
      row({ spend: 10, impressions: 1000, reach: 900 }),
    ]
    // reach real do período (ex: vindo de time_range sem time_increment direto da Meta) é MENOR
    // que a soma diária ingênua (800+900=1700) porque a mesma pessoa é alcançada em mais de um dia.
    const reachCache = new Map<string | number, ReachOverride>([[1, { reach: 1500, uniqueLinkClicks: 300 }]])
    const [entity] = aggregateByEntity(rows, () => 1, () => 'Campanha X', undefined, reachCache)
    expect(entity.reach).toBe(1500)
    expect(entity.frequency).toBeCloseTo(2000 / 1500, 5)
    expect(entity.uniqueLinkClicks).toBe(300)
  })

  it('entidade fora do cache continua caindo no fallback de soma diária (cache parcial não quebra o resto)', () => {
    const rows = [row({ spend: 10, impressions: 1000, reach: 800 })]
    const reachCache = new Map<string | number, ReachOverride>([[999, { reach: 1500, uniqueLinkClicks: 300 }]])
    const [entity] = aggregateByEntity(rows, () => 1, () => 'Campanha X', undefined, reachCache)
    expect(entity.reach).toBe(800) // não achou a chave 1 no cache, cai no fallback
  })
})

describe('aggregateByEntity — Connect Rate nunca inventa valor acima de 100%', () => {
  it('retorna landingPageViewRate null (não um número >100%) quando LPV > cliques únicos no link do cache', () => {
    const rows = [row({ spend: 10, impressions: 1000, landing_page_views: 500 })]
    const reachCache = new Map<string | number, ReachOverride>([[1, { reach: 1000, uniqueLinkClicks: 100 }]])
    const [entity] = aggregateByEntity(rows, () => 1, () => 'Campanha X', undefined, reachCache)
    expect(entity.landingPageViewRate).toBeNull()
    expect(entity.landingPageViewRateReason).toBe('PERCENTAGE_ABOVE_100')
  })

  it('calcula normalmente quando os cliques únicos cobrem as LPVs', () => {
    const rows = [row({ spend: 10, impressions: 1000, landing_page_views: 162 })]
    const reachCache = new Map<string | number, ReachOverride>([[1, { reach: 1000, uniqueLinkClicks: 218 }]])
    const [entity] = aggregateByEntity(rows, () => 1, () => 'Campanha X', undefined, reachCache)
    expect(entity.landingPageViewRate).toBeCloseTo((162 / 218) * 100, 5)
    expect(entity.landingPageViewRateReason).toBeNull()
  })
})

describe('aggregateByEntity — filtra entidades sem gasto no período', () => {
  it('entidade com spend 0 não aparece no resultado', () => {
    const rows = [row({ spend: 0, impressions: 100 })]
    const result = aggregateByEntity(rows, () => 1, () => 'Campanha sem gasto')
    expect(result).toHaveLength(0)
  })
})
