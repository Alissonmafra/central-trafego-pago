export type CriterionStatus = 0 | 50 | 100

export interface GbpSnapshot {
  collectedAt: string
  publicOnly?: boolean
  businessInfo?: boolean
  reviewSample?: boolean
  publicInput?: import('./public-criteria').PublicInput
  profile: {
    title: string | null
    description: string | null
    phone: string | null
    website: string | null
    regularHoursDays: number
    specialHoursYears: number[]
    openingDate: string | null
    servicesCount: number
    primaryCategory: string | null
  }
  media: {
    total: number
    owner: number
    customers: number
    videos: number
    logo: number
    cover: number
    lastOwnerMediaAt: string | null
  }
  posts: {
    lastPostAt: string | null
  }
  reviews: {
    total: number
    average: number | null
    withComment: number
    replied: number
    recent90: { count: number; average: number | null }
    previous90: { count: number; average: number | null }
  }
}

export type RuleConfig =
  | { type: 'max_length'; max: number }
  | { type: 'min_length'; full: number; partial: number }
  | { type: 'presence'; field: string }
  | { type: 'special_hours_current_year' }
  | { type: 'min_count'; field: string; full: number; partial: number }
  | { type: 'days_since'; field: string; full: number; partial: number }
  | { type: 'average'; full: number; partial: number }
  | { type: 'ratio'; numerator: string; full: number; partial: number }
  | { type: 'trend'; minReviewsPerPeriod: number; partialDrop: number }

export interface CriterionConfig {
  key: string
  name: string
  why: string
  category: 'perfil' | 'midia' | 'postagens' | 'avaliacoes'
  rule: RuleConfig
  action: string
  /** Ajustes por nicho. `notApplicable: true` tira o critério da análise naquele nicho. */
  nicheOverrides?: Record<string, Partial<RuleConfig> & { notApplicable?: boolean }>
}

export interface CriteriaConfigFile {
  version: number
  bands: { key: 'weak' | 'fair' | 'good'; label: string; min: number; max: number }[]
  criteria: CriterionConfig[]
}

export interface CriterionResult {
  key: string
  status: CriterionStatus
  currentValue: string
  recommendedValue: string
  message: string
  action: string
}
