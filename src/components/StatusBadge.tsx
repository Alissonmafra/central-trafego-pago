import { cn } from '@/lib/utils'
import type { AccountStatus } from '@/types'

const CONFIG: Record<AccountStatus, { label: string; dot: string; badge: string }> = {
  red: { label: 'Atenção urgente', dot: 'bg-red-500', badge: 'bg-red-50 text-red-700 border-red-200' },
  yellow: { label: 'Observar', dot: 'bg-amber-500', badge: 'bg-amber-50 text-amber-700 border-amber-200' },
  green: { label: 'Saudável', dot: 'bg-emerald-500', badge: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  gray: { label: 'Sem veiculação', dot: 'bg-gray-400', badge: 'bg-gray-50 text-gray-600 border-gray-200' },
}

export function StatusDot({ status, className }: { status: AccountStatus; className?: string }) {
  return <span className={cn('inline-block size-2.5 rounded-full', CONFIG[status].dot, className)} />
}

export function StatusBadge({ status }: { status: AccountStatus }) {
  const c = CONFIG[status]
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium', c.badge)}>
      <StatusDot status={status} />
      {c.label}
    </span>
  )
}

// Motivo do status em uma linha (o restante aparece ao passar o mouse).
export function StatusReasons({ reasons, className }: { reasons: string[] | null; className?: string }) {
  if (!reasons || reasons.length === 0) return null
  return (
    <div className={cn('mt-1 text-[11px] leading-snug text-muted-foreground', className)}>
      {reasons.map((r) => (
        <p key={r}>{r}</p>
      ))}
    </div>
  )
}

// Explica a regra de cada cor — a fonte da regra é a view v_account_status (sql/account_status.sql).
export const STATUS_RULES: { status: AccountStatus; rules: string[] }[] = [
  {
    status: 'red',
    rules: [
      'Conta bloqueada, desativada ou com pagamento pendente na Meta',
      'Saldo zerado ou menor que 1 dia de gasto, com campanha para rodar',
      'Campanha ativa sem gastar há 2 dias completos',
      'R$ 100 ou mais em 7 dias (e 2x o custo normal) sem nenhum resultado',
      'Todos os conjuntos ativos terminam em menos de 24 horas',
      'Custo por resultado 2x ou mais que o normal',
    ],
  },
  {
    status: 'yellow',
    rules: [
      'Saldo para menos de 3 dias',
      'Custo por resultado de 30% a 99% acima do normal',
      'Algum conjunto com orçamento total termina em até 3 dias',
      'Período da campanha terminou nos últimos 7 dias',
      'Gasto do mês passou do orçamento mensal',
    ],
  },
  { status: 'green', rules: ['Está veiculando e nenhuma regra acima disparou'] },
  { status: 'gray', rules: ['Nenhum conjunto ativo no período ou sem veicular há mais de 14 dias'] },
]

export function statusLabel(status: AccountStatus) {
  return CONFIG[status].label
}
