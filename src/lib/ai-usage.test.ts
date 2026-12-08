import { describe, expect, it } from 'vitest'
import { BRL_PER_USD, summarizeUsage, usageRowsFromSources, type UsageRow } from './ai-usage'

const NOW = new Date(2026, 9, 15, 12, 0, 0)
const row = (over: Partial<UsageRow>): UsageRow => ({
  created_at: new Date(2026, 9, 10, 9, 0, 0).toISOString(),
  source: 'GBP - Executor de IA',
  model: 'gpt-4o',
  prompt_tokens: 1000,
  completion_tokens: 200,
  images: 0,
  cost_usd: 0.01,
  ...over,
})

describe('summarizeUsage', () => {
  it('soma tokens e converte o custo para reais', () => {
    const s = summarizeUsage([row({})], NOW)
    expect(s.month.calls).toBe(1)
    expect(s.month.promptTokens).toBe(1000)
    expect(s.month.brl).toBeCloseTo(0.01 * BRL_PER_USD, 6)
  })

  it('separa o mês atual do total histórico', () => {
    const s = summarizeUsage([row({}), row({ created_at: new Date(2026, 8, 20).toISOString() })], NOW)
    expect(s.month.calls).toBe(1)
    expect(s.total.calls).toBe(2)
  })

  it('agrupa por tela e ordena pelo maior gasto', () => {
    const s = summarizeUsage([row({ source: 'A', cost_usd: 0.01 }), row({ source: 'B', cost_usd: 0.05 })], NOW)
    expect(s.bySource.map((x) => x.source)).toEqual(['B', 'A'])
  })

  it('soma as artes do mês contra o teto', () => {
    const s = summarizeUsage([row({ source: 'GBP - Artes com IA', images: 1, cost_usd: 0.04 })], NOW)
    expect(s.artsMonthBrl).toBeCloseTo(0.04 * BRL_PER_USD, 2)
    expect(s.artsCapBrl).toBe(50)
  })

  it('sem dados não quebra', () => {
    const s = summarizeUsage([], NOW)
    expect(s.month.calls).toBe(0)
    expect(s.daily).toEqual([])
  })
})

describe('usageRowsFromSources', () => {
  it('une OpenAI, DataForSEO, imagens, fotos, pré-análises e buscas ao vivo', () => {
    const at = new Date(2026, 9, 10, 9, 0, 0).toISOString()
    const rows = usageRowsFromSources({
      openai: [row({})],
      ranking: [{ at, cost_usd: 0.002 }],
      trends: [{ at, cost_usd: 0.011 }],
      images: [{ at, cost_usd: 0.04 }],
      photos: [{ at, cost_usd: 0.007 }],
      preAnalyses: [{ created_at: at }],
      live: [{ created_at: at, source: 'Google Places - Busca ao vivo (estimado)', cost_usd: 0.035 }],
    })
    expect(rows).toHaveLength(7)
    const s = summarizeUsage(rows, NOW)
    expect(s.bySource.map((r) => r.source)).toContain('DataForSEO - Ranking em grade')
    expect(s.artsMonthBrl).toBeCloseTo(0.04 * BRL_PER_USD, 6)
    expect(s.month.brl).toBeCloseTo((0.01 + 0.002 + 0.011 + 0.04 + 0.007 + 0.055 + 0.035) * BRL_PER_USD, 6)
  })
})
