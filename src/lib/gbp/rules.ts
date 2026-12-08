import type {
  CriteriaConfigFile,
  CriterionConfig,
  CriterionResult,
  CriterionStatus,
  GbpSnapshot,
  RuleConfig,
} from './types'

const DAY_MS = 24 * 60 * 60 * 1000

export interface EvaluateOptions {
  now: Date
  niche?: string
}

function fieldValue(s: GbpSnapshot, field: string): unknown {
  const values: Record<string, unknown> = {
    title: s.profile.title,
    description: s.profile.description,
    phone: s.profile.phone,
    website: s.profile.website,
    regularHoursDays: s.profile.regularHoursDays,
    openingDate: s.profile.openingDate,
    servicesCount: s.profile.servicesCount,
    mediaLogo: s.media.logo,
    mediaCover: s.media.cover,
    mediaTotal: s.media.total,
    mediaOwner: s.media.owner,
    mediaCustomers: s.media.customers,
    mediaVideos: s.media.videos,
    lastOwnerMediaAt: s.media.lastOwnerMediaAt,
    lastPostAt: s.posts.lastPostAt,
    reviewsTotal: s.reviews.total,
    reviewsWithComment: s.reviews.withComment,
    reviewsReplied: s.reviews.replied,
  }
  if (!(field in values)) throw new Error(`Campo de regra desconhecido: ${field}`)
  return values[field]
}

function isPresent(value: unknown): boolean {
  if (value === null || value === undefined || value === '') return false
  if (typeof value === 'number') return value > 0
  return true
}

function daysBetween(from: string, to: Date): number {
  return Math.floor((to.getTime() - new Date(from).getTime()) / DAY_MS)
}

function pct(part: number, total: number): number {
  return total > 0 ? Math.round((part / total) * 100) : 0
}

function statusFromThresholds(value: number, full: number, partial: number): CriterionStatus {
  if (value >= full) return 100
  if (value >= partial) return 50
  return 0
}

function rulePlain(rule: RuleConfig): string {
  switch (rule.type) {
    case 'max_length':
      return `até ${rule.max} caracteres`
    case 'min_length':
      return `${rule.full}+ caracteres (50% a partir de ${rule.partial})`
    case 'presence':
      return 'preenchido'
    case 'special_hours_current_year':
      return 'ao menos 1 neste ano ou nos próximos'
    case 'min_count':
    case 'ratio':
      return rule.type === 'ratio' ? `${rule.full}%+ (50% a partir de ${rule.partial}%)` : `${rule.full}+ (50% a partir de ${rule.partial})`
    case 'days_since':
      return `até ${rule.full} dias (50% até ${rule.partial} dias)`
    case 'average':
      return `${rule.full.toString().replace('.', ',')}+ (50% a partir de ${rule.partial.toString().replace('.', ',')})`
    case 'trend':
      return `média recente igual ou acima da anterior (50% com queda de até ${rule.partialDrop.toString().replace('.', ',')})`
  }
}

export function evaluateCriterion(criterion: CriterionConfig, s: GbpSnapshot, opts: EvaluateOptions): CriterionResult {
  const override = opts.niche ? criterion.nicheOverrides?.[opts.niche] : undefined
  const { notApplicable: _na, ...overrideRule } = override ?? {}
  void _na
  const rule = { ...criterion.rule, ...overrideRule } as RuleConfig
  const base = { key: criterion.key, action: criterion.action }
  const result = (status: CriterionStatus, currentValue: string, message: string): CriterionResult => ({
    ...base,
    status,
    currentValue,
    recommendedValue: rulePlain(rule),
    message,
  })

  switch (rule.type) {
    case 'max_length': {
      const len = (s.profile.title ?? '').trim().length
      if (len === 0) return result(0, 'vazio', 'O nome do negócio está vazio.')
      if (len <= rule.max) return result(100, `${len} caracteres`, 'O nome do negócio está preenchido e dentro do limite.')
      return result(0, `${len} caracteres`, `O nome tem ${len} caracteres e passa do limite de ${rule.max}.`)
    }
    case 'min_length': {
      const len = (s.profile.description ?? '').trim().length
      const status = statusFromThresholds(len, rule.full, rule.partial)
      return result(status, `${len} caracteres`, `A descrição tem ${len} caracteres; o ideal são ${rule.full}.`)
    }
    case 'presence': {
      const value = fieldValue(s, rule.field)
      const present = isPresent(value)
      return result(present ? 100 : 0, present ? 'preenchido' : 'vazio', present ? 'Preenchido.' : 'Este campo não está preenchido.')
    }
    case 'special_hours_current_year': {
      const year = opts.now.getUTCFullYear()
      const ok = s.profile.specialHoursYears.some((y) => y >= year)
      return result(ok ? 100 : 0, ok ? 'cadastrado' : 'nenhum', ok ? 'Há horário especial cadastrado para este ano ou os próximos.' : 'Nenhum horário especial cadastrado para este ano ou os próximos.')
    }
    case 'min_count': {
      const n = Number(fieldValue(s, rule.field)) || 0
      const status = statusFromThresholds(n, rule.full, rule.partial)
      return result(status, `${n}`, `Há ${n} item(ns); o ideal são ${rule.full}.`)
    }
    case 'days_since': {
      const value = fieldValue(s, rule.field) as string | null
      if (!value) return result(0, 'nenhuma', 'Nenhuma publicação registrada.')
      const days = daysBetween(value, opts.now)
      const status: CriterionStatus = days <= rule.full ? 100 : days <= rule.partial ? 50 : 0
      return result(status, `${days} dias atrás`, `A última publicação foi há ${days} dias.`)
    }
    case 'average': {
      const avg = s.reviews.average
      if (avg === null) return result(0, '—', 'Ainda não há avaliações para calcular a média.')
      const status = statusFromThresholds(avg, rule.full, rule.partial)
      return result(status, avg.toFixed(2).replace('.', ','), `A média atual é ${avg.toFixed(2).replace('.', ',')}.`)
    }
    case 'ratio': {
      const total = s.reviews.total
      if (total === 0) return result(50, '—', 'Ainda não há avaliações para analisar.')
      const numerator = Number(fieldValue(s, rule.numerator)) || 0
      const value = pct(numerator, total)
      return result(statusFromThresholds(value, rule.full, rule.partial), `${value}%`, `${value}% das avaliações atendem ao critério.`)
    }
    case 'trend': {
      const { recent90, previous90 } = s.reviews
      if (recent90.count < rule.minReviewsPerPeriod || previous90.count < rule.minReviewsPerPeriod || recent90.average === null || previous90.average === null) {
        return result(50, '—', 'Ainda não há avaliações suficientes para comparar períodos.')
      }
      const diff = recent90.average - previous90.average
      const current = `${recent90.average.toFixed(2).replace('.', ',')} vs ${previous90.average.toFixed(2).replace('.', ',')}`
      if (diff >= 0) return result(100, current, 'A média dos últimos 90 dias é igual ou maior que a dos 90 anteriores.')
      const status: CriterionStatus = -diff <= rule.partialDrop ? 50 : 0
      return result(status, current, `A média caiu ${(-diff).toFixed(2).replace('.', ',')} nos últimos 90 dias.`)
    }
  }
}

// Critérios que a API pública do Google não expõe. Em perfis externos ficam fora da nota.
export const PUBLIC_UNAVAILABLE_KEYS = new Set([
  'logo',
  'cover',
  'media_total',
  'media_owner',
  'media_customers',
  'videos',
  'last_owner_media',
  'last_post',
  'reviews_with_comment',
  'reviews_replied',
  'reviews_trend',
  'services',
  'opening_date',
  'special_hours',
])

// Critérios que a consulta de informações do negócio (DataForSEO) cobre para perfis externos.
export const BUSINESS_INFO_KEYS = new Set(['logo', 'cover', 'media_total'])
// Avaliações sem resposta e sem comentário, estimadas a partir da amostra das avaliações mais recentes.
export const REVIEW_SAMPLE_KEYS = new Set(['reviews_replied', 'reviews_with_comment'])

export function evaluateAll(config: CriteriaConfigFile, s: GbpSnapshot, opts: EvaluateOptions): CriterionResult[] {
  const hasBusinessInfo = !!s.businessInfo
  const hasReviewSample = !!s.reviewSample
  return config.criteria
    .filter((c) => !(s.publicOnly && PUBLIC_UNAVAILABLE_KEYS.has(c.key) && !(hasBusinessInfo && BUSINESS_INFO_KEYS.has(c.key)) && !(hasReviewSample && REVIEW_SAMPLE_KEYS.has(c.key))))
    // critério que não existe para esse tipo de negócio (ex.: Serviços em restaurante/loja) fica fora da nota
    .filter((c) => !(opts.niche && c.nicheOverrides?.[opts.niche]?.notApplicable))
    .map((c) => evaluateCriterion(c, s, opts))
}
