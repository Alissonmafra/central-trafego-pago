// Classificação pago x orgânico a partir do sessionDefaultChannelGroup do GA4 — enum fechado
// documentado pelo Google. "Unassigned"/qualquer valor não reconhecido cai em 'other', nunca
// forçado pra um dos dois lados (seção 14 do briefing).
export type PaidOrganic = 'paid' | 'organic' | 'other'

const PAID_CHANNELS = new Set(['Paid Search', 'Paid Social', 'Paid Video', 'Paid Shopping', 'Paid Other', 'Display', 'Cross-network'])
const ORGANIC_CHANNELS = new Set(['Organic Search', 'Organic Social', 'Organic Video', 'Organic Shopping', 'Direct', 'Referral', 'Email', 'Affiliates', 'SMS', 'Mobile Push Notifications', 'Audio'])

export function classifyPaidOrganic(channelGroup: string): PaidOrganic {
  if (PAID_CHANNELS.has(channelGroup)) return 'paid'
  if (ORGANIC_CHANNELS.has(channelGroup)) return 'organic'
  return 'other'
}

export const PAID_ORGANIC_LABEL: Record<PaidOrganic, string> = {
  paid: 'Pago',
  organic: 'Orgânico',
  other: 'Outro / não atribuído',
}
