import { describe, expect, it } from 'vitest'
import { budgetLostShareByCampaign, classifyKeywordStatus, cpaRisePriority, noConversionPriority } from './diagnosis'

const row = (campaign_id: number, impressions: number, lost: number | null, type = 'SEARCH') => ({
  campaign_id,
  impressions,
  advertising_channel_type: type,
  search_budget_lost_top_impression_share: lost,
})

describe('budgetLostShareByCampaign', () => {
  it('pondera por impressão e ignora campanhas que não são Search ou sem impressão', () => {
    const map = budgetLostShareByCampaign([row(1, 100, 10), row(1, 300, 30), row(2, 50, 90, 'DISPLAY'), row(3, 0, 50)])
    expect([...map]).toEqual([[1, 25]])
  })

  it('permite classificar a palavra-chave como Escalar', () => {
    const share = budgetLostShareByCampaign([row(1, 100, 25)]).get(1) ?? null
    const base = { clicks: 100, conversions: 10, spend: 100, costPerConversion: 10, accountAvgCostPerConversion: 20 }
    expect(classifyKeywordStatus({ ...base, campaignBudgetLostShare: share })).toBe('ESCALAR')
    expect(classifyKeywordStatus({ ...base, campaignBudgetLostShare: null })).toBe('MANTER')
  })
})

describe('limiares dos alertas', () => {
  it('gasto sem conversão só é urgente com R$ 100 e 2x o custo normal', () => {
    expect(noConversionPriority(25, null)).toBeNull()
    expect(noConversionPriority(60, 20)).toBe('atencao')
    expect(noConversionPriority(120, 20)).toBe('urgente')
    expect(noConversionPriority(120, 90)).toBe('atencao')
  })
  it('alta de custo pede volume', () => {
    expect(cpaRisePriority(80, 300, 2)).toBeNull()
    expect(cpaRisePriority(40, 300, 10)).toBe('atencao')
    expect(cpaRisePriority(120, 300, 10)).toBe('urgente')
  })
})
