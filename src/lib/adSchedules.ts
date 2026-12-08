import type { AdSchedule, AdScheduleSituation } from '@/types'

export const SITUATION: Record<AdScheduleSituation, { label: string; className: string; order: number }> = {
  ate_24h: { label: 'Termina em 24h', className: 'border-red-200 bg-red-50 text-red-700', order: 0 },
  encerrado: { label: 'Encerrado', className: 'border-red-200 bg-red-50 text-red-700', order: 1 },
  ate_3d: { label: 'Até 3 dias', className: 'border-amber-200 bg-amber-50 text-amber-700', order: 2 },
  ate_7d: { label: 'Até 7 dias', className: 'border-sky-200 bg-sky-50 text-sky-700', order: 3 },
  no_prazo: { label: 'No prazo', className: 'border-emerald-200 bg-emerald-50 text-emerald-700', order: 4 },
  campanha_pausada: { label: 'Campanha pausada', className: 'border-gray-200 bg-gray-50 text-gray-600', order: 5 },
  pausado: { label: 'Pausado', className: 'border-gray-200 bg-gray-50 text-gray-600', order: 6 },
}

/** Entra no aviso do menu: termina em até 3 dias ou encerrou há menos de 3 dias sem outro conjunto no lugar. */
export function needsAttention(s: Pick<AdSchedule, 'situacao' | 'dias' | 'tem_substituto'>): boolean {
  if (s.situacao === 'ate_24h' || s.situacao === 'ate_3d') return true
  return s.situacao === 'encerrado' && Number(s.dias) > -3 && !s.tem_substituto
}

/** "em 2 dias e 3 h", "em 5 h", "há 3 dias" */
export function timeLeft(endIso: string, now: Date = new Date()): string {
  const min = Math.round((new Date(endIso).getTime() - now.getTime()) / 60_000)
  const abs = Math.abs(min)
  const days = Math.floor(abs / 1440)
  const hours = Math.floor((abs % 1440) / 60)
  const d = `${days} ${days === 1 ? 'dia' : 'dias'}`
  let text: string
  if (days >= 7 || (days > 0 && (hours === 0 || min < 0))) text = d
  else if (days > 0) text = `${d} e ${hours} h`
  else if (hours > 0) text = `${hours} h`
  else text = `${abs} min`
  return min >= 0 ? `em ${text}` : `há ${text}`
}

/** Link para renovar: edição no Gerenciador de Anúncios da Meta ou a campanha no Google Ads. */
export function adsManagerUrl(s: Pick<AdSchedule, 'nivel' | 'meta_id' | 'meta_account_id' | 'plataforma'>): string {
  if (s.plataforma === 'google') return `https://ads.google.com/aw/campaigns?campaignId=${encodeURIComponent(s.meta_id)}`
  const act = encodeURIComponent(s.meta_account_id)
  const id = encodeURIComponent(s.meta_id)
  return s.nivel === 'conjunto'
    ? `https://adsmanager.facebook.com/adsmanager/manage/adsets/edit?act=${act}&selected_adset_ids=${id}`
    : `https://adsmanager.facebook.com/adsmanager/manage/campaigns/edit?act=${act}&selected_campaign_ids=${id}`
}
