import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { Search, EyeOff, Undo2 } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { ActiveCounts } from '@/components/ActiveCounts'
import { StatusBadge, StatusReasons } from '@/components/StatusBadge'
import { getGoogleAdsAccountsHealth, setGoogleAccountManaged } from '@/lib/api'
import { formatMetricValue } from '@/lib/metrics'
import { formatDateBR, formatRelativeTime } from '@/lib/period'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
import { GOOGLE_STATUS_RULES } from '@/lib/googleAds/situation'
import type { AccountStatus, GoogleAdsAccountHealth } from '@/types'

type StatusFilter = AccountStatus | 'all'
type SortKey = 'status' | 'name' | 'spend' | 'cpa' | 'performance'

const STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'Todos os status' },
  { value: 'red', label: 'Precisam de atenção' },
  { value: 'yellow', label: 'Para observar' },
  { value: 'green', label: 'Saudáveis' },
  { value: 'gray', label: 'Sem veiculação' },
]
const STATUS_ORDER: AccountStatus[] = ['red', 'yellow', 'green', 'gray']

const SORT_LABELS: Record<SortKey, string> = {
  status: 'Status (mais urgente primeiro)',
  name: 'Nome',
  spend: 'Maior investimento (7d)',
  cpa: 'Maior CPA (7d)',
  performance: 'Melhor performance (7d)',
}

// limiar de saldo crítico — mesmo princípio do Financeiro (Meta): <2 dias de fôlego no ritmo
// atual, ou saldo <=0. Só se aplica a contas pré-pagas de fato (account_budget com limite
// finito) — contas pós-pagas (approved_spending_limit_type='INFINITE') não têm esse conceito.
function isBalanceCritical(account: GoogleAdsAccountHealth): boolean {
  if (!account.is_prepaid) return false
  if (account.balance_amount != null && account.balance_amount <= 0) return true
  return account.days_of_balance != null && account.days_of_balance < 2
}

export default function GoogleAds() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { data, isLoading } = useQuery({ queryKey: ['google-ads-accounts-health'], queryFn: getGoogleAdsAccountsHealth })
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<StatusFilter>('all')
  const [onlyCriticalBalance, setOnlyCriticalBalance] = useState(false)
  const [showUnmanaged, setShowUnmanaged] = useState(false)
  const [sort, setSort] = useState<SortKey>('status')

  const managedMutation = useMutation({
    mutationFn: ({ id, managed }: { id: number; managed: boolean }) => setGoogleAccountManaged(id, managed),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['google-ads-accounts-health'] }),
  })

  const managedAccounts = (data ?? []).filter((r) => r.is_managed)
  const criticalBalanceCount = managedAccounts.filter(isBalanceCritical).length
  const unmanagedCount = (data ?? []).filter((r) => !r.is_managed).length

  const filtered = useMemo(() => {
    let rows = data ?? []
    if (!showUnmanaged) rows = rows.filter((r) => r.is_managed)
    if (search.trim()) {
      const q = search.trim().toLowerCase()
      rows = rows.filter((r) => r.account_name.toLowerCase().includes(q))
    }
    if (status !== 'all') rows = rows.filter((r) => r.health === status)
    if (onlyCriticalBalance) rows = rows.filter(isBalanceCritical)

    const list = [...rows]
    switch (sort) {
      case 'spend':
        return list.sort((a, b) => b.spend_7d - a.spend_7d)
      case 'cpa':
        return list.sort((a, b) => {
          const cpaA = a.conversions_7d > 0 ? a.spend_7d / a.conversions_7d : -1
          const cpaB = b.conversions_7d > 0 ? b.spend_7d / b.conversions_7d : -1
          return cpaB - cpaA
        })
      case 'performance':
        return list.sort((a, b) => b.conversions_7d - a.conversions_7d)
      case 'status':
        return list.sort((a, b) => STATUS_ORDER.indexOf(a.health) - STATUS_ORDER.indexOf(b.health) || b.spend_7d - a.spend_7d)
      default:
        return list.sort((a, b) => a.account_name.localeCompare(b.account_name))
    }
  }, [data, search, status, onlyCriticalBalance, showUnmanaged, sort])

  // soma do que está na lista (respeita busca e filtros)
  const sum = (k: 'campanhas_ativas' | 'campanhas_rodando' | 'grupos_ativos' | 'grupos_rodando' | 'anuncios_ativos' | 'anuncios_rodando') => filtered.reduce((t, r) => t + Number(r[k] ?? 0), 0)
  const totals = [
    { label: 'Campanhas ativas', active: sum('campanhas_ativas'), running: sum('campanhas_rodando') },
    { label: 'Grupos ativos', active: sum('grupos_ativos'), running: sum('grupos_rodando') },
    { label: 'Anúncios ativos', active: sum('anuncios_ativos'), running: sum('anuncios_rodando') },
  ]

  return (
    <AppShell title="Google Ads" subtitle="Contas de Google Ads vinculadas via MCC — AGENCIA ADS">
      <div className="mb-4">
        <ActiveCounts loading={isLoading} items={totals} />
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative w-64">
          <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
          <Input placeholder="Buscar conta..." className="pl-8" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={status} onValueChange={(v) => setStatus((v ?? 'all') as StatusFilter)}>
          <SelectTrigger className="w-52">
            <SelectValue>{(v: StatusFilter) => STATUS_FILTERS.find((x) => x.value === v)?.label}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {STATUS_FILTERS.map((x) => <SelectItem key={x.value} value={x.value}>{x.label}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={sort} onValueChange={(v) => setSort((v ?? 'name') as SortKey)}>
          <SelectTrigger className="w-64">
            <SelectValue>{(v: SortKey) => SORT_LABELS[v]}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {(Object.keys(SORT_LABELS) as SortKey[]).map((k) => (
              <SelectItem key={k} value={k}>
                {SORT_LABELS[k]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <button
          type="button"
          onClick={() => setOnlyCriticalBalance((v) => !v)}
          className={cn(
            'rounded-full border px-3 py-1.5 text-xs font-medium transition',
            onlyCriticalBalance ? 'border-red-300 bg-red-50 text-red-700' : 'border-border bg-card text-muted-foreground hover:bg-muted/50',
          )}
          title="Contas pré-pagas (saldo real, via account_budget) com saldo esgotado ou menos de 2 dias de fôlego no ritmo atual"
        >
          {onlyCriticalBalance ? `✓ Saldo crítico (${criticalBalanceCount})` : `Saldo crítico (${criticalBalanceCount})`}
        </button>
        {unmanagedCount > 0 && (
          <Button variant={showUnmanaged ? 'default' : 'outline'} size="sm" onClick={() => setShowUnmanaged((v) => !v)}>
            {showUnmanaged ? 'Mostrando removidas da gestão' : `Mostrar removidas da gestão (${unmanagedCount})`}
          </Button>
        )}
        <span className="ml-auto text-xs text-muted-foreground">{filtered.length} conta(s)</span>
      </div>

      <details className="mb-4 rounded-lg border bg-card px-4 py-2 text-sm">
        <summary className="cursor-pointer font-medium">Como o status é definido</summary>
        <div className="mt-3 grid gap-4 pb-2 md:grid-cols-2 xl:grid-cols-4">
          {GOOGLE_STATUS_RULES.map((r) => (
            <div key={r.status}>
              <StatusBadge status={r.status} />
              <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-muted-foreground">
                {r.rules.map((x) => <li key={x}>{x}</li>)}
              </ul>
            </div>
          ))}
        </div>
        <p className="pb-2 text-xs text-muted-foreground">
          "Normal" é a média da própria conta nos 28 dias anteriores. Só contam dias completos, e campanhas de vídeo e alcance não são cobradas por conversão. Estar limitada pelo orçamento não muda a cor.
        </p>
      </details>

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Conta</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right" title="Campanhas ligadas e dentro do prazo">Campanhas</TableHead>
              <TableHead className="text-right" title="Grupos ligados em campanhas ativas">Grupos</TableHead>
              <TableHead className="text-right" title="Anúncios ligados em grupos ativos">Anúncios</TableHead>
              <TableHead className="text-right" title="7 dias completos, sem hoje">Gasto (7d)</TableHead>
              <TableHead className="text-right" title="7 dias completos, sem hoje">Conversões (7d)</TableHead>
              <TableHead className="text-right">Custo/conversão</TableHead>
              <TableHead className="text-right">Cliques (7d)</TableHead>
              <TableHead>Atualizada</TableHead>
              <TableHead className="text-right">Gestão</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading &&
              Array.from({ length: 6 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell colSpan={11}>
                    <Skeleton className="h-6 w-full" />
                  </TableCell>
                </TableRow>
              ))}
            {!isLoading && filtered.length === 0 && (
              <TableRow>
                <TableCell colSpan={11} className="py-10 text-center text-sm text-muted-foreground">
                  Nenhuma conta encontrada para esse filtro.
                </TableCell>
              </TableRow>
            )}
            {!isLoading &&
              filtered.map((a) => (
                <TableRow
                  key={a.google_ads_account_id}
                  className={`cursor-pointer ${!a.is_managed ? 'opacity-50' : ''}`}
                  onClick={() => navigate(`/google-ads/${a.google_ads_account_id}`)}
                >
                  <TableCell className="font-medium">
                    {a.account_name}
                    {isBalanceCritical(a) && (
                      <span
                        className="ml-1.5 inline-flex rounded-full border border-red-200 bg-red-50 px-1.5 py-0 align-middle text-[10px] font-medium text-red-700"
                        title={
                          a.balance_amount != null
                            ? `Saldo pré-pago: ${formatMetricValue(a.balance_amount, 'currency', a.currency ?? undefined)}`
                            : 'Saldo pré-pago crítico'
                        }
                      >
                        saldo crítico
                      </span>
                    )}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={a.health} />
                    <StatusReasons reasons={a.status_reasons} className="max-w-72 whitespace-normal" />
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{a.campanhas_ativas || '—'}</TableCell>
                  <TableCell className="text-right tabular-nums">{a.grupos_ativos || '—'}</TableCell>
                  <TableCell className="text-right tabular-nums">{a.anuncios_ativos || '—'}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatMetricValue(a.spend_7d, 'currency', a.currency ?? undefined)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{formatMetricValue(a.conversions_7d, 'decimal')}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatMetricValue(a.conversions_7d > 0 ? a.spend_7d / a.conversions_7d : null, 'currency', a.currency ?? undefined)}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatMetricValue(a.clicks_7d, 'integer')}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {a.last_synced_at ? formatRelativeTime(a.last_synced_at) : 'nunca'}
                  </TableCell>
                  <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="gap-1.5 text-xs"
                      disabled={managedMutation.isPending}
                      title={
                        a.is_managed
                          ? 'Remove da lista de contas sem desvincular do MCC — pode reativar quando quiser'
                          : `Removida da gestão${a.unmanaged_at ? ` em ${formatDateBR(a.unmanaged_at.slice(0, 10))}` : ''}`
                      }
                      onClick={() => managedMutation.mutate({ id: a.google_ads_account_id, managed: !a.is_managed })}
                    >
                      {a.is_managed ? (
                        <>
                          <EyeOff className="size-3.5" /> Remover
                        </>
                      ) : (
                        <>
                          <Undo2 className="size-3.5" /> Reativar
                        </>
                      )}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
          </TableBody>
        </Table>
      </div>
    </AppShell>
  )
}
