import type { GoogleCampaignTag } from '@/types'

// Padronização de campanhas do Google Ads da agência — mesmo mecanismo do Meta
// (classificação manual, não detectável automaticamente).
export const GOOGLE_CAMPAIGN_TAG_LABEL: Record<NonNullable<GoogleCampaignTag>, string> = {
  search: 'Search',
  display: 'Display',
  distribuicao_conteudo: 'Distribuição de Conteúdo',
  ecommerce: 'Ecommerce',
}

export const GOOGLE_CAMPAIGN_TAGS: NonNullable<GoogleCampaignTag>[] = ['search', 'display', 'distribuicao_conteudo', 'ecommerce']

export const GOOGLE_CAMPAIGN_TAG_CLASS: Record<NonNullable<GoogleCampaignTag>, string> = {
  search: 'border-sky-200 bg-sky-50 text-sky-700',
  display: 'border-violet-200 bg-violet-50 text-violet-700',
  distribuicao_conteudo: 'border-amber-200 bg-amber-50 text-amber-700',
  ecommerce: 'border-fuchsia-200 bg-fuchsia-50 text-fuchsia-700',
}
