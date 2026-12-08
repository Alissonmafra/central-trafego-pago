// Tradução do sessionDefaultChannelGroup do GA4 (Analytics Data API) — lista fechada de
// valores documentada pelo Google; qualquer valor fora da lista cai no fallback (raw value),
// nunca inventamos um rótulo pra algo que não reconhecemos.
const CHANNEL_GROUP_LABELS: Record<string, string> = {
  Direct: 'Direto',
  'Organic Search': 'Busca orgânica',
  'Paid Search': 'Busca paga',
  'Organic Social': 'Social orgânico',
  'Paid Social': 'Social pago',
  'Organic Shopping': 'Shopping orgânico',
  'Paid Shopping': 'Shopping pago',
  Email: 'E-mail',
  Affiliates: 'Afiliados',
  Referral: 'Referência',
  Display: 'Display',
  'Paid Other': 'Pago (outro)',
  Audio: 'Áudio',
  SMS: 'SMS',
  'Mobile Push Notifications': 'Push (app)',
  'Cross-network': 'Cross-network',
  Unassigned: 'Não atribuído',
  'AI Assistant': 'Assistente de IA',
}

export function channelGroupLabel(value: string | null | undefined): string {
  if (!value) return '—'
  return CHANNEL_GROUP_LABELS[value] ?? value
}

// deviceCategory do GA4 (Analytics Data API) — valores vistos na base: mobile, desktop,
// tablet, smart tv. Lista fechada documentada pelo Google; fora dela cai no raw value.
const DEVICE_CATEGORY_LABELS: Record<string, string> = {
  mobile: 'Celular',
  desktop: 'Computador',
  tablet: 'Tablet',
  'smart tv': 'TV inteligente',
}

export function deviceCategoryLabel(value: string | null | undefined): string {
  if (!value) return '—'
  return DEVICE_CATEGORY_LABELS[value] ?? value
}

// userGender do GA4 — vem em minúsculo (male/female/unknown), diferente do M/F/U que a Meta
// usa nos breakdowns de demografia de Instagram orgânico.
const GA4_GENDER_LABELS: Record<string, string> = {
  male: 'Masculino',
  female: 'Feminino',
  unknown: 'Desconhecido',
}

export function ga4GenderLabel(value: string | null | undefined): string {
  if (!value) return '—'
  return GA4_GENDER_LABELS[value] ?? value
}

// Normaliza o gênero do GA4 (male/female/unknown) pro código M/F/U que os componentes de
// gráfico de demografia (compartilhados com o Instagram orgânico) esperam.
const GA4_GENDER_CODE: Record<string, string> = { male: 'M', female: 'F', unknown: 'U' }

export function ga4GenderCode(value: string | null | undefined): string {
  if (!value) return 'U'
  return GA4_GENDER_CODE[value] ?? value
}
