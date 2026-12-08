// Simulador de avaliações (doc 18/24, seção 6). Funções puras, conferidas com o caso real do doc:
// 2.857 avaliações, soma 12.769 → meta 4,7 precisa de 1.475 avaliações 5★; quedas de 193 (1★), 279 (2★) e 502 (3★).

export type StarDistribution = Record<1 | 2 | 3 | 4 | 5, number>

export function totalReviews(dist: StarDistribution): number {
  return dist[1] + dist[2] + dist[3] + dist[4] + dist[5]
}

export function starSum(dist: StarDistribution): number {
  return 1 * dist[1] + 2 * dist[2] + 3 * dist[3] + 4 * dist[4] + 5 * dist[5]
}

// Média real (não arredondada), usada nos cálculos. A "nota exibida" é essa média arredondada para 1 casa.
export function realAverage(dist: StarDistribution): number {
  const total = totalReviews(dist)
  return total === 0 ? 0 : starSum(dist) / total
}

export function displayedRating(dist: StarDistribution): number {
  return Math.round(realAverage(dist) * 10) / 10
}

export interface HealthLevel {
  name: string
  min: number
  max: number
  color: string
}

// Escala de saúde (a mesma da Análise de Concorrentes). A referência chama 3,9–4,2 de "Crítica"; usamos "Atenção".
export const HEALTH_LEVELS: HealthLevel[] = [
  { name: 'Ruim', min: 1.0, max: 2.9, color: '#D33D44' },
  { name: 'Alerta', min: 3.0, max: 3.8, color: '#F97316' },
  { name: 'Atenção', min: 3.9, max: 4.2, color: '#FCC111' },
  { name: 'Confiável', min: 4.3, max: 4.6, color: '#51CF66' },
  { name: 'Excelente', min: 4.7, max: 5.0, color: '#00995C' },
]

export function levelForRating(rating: number): HealthLevel {
  return HEALTH_LEVELS.find((l) => rating >= l.min && rating <= l.max) ?? HEALTH_LEVELS[0]
}

// Níveis estritamente acima do nível atual, em ordem crescente.
export function levelsAbove(rating: number): HealthLevel[] {
  const current = levelForRating(rating)
  const idx = HEALTH_LEVELS.indexOf(current)
  return HEALTH_LEVELS.slice(idx + 1)
}

export type MagicNumberResult = { n: number } | { n: 'impossible' }

// Quantas avaliações 5★ faltam para a média real atingir "target" (ex.: 4,7).
export function fiveStarsNeeded(total: number, sum: number, target: number): MagicNumberResult {
  const rating = total === 0 ? 0 : Math.round((sum / total) * 10) / 10
  if (rating >= target) return { n: 0 }
  const limiar = target - 0.05
  if (5 - limiar < 0.001) return { n: 'impossible' }
  return { n: Math.ceil((limiar * total - sum) / (5 - limiar)) }
}

export interface MagicNumberWarning {
  level: 'red' | 'amber'
  text: string
}

export function magicNumberWarning(n: number): MagicNumberWarning | null {
  if (n >= 9999) return { level: 'red', text: 'Meta praticamente impossível' }
  if (n > 2000) return { level: 'red', text: 'Meta de muito longo prazo' }
  if (n > 500) return { level: 'amber', text: 'Meta ambiciosa' }
  return null
}

export interface DropRisk {
  oneStar: number
  twoStar: number
  threeStar: number
}

// Quantas avaliações de s★ (1, 2 ou 3) derrubam a média para a faixa de baixo.
function dropCount(total: number, sum: number, limiar: number, s: number): number {
  return Math.floor((sum - limiar * total) / (limiar - s)) + 1
}

export function dropRisk(total: number, sum: number, currentLevelMin: number): DropRisk {
  const limiar = currentLevelMin - 0.05
  return {
    oneStar: dropCount(total, sum, limiar, 1),
    twoStar: dropCount(total, sum, limiar, 2),
    threeStar: dropCount(total, sum, limiar, 3),
  }
}

export interface GrowthEffort {
  label: string
  color: string
}

export function growthEffort(n: number): GrowthEffort {
  if (n <= 20) return { label: 'Fácil', color: '#15803D' }
  if (n <= 80) return { label: 'Moderado', color: '#EAB308' }
  if (n <= 300) return { label: 'Exigente', color: '#F97316' }
  return { label: 'Longo prazo', color: '#EF4444' }
}

export interface TimeProjection {
  days: number
  weeks: number
  months: number
  remainderWeeks: number
}

// Projeção de tempo para juntar N avaliações 5★ num certo ritmo (por dia/semana/mês).
export function timeProjection(n: number, ratePerPeriod: number, period: 'day' | 'week' | 'month'): TimeProjection {
  const perDay = period === 'day' ? ratePerPeriod : period === 'week' ? ratePerPeriod / 7 : ratePerPeriod / 30
  const days = perDay > 0 ? Math.ceil(n / perDay) : Infinity
  const weeks = Math.ceil(days / 7)
  const months = Math.floor(days / 30)
  const remainderWeeks = Math.round((days - months * 30) / 7)
  return { days, weeks, months, remainderWeeks }
}
