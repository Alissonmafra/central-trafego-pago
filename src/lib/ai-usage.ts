// Resumo dos gastos com a OpenAI. Funções puras, sem rede.
export const BRL_PER_USD = 5.5
export const ART_MONTHLY_CAP_BRL = 50

export interface UsageRow {
  created_at: string
  source: string
  model: string | null
  prompt_tokens: number
  completion_tokens: number
  images: number
  cost_usd: number
}

export interface UsageTotals {
  calls: number
  promptTokens: number
  completionTokens: number
  images: number
  brl: number
}

export function totalsOf(rows: UsageRow[]): UsageTotals {
  return rows.reduce<UsageTotals>(
    (acc, r) => ({
      calls: acc.calls + 1,
      promptTokens: acc.promptTokens + (r.prompt_tokens || 0),
      completionTokens: acc.completionTokens + (r.completion_tokens || 0),
      images: acc.images + (r.images || 0),
      brl: acc.brl + (Number(r.cost_usd) || 0) * BRL_PER_USD,
    }),
    { calls: 0, promptTokens: 0, completionTokens: 0, images: 0, brl: 0 },
  )
}

// Busca de locais (US$ 0,035) + detalhes do local (US$ 0,020), uma vez por pré-análise.
export const PLACES_ANALYSIS_USD = 0.055

interface DatedCost {
  at: string
  cost_usd: number
}

export interface UsageSources {
  openai: UsageRow[]
  ranking: DatedCost[]
  trends: DatedCost[]
  images: DatedCost[]
  photos: DatedCost[]
  preAnalyses: { created_at: string }[]
  live: { created_at: string; source: string; cost_usd: number }[]
}

function fromDated(list: DatedCost[], source: string, images = 0): UsageRow[] {
  return list.map((r) => ({
    created_at: r.at,
    source,
    model: null,
    prompt_tokens: 0,
    completion_tokens: 0,
    images,
    cost_usd: r.cost_usd,
  }))
}

export function usageRowsFromSources(s: UsageSources): UsageRow[] {
  return [
    ...s.openai.filter((r) => !r.source.startsWith('GBP - Artes')),
    ...fromDated(s.ranking, 'DataForSEO - Ranking em grade'),
    ...fromDated(s.trends, 'DataForSEO - Google Trends'),
    ...fromDated(s.images, 'GBP - Artes com IA', 1),
    ...fromDated(s.photos, 'Google Places - Fotos do segmento (estimado)'),
    ...s.preAnalyses.map((r) => ({
      created_at: r.created_at,
      source: 'Google Places - Pré-análise (estimado)',
      model: null,
      prompt_tokens: 0,
      completion_tokens: 0,
      images: 0,
      cost_usd: PLACES_ANALYSIS_USD,
    })),
    ...s.live.map((r) => ({
      created_at: r.created_at,
      source: r.source,
      model: null,
      prompt_tokens: 0,
      completion_tokens: 0,
      images: 0,
      cost_usd: r.cost_usd,
    })),
  ]
}

export function monthStart(now: Date): Date {
  return new Date(now.getFullYear(), now.getMonth(), 1)
}

export function summarizeUsage(rows: UsageRow[], now: Date) {
  const start = monthStart(now).getTime()
  const month = rows.filter((r) => new Date(r.created_at).getTime() >= start)
  const bySourceMap = new Map<string, UsageRow[]>()
  for (const r of month) bySourceMap.set(r.source, [...(bySourceMap.get(r.source) ?? []), r])
  const bySource = [...bySourceMap.entries()]
    .map(([source, list]) => ({ source, ...totalsOf(list) }))
    .sort((a, b) => b.brl - a.brl)
  const dailyMap = new Map<string, number>()
  for (const r of month) {
    const d = new Date(r.created_at)
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    dailyMap.set(key, (dailyMap.get(key) ?? 0) + (Number(r.cost_usd) || 0) * BRL_PER_USD)
  }
  const daily = [...dailyMap.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, value]) => ({ date, value: Math.round(value * 100) / 100 }))
  const artsMonthBrl = month.filter((r) => r.source.startsWith('GBP - Artes')).reduce((a, r) => a + (Number(r.cost_usd) || 0) * BRL_PER_USD, 0)
  return {
    month: totalsOf(month),
    total: totalsOf(rows),
    bySource,
    daily,
    artsMonthBrl: Math.round(artsMonthBrl * 100) / 100,
    artsCapBrl: ART_MONTHLY_CAP_BRL,
  }
}
