// Indicadores do módulo Palavras-chave do Relatório Avançado. Funções puras.
import * as f from './formulas'

export interface KeywordRow {
  keyword: string
  month: string // AAAA-MM ou AAAA-MM-DD
  impressions: number
}

export interface KeywordStat {
  keyword: string
  total: number
  activeMonths: number
  peak: { value: number; month: string }
  first: string
  last: string
  trend: f.KeywordTrend | null
  isNew: boolean
  disappeared: boolean
  series: number[]
}

const ym = (m: string) => m.slice(0, 7)

// Período contínuo do primeiro ao último mês com dados, incluindo meses sem registro.
export function allMonths(rows: KeywordRow[]): string[] {
  const set = [...new Set(rows.map((r) => ym(r.month)))].sort()
  if (set.length === 0) return []
  const [fy, fm] = set[0].split('-').map(Number)
  const [ly, lm] = set[set.length - 1].split('-').map(Number)
  const out: string[] = []
  for (let y = fy, m = fm; y < ly || (y === ly && m <= lm); m++) {
    if (m > 12) { m = 1; y++ }
    out.push(`${y}-${String(m).padStart(2, '0')}`)
    if (y === ly && m === lm) break
  }
  return out
}

export function keywordStats(rows: KeywordRow[]): KeywordStat[] {
  const months = allMonths(rows)
  const lastThree = months.slice(-3)
  const byKeyword = new Map<string, Map<string, number>>()
  for (const r of rows) {
    const m = byKeyword.get(r.keyword) ?? new Map<string, number>()
    m.set(ym(r.month), (m.get(ym(r.month)) ?? 0) + r.impressions)
    byKeyword.set(r.keyword, m)
  }
  return [...byKeyword.entries()].map(([keyword, m]) => {
    const series = months.map((mo) => m.get(mo) ?? 0)
    const present = months.filter((mo) => (m.get(mo) ?? 0) > 0)
    const peakMonth = present.reduce((best, mo) => ((m.get(mo) ?? 0) > (m.get(best) ?? 0) ? mo : best), present[0] ?? months[0] ?? '')
    const total = series.reduce((a, b) => a + b, 0)
    const inLast = present.some((mo) => lastThree.includes(mo))
    const beforeLast = present.some((mo) => !lastThree.includes(mo))
    return {
      keyword,
      total,
      activeMonths: present.length,
      peak: { value: m.get(peakMonth) ?? 0, month: peakMonth },
      first: present[0] ?? '',
      last: present[present.length - 1] ?? '',
      trend: f.keywordTrend(series),
      isNew: present.length > 0 && f.isNewKeyword(present, months),
      disappeared: beforeLast && !inLast,
      series,
    }
  })
}

export function keywordsOverview(rows: KeywordRow[]) {
  const stats = keywordStats(rows)
  const months = allMonths(rows)
  const total = stats.reduce((a, s) => a + s.total, 0)
  const perMonth = months.map((mo) => {
    const set = new Set(rows.filter((r) => ym(r.month) === mo && r.impressions > 0).map((r) => r.keyword))
    const searches = rows.filter((r) => ym(r.month) === mo).reduce((a, r) => a + r.impressions, 0)
    return { month: mo, keywords: set.size, searches }
  })
  const peakMonth = perMonth.reduce<{ month: string; keywords: number; searches: number } | null>((best, m) => (!best || m.keywords > best.keywords ? m : best), null)
  const lowMonth = perMonth.reduce<{ month: string; keywords: number; searches: number } | null>((best, m) => (!best || m.keywords < best.keywords ? m : best), null)
  const emerging = stats.filter((s) => s.isNew).map((s) => s.keyword)
  const disappeared = stats.filter((s) => s.disappeared).map((s) => s.keyword)
  return {
    uniqueKeywords: stats.length,
    totalSearches: total,
    averagePerKeyword: stats.length ? Math.round((total / stats.length) * 10) / 10 : 0,
    peakMonth,
    lowMonth,
    perMonth,
    top10: [...stats].sort((a, b) => b.total - a.total).slice(0, 10),
    emerging,
    disappeared,
    volatility: f.volatility(emerging.length, disappeared.length, stats.length),
    top5Series: [...stats].sort((a, b) => b.total - a.total).slice(0, 5).map((s) => ({ keyword: s.keyword, series: s.series })),
    months,
  }
}
