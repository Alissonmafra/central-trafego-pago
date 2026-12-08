/** Rótulo e cor pro `effective_status` de campanha/conjunto/anúncio do Meta — reflete o estado
 * real de veiculação (considera se um pai — conjunto/campanha — está pausado), não só o campo
 * `status` isolado. Valores reais confirmados na base (2026-09-09): ACTIVE, PAUSED,
 * CAMPAIGN_PAUSED, ADSET_PAUSED, WITH_ISSUES, DISAPPROVED, PENDING_BILLING_INFO. */
const META_STATUS_LABEL: Record<string, string> = {
  ACTIVE: 'Ativo',
  PAUSED: 'Pausado',
  CAMPAIGN_PAUSED: 'Pausado (campanha)',
  ADSET_PAUSED: 'Pausado (conjunto)',
  WITH_ISSUES: 'Com problemas',
  DISAPPROVED: 'Reprovado',
  PENDING_BILLING_INFO: 'Pendente (cobrança)',
  PENDING_REVIEW: 'Em análise',
  IN_PROCESS: 'Em processamento',
  ARCHIVED: 'Arquivado',
  DELETED: 'Excluído',
}

export function metaStatusLabel(status: string | null | undefined): string {
  if (!status) return '—'
  return META_STATUS_LABEL[status] ?? status
}

export type MetaStatusTone = 'active' | 'paused' | 'issue'

export function metaStatusTone(status: string | null | undefined): MetaStatusTone {
  if (status === 'ACTIVE') return 'active'
  if (status === 'WITH_ISSUES' || status === 'DISAPPROVED') return 'issue'
  return 'paused'
}

/** Rótulo pro `account_status` (nível de CONTA, não de anúncio) retornado pela Meta em
 * `/me/adaccounts` — códigos numéricos documentados na Marketing API. Diferente de
 * `effective_status` acima (esse é sobre campanha/conjunto/anúncio). Uma conta com qualquer
 * código != 1 teve a veiculação pausada pela própria Meta, sem depender de nada no nosso sistema
 * (caso real: "Academia Exemplo" ficou UNSETTLED em 2026-09-25 e sumiu da tela até isso ser corrigido). */
const META_ACCOUNT_STATUS_LABEL: Record<string, string> = {
  '1': 'Ativa',
  '2': 'Desabilitada pela Meta',
  '3': 'Fatura em aberto (UNSETTLED)',
  '7': 'Em análise de risco',
  '8': 'Pendente de liquidação',
  '9': 'Em período de carência',
  '100': 'Pendente de fechamento',
  '101': 'Fechada',
  '201': 'Ativa (grupo)',
  '202': 'Fechada (grupo)',
}

export function metaAccountStatusLabel(status: string | null | undefined): string {
  if (!status) return 'Status desconhecido'
  return META_ACCOUNT_STATUS_LABEL[status] ?? `Status ${status}`
}
