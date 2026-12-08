// Fórmulas do Relatório Avançado (seção 3 da especificação). Funções puras, sem rede.

const round1 = (n: number) => Math.round(n * 10) / 10
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null)
const pctChange = (from: number, to: number) => (from === 0 ? null : ((to - from) / from) * 100)

// 3.1 Saúde
export type HealthBand = 'fraco' | 'razoavel' | 'bom'
export function healthBand(score: number): HealthBand {
  return score < 60 ? 'fraco' : score < 80 ? 'razoavel' : 'bom'
}
export function itemBand(status: number): HealthBand {
  return status <= 33 ? 'fraco' : status < 80 ? 'razoavel' : 'bom'
}

// 3.2 Avaliações
export type Sentiment = 'positiva' | 'neutra' | 'negativa'
export function sentiment(rating: number): Sentiment {
  return rating >= 4 ? 'positiva' : rating === 3 ? 'neutra' : 'negativa'
}
export function isr(positive: number, negative: number, total: number): number | null {
  if (total === 0) return null
  return round1(((positive - negative) / total) * 100)
}
export function averageColor(avg: number): 'verde-escuro' | 'verde' | 'amarelo' | 'vermelho' {
  return avg >= 4.5 ? 'verde-escuro' : avg >= 4 ? 'verde' : avg >= 3 ? 'amarelo' : 'vermelho'
}
export function monthlyGoal(total: number, months: number): { goal: number; average: number; belowOne: boolean } {
  const average = months > 0 ? total / months : 0
  return { goal: Math.max(1, Math.floor(average)), average: round1(average), belowOne: average < 1 }
}
export function lastMonthStatus(lastMonth: number, goal: number): 'excelente' | 'atencao' | 'critico' {
  if (lastMonth === 0) return 'critico'
  if (lastMonth >= goal) return 'excelente'
  return lastMonth >= goal * 0.8 ? 'atencao' : 'critico'
}
export function isStalled(lastReview: Date, now: Date): boolean {
  const limit = new Date(now)
  limit.setMonth(limit.getMonth() - 3)
  return lastReview < limit
}
export function growthRhythm(monthly: number[]): 'acelerando' | 'crescendo' | 'em_queda' | 'queda_forte' | 'sem_base' | null {
  if (monthly.length < 6) return null
  const last = monthly.slice(-3).reduce((a, b) => a + b, 0)
  const prev = monthly.slice(-6, -3).reduce((a, b) => a + b, 0)
  const change = pctChange(prev, last)
  if (change === null) return 'sem_base'
  if (change > 20) return 'acelerando'
  if (change >= 0) return 'crescendo'
  if (change >= -20) return 'em_queda'
  return 'queda_forte'
}
export function ratingTrend(monthlyAvg: number[]): 'melhorando' | 'piorando' | 'estavel' | null {
  if (monthlyAvg.length < 3) return null
  const first = mean(monthlyAvg.slice(0, 3))!
  const last = mean(monthlyAvg.slice(-3))!
  const change = first === 0 ? 0 : ((last - first) / first) * 100
  if (change > 5) return 'melhorando'
  if (change < -5) return 'piorando'
  return 'estavel'
}
export function bestMonth(counts: { month: string; count: number }[]): { month: string; count: number } | null {
  if (counts.length === 0) return null
  return counts.reduce((best, c) => (c.count > best.count ? c : best))
}

// 3.3 Métricas
export function interestRate(interactions: number, views: number): number {
  return views === 0 ? 0 : round1((interactions / views) * 100)
}
export function engagementScore(input: {
  rate: number
  actionTypesWithVolume: number
  monthlyInteractions: number[]
  last3VsPrev3Change: number | null
}): { score: number; label: 'Excelente' | 'Bom' | 'Precisa melhorar'; parts: { conversion: number; diversity: number; consistency: number; trend: number } } {
  const conversion = Math.min(40, (input.rate / 4) * 40)
  const diversity = clamp(input.actionTypesWithVolume * 5, 0, 20)
  const avg = mean(input.monthlyInteractions)
  let consistency = 0
  if (avg && avg > 0) {
    const sd = Math.sqrt(mean(input.monthlyInteractions.map((x) => (x - avg) ** 2))!)
    consistency = 20 * (1 - Math.min(sd / avg, 1))
  }
  const c = input.last3VsPrev3Change
  const trend = c == null ? 0 : c >= 20 ? 20 : c >= 0 ? 15 : c >= -20 ? 8 : 0
  const parts = { conversion: round1(conversion), diversity: round1(diversity), consistency: round1(consistency), trend }
  const score = Math.round(clamp(conversion + diversity + consistency + trend, 0, 100))
  const label = score >= 70 ? 'Excelente' : score >= 50 ? 'Bom' : 'Precisa melhorar'
  return { score, label, parts }
}
export function funnel(views: number, interactions: number): { perHundred: number; noInteraction: number } {
  if (views === 0) return { perHundred: 0, noInteraction: 100 }
  const perHundred = round1((interactions / views) * 100)
  return { perHundred, noInteraction: round1(100 - perHundred) }
}

// 3.4 Engajamento
export function monthlyVariation(current: number, previous: number): number | null {
  return pctChange(previous, current) === null ? null : round1(pctChange(previous, current)!)
}

// 3.5 Palavras-chave
export type KeywordTrend = 'crescimento' | 'declinio' | 'estavel'
export function keywordTrend(monthly: number[]): KeywordTrend | null {
  if (monthly.length < 2) return null
  const half = Math.floor(monthly.length / 2)
  const first = mean(monthly.slice(0, half))!
  const second = mean(monthly.slice(monthly.length - half))!
  const change = pctChange(first, second)
  if (change === null) return second > 0 ? 'crescimento' : 'estavel'
  if (change > 20) return 'crescimento'
  if (change < -20) return 'declinio'
  return 'estavel'
}
export function isNewKeyword(months: string[], allMonths: string[]): boolean {
  const last3 = allMonths.slice(-3)
  const firstIdx = allMonths.findIndex((m) => months.includes(m))
  return firstIdx >= 0 && firstIdx >= allMonths.length - 3 && months.every((m) => last3.includes(m))
}
export function volatility(emerging: number, disappeared: number, total: number): number {
  return total === 0 ? 0 : round1(((emerging + disappeared) / total) * 100)
}
export function parseImpressions(raw: string): { value: number; isRange: boolean } {
  const trimmed = raw.trim()
  if (trimmed.startsWith('<')) return { value: Number(trimmed.slice(1)) || 0, isRange: true }
  return { value: Number(trimmed) || 0, isRange: false }
}

// 3.6 Postagens
export function postingStatus(daysSinceLast: number | null): 'muito_ativo' | 'ativo' | 'baixa_atividade' | 'inativo' {
  if (daysSinceLast === null) return 'inativo'
  return daysSinceLast <= 7 ? 'muito_ativo' : daysSinceLast <= 30 ? 'ativo' : 'baixa_atividade'
}
export function postIntervals(dates: Date[]): number[] {
  const sorted = [...dates].sort((a, b) => a.getTime() - b.getTime())
  const out: number[] = []
  for (let i = 1; i < sorted.length; i++) out.push((sorted[i].getTime() - sorted[i - 1].getTime()) / 86_400_000)
  return out
}
export function averageInterval(intervals: number[]): number | null {
  return mean(intervals)
}
export function contentQuality(pctText: number, pctMedia: number, pctCta: number): number {
  return Math.round(40 * (pctText / 100) + 30 * (pctMedia / 100) + 30 * (pctCta / 100))
}
export function contentLengthBucket(chars: number): 'curto' | 'medio' | 'longo' {
  return chars < 100 ? 'curto' : chars <= 300 ? 'medio' : 'longo'
}
export function consistency(intervals: number[]): { score: number; label: string; gaps: number[] } | null {
  const avg = averageInterval(intervals)
  if (avg === null) return null
  const base = avg <= 7 ? 100 : avg <= 14 ? 80 : avg <= 30 ? 60 : 40
  let penalty = 0
  for (const i of intervals) {
    if (i > 2 * avg) penalty += 10
    else if (i > 1.5 * avg) penalty += 5
  }
  const score = clamp(base - penalty, 0, 100)
  const label = score >= 80 ? 'Muito consistente' : score >= 60 ? 'Consistente' : score >= 40 ? 'Moderadamente consistente' : score >= 20 ? 'Inconsistente' : 'Muito inconsistente'
  return { score, label, gaps: intervals.filter((i) => i > 7) }
}

// 3.7 Mídia
export function resolutionQuality(width: number, height: number): 'alta' | 'media' | 'baixa' {
  if (width >= 1920 && height >= 1080) return 'alta'
  if (width >= 1280 && height >= 720) return 'media'
  return 'baixa'
}
export function mediaAlert(daysSinceLastOwnerMedia: number): boolean {
  return daysSinceLastOwnerMedia > 60
}

// 3.8 Reputação
export const RISK_WEIGHT: Record<string, number> = { baixo: 1, moderado: 2, perigoso: 3, 'muito perigoso': 4 }
export const FREQUENCY_WEIGHT: Record<string, number> = { baixa: 1, media: 2, alta: 3 }
export function riskLevel(risk: string, frequency: string): 'critico' | 'alto' | 'medio' | 'baixo' {
  const score = (RISK_WEIGHT[risk] ?? 0) * (FREQUENCY_WEIGHT[frequency] ?? 0)
  return score >= 9 ? 'critico' : score >= 6 ? 'alto' : score >= 3 ? 'medio' : 'baixo'
}
export function hasEnoughReputationData(longTextReviews: number): { ok: boolean; missing: number } {
  return { ok: longTextReviews >= 50, missing: Math.max(0, 50 - longTextReviews) }
}
export function wordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length
}

// Relatório comparativo
export function variation(a: number, b: number): { absolute: number; percent: number | null } {
  return { absolute: round1(b - a), percent: a === 0 ? null : round1(((b - a) / a) * 100) }
}
export function stability(values: number[]): 'estavel' | 'moderado' | 'instavel' | null {
  if (values.length < 2) return null
  const m = mean(values)!
  const variance = mean(values.map((v) => (v - m) ** 2))!
  return variance < 5 ? 'estavel' : variance > 15 ? 'instavel' : 'moderado'
}
