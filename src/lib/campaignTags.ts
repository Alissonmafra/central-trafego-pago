import type { CampaignTag } from '@/types'

// Padronização de campanhas da própria agência — não é detectável automaticamente pelo nome
// da campanha (confirmado com o usuário), então é sempre uma classificação manual.
export const CAMPAIGN_TAG_LABEL: Record<NonNullable<CampaignTag>, string> = {
  captura_leads: 'Captura Leads',
  leads_whatsapp: 'Leads Mensagens/WhatsApp',
  distribuicao_conteudo: 'Distribuição de Conteúdo',
  ecommerce: 'Ecommerce',
}

export const CAMPAIGN_TAGS: NonNullable<CampaignTag>[] = ['captura_leads', 'leads_whatsapp', 'distribuicao_conteudo', 'ecommerce']

export const CAMPAIGN_TAG_CLASS: Record<NonNullable<CampaignTag>, string> = {
  captura_leads: 'border-indigo-200 bg-indigo-50 text-indigo-700',
  leads_whatsapp: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  distribuicao_conteudo: 'border-amber-200 bg-amber-50 text-amber-700',
  ecommerce: 'border-fuchsia-200 bg-fuchsia-50 text-fuchsia-700',
}
