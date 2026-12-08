import type { AlertCategory, AnomalyRow } from '@/types'

export const CATEGORY_LABEL: Record<AlertCategory, string> = {
  PERFORMANCE: 'Performance',
  CRIATIVO: 'Criativo',
  ORCAMENTO: 'Orçamento',
  SALDO: 'Saldo',
  RASTREAMENTO: 'Rastreamento',
  SEM_DADOS: 'Sem dados',
  CONVERSAO: 'Conversão',
  GASTO: 'Gasto',
  PAGAMENTO: 'Pagamento',
}

/** Áreas mostradas como cartão em Diagnósticos — precisa cobrir todas as categorias de alerta. */
export const ALERT_GROUPS: { category: AlertCategory; label: string }[] = [
  { category: 'PERFORMANCE', label: 'Performance' },
  { category: 'CRIATIVO', label: 'Criativos' },
  { category: 'CONVERSAO', label: 'Conversão' },
  { category: 'ORCAMENTO', label: 'Orçamento' },
  { category: 'SALDO', label: 'Saldo' },
  { category: 'RASTREAMENTO', label: 'Rastreamento' },
  { category: 'GASTO', label: 'Gasto' },
  { category: 'PAGAMENTO', label: 'Pagamento' },
  { category: 'SEM_DADOS', label: 'Sem dados' },
]

export function severityRank(s: string) {
  return s === 'high' ? 2 : s === 'medium' ? 1 : 0
}

/** Abertos primeiro; depois Alta, Média, Baixa; depois os mais novos. */
export function compareAlerts(a: AnomalyRow, b: AnomalyRow) {
  return Number(a.resolved) - Number(b.resolved) || severityRank(b.severity) - severityRank(a.severity) || b.date.localeCompare(a.date)
}

export const SEVERITY_LABEL: Record<string, string> = { high: 'Alta', medium: 'Média', low: 'Baixa' }

export const SEVERITY_STYLE: Record<string, string> = {
  high: 'bg-red-50 text-red-700 border-red-200',
  medium: 'bg-amber-50 text-amber-700 border-amber-200',
  low: 'bg-gray-50 text-gray-600 border-gray-200',
}
