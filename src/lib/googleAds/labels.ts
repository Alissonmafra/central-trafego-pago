/** Tradução de enums do Google Ads pra rótulos em pt-BR — usado nas abas de Fase 2. */

const QUALITY_LABELS: Record<string, string> = {
  ABOVE_AVERAGE: 'Acima da média',
  AVERAGE: 'Médio',
  BELOW_AVERAGE: 'Abaixo da média',
}

export function qualityComponentLabel(value: string | null | undefined): string {
  if (!value) return '—'
  return QUALITY_LABELS[value] ?? value
}

const MATCH_TYPE_LABELS: Record<string, string> = {
  EXACT: 'EXATA',
  PHRASE: 'FRASE',
  BROAD: 'AMPLA',
}

export function matchTypeLabel(value: string | null | undefined): string {
  if (!value) return '—'
  return MATCH_TYPE_LABELS[value] ?? value
}

export function matchTypeBadgeClass(value: string | null | undefined): string {
  switch (value) {
    case 'EXACT':
      return 'border-emerald-200 bg-emerald-50 text-emerald-700'
    case 'PHRASE':
      return 'border-sky-200 bg-sky-50 text-sky-700'
    case 'BROAD':
      return 'border-amber-200 bg-amber-50 text-amber-700'
    default:
      return 'border-gray-200 bg-gray-50 text-gray-600'
  }
}

const AD_STRENGTH_LABELS: Record<string, string> = {
  EXCELLENT: 'Excelente',
  GOOD: 'Boa',
  AVERAGE: 'Média',
  POOR: 'Fraca',
  PENDING: 'Pendente',
  NO_ADS: 'Sem anúncios',
}

export function adStrengthLabel(value: string | null | undefined): string {
  if (!value) return '—'
  return AD_STRENGTH_LABELS[value] ?? value
}

const AGE_RANGE_LABELS: Record<string, string> = {
  AGE_RANGE_18_24: '18–24',
  AGE_RANGE_25_34: '25–34',
  AGE_RANGE_35_44: '35–44',
  AGE_RANGE_45_54: '45–54',
  AGE_RANGE_55_64: '55–64',
  AGE_RANGE_65_UP: '65+',
  AGE_RANGE_UNDETERMINED: 'Desconhecido',
  UNKNOWN: 'Desconhecido',
  UNDETERMINED: 'Desconhecido',
}

export function ageRangeLabel(value: string | null | undefined): string {
  if (!value) return 'Desconhecido'
  return AGE_RANGE_LABELS[value] ?? value
}

const GENDER_LABELS: Record<string, string> = {
  MALE: 'Masculino',
  FEMALE: 'Feminino',
  UNDETERMINED: 'Desconhecido',
  UNKNOWN: 'Desconhecido',
}

export function genderLabel(value: string | null | undefined): string {
  if (!value) return 'Desconhecido'
  return GENDER_LABELS[value] ?? value
}

const INCOME_RANGE_LABELS: Record<string, string> = {
  INCOME_RANGE_0_50: '50% mais baixa',
  INCOME_RANGE_50_60: '41–50%',
  INCOME_RANGE_60_70: '31–40%',
  INCOME_RANGE_70_80: '21–30%',
  INCOME_RANGE_80_90: '11–20%',
  INCOME_RANGE_90_UP: '10% mais alta',
  INCOME_RANGE_UNDETERMINED: 'Desconhecido',
  UNKNOWN: 'Desconhecido',
}

export function incomeRangeLabel(value: string | null | undefined): string {
  if (!value) return 'Desconhecido'
  return INCOME_RANGE_LABELS[value] ?? value
}

const DEVICE_LABELS: Record<string, string> = {
  MOBILE: 'Celular',
  DESKTOP: 'Computador',
  TABLET: 'Tablet',
  CONNECTED_TV: 'TV conectada',
  OTHER: 'Outros',
}

export function deviceLabel(value: string | null | undefined): string {
  if (!value) return '—'
  return DEVICE_LABELS[value] ?? value
}

const CAMPAIGN_STATUS_LABELS: Record<string, string> = {
  ENABLED: 'Ativa',
  PAUSED: 'Pausada',
  REMOVED: 'Removida',
  SUSPENDED: 'Suspensa',
}

export function campaignStatusLabel(value: string | null | undefined): string {
  if (!value) return '—'
  return CAMPAIGN_STATUS_LABELS[value] ?? value
}

const AD_TYPE_LABELS: Record<string, string> = {
  RESPONSIVE_SEARCH_AD: 'Pesquisa responsivo',
  VIDEO_RESPONSIVE_AD: 'Vídeo responsivo',
  SHOPPING_PRODUCT_AD: 'Shopping (produto)',
  DEMAND_GEN_VIDEO_RESPONSIVE_AD: 'Demand Gen (vídeo)',
  RESPONSIVE_DISPLAY_AD: 'Display responsivo',
  DEMAND_GEN_MULTI_ASSET_AD: 'Demand Gen (multi-recurso)',
  APP_AD: 'App',
  TEXT_AD: 'Texto',
  IMAGE_AD: 'Imagem',
}

export function adTypeLabel(value: string | null | undefined): string {
  if (!value) return '—'
  return AD_TYPE_LABELS[value] ?? value
}

export function adStrengthBadgeClass(value: string | null | undefined): string {
  switch (value) {
    case 'EXCELLENT':
    case 'GOOD':
      return 'border-emerald-200 bg-emerald-50 text-emerald-700'
    case 'AVERAGE':
      return 'border-amber-200 bg-amber-50 text-amber-700'
    case 'POOR':
      return 'border-red-200 bg-red-50 text-red-700'
    default:
      return 'border-gray-200 bg-gray-50 text-gray-600'
  }
}
