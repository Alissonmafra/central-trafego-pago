import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { AppShell } from '@/components/layout/AppShell'
import { ActiveCounts } from '@/components/ActiveCounts'
import { getAccountsHealth, setAccountManaged } from '@/lib/api'
import { STATUS_RULES, StatusBadge, StatusReasons } from '@/components/StatusBadge'
import { formatMetricValue } from '@/lib/metrics'
import { formatDateBR } from '@/lib/period'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'
import { Search, EyeOff, Undo2, AlertTriangle } from 'lucide-react'
import { metaAccountStatusLabel } from '@/lib/metaStatus'
import type { AccountHealth, AccountStatus } from '@/types'

const STATUS_FILTERS: { value: AccountStatus | 'all'; label: string }[] = [
  { value: 'all', label: 'Todos os status' },
  { value: 'red', label: 'Precisam de atenção' },
  { value: 'yellow', label: 'Para observar' },
  { value: 'green', label: 'Saudáveis' },
  { value: 'gray', label: 'Sem veiculação' },
]

// Entra quem tem campanha ativa e também quem está em vermelho: conta bloqueada costuma ficar sem
// campanha ativa e não pode sumir da lista.
function isListed(r: AccountHealth) {
  return r.active_campaigns_count > 0 || r.status === 'red'
}

export default function Clients() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { data, isLoading } = useQuery({ queryKey: ['accounts-health'], queryFn: getAccountsHealth })
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<AccountStatus | 'all'>('all')
  const [showUnmanaged, setShowUnmanaged] = useState(false)

  const managedMutation = useMutation({
    mutationFn: ({ id, managed }: { id: number; managed: boolean }) => setAccountManaged(id, managed),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['accounts-health'] }),
  })

  const filtered = useMemo(() => {
    let rows = (data ?? []).filter(isListed)
    if (!showUnmanaged) rows = rows.filter((r) => r.is_managed)
    if (search.trim()) {
      const q = search.trim().toLowerCase()
      rows = rows.filter((r) => r.account_name.toLowerCase().includes(q))
    }
    if (statusFilter !== 'all') {
      rows = rows.filter((r) => r.status === statusFilter)
    }
    return [...rows].sort((a, b) => a.account_name.localeCompare(b.account_name))
  }, [data, search, statusFilter, showUnmanaged])

  // soma do que está na lista (respeita busca e filtro)
  const sum = (k: 'campanhas_ativas' | 'campanhas_rodando' | 'conjuntos_ativos' | 'conjuntos_rodando' | 'anuncios_ativos' | 'anuncios_rodando') => filtered.reduce((t, r) => t + Number(r[k] ?? 0), 0)
  const totals = [
    { label: 'Campanhas ativas', active: sum('campanhas_ativas'), running: sum('campanhas_rodando') },
    { label: 'Conjuntos ativos', active: sum('conjuntos_ativos'), running: sum('conjuntos_rodando') },
    { label: 'Anúncios ativos', active: sum('anuncios_ativos'), running: sum('anuncios_rodando') },
  ]
  const unmanagedCount = (data ?? []).filter((r) => isListed(r) && !r.is_managed).length

  return (
    <AppShell title="Clientes" subtitle="Todas as contas de anúncios gerenciadas pela agência">
      <div className="mb-4">
        <ActiveCounts loading={isLoading} items={totals} />
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative w-64">
          <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
          <Input placeholder="Buscar cliente..." className="pl-8" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as AccountStatus | 'all')}>
          <SelectTrigger className="w-52">
            <SelectValue>{(v: AccountStatus | 'all') => STATUS_FILTERS.find((s) => s.value === v)?.label}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {STATUS_FILTERS.map((s) => (
              <SelectItem key={s.value} value={s.value}>
                {s.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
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
          {STATUS_RULES.map((r) => (
            <div key={r.status}>
              <StatusBadge status={r.status} />
              <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-muted-foreground">
                {r.rules.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <p className="pb-2 text-xs text-muted-foreground">
          "Normal" é a média da própria conta nos 28 dias anteriores. Só contam dias completos, e o custo considera apenas campanhas de conversa, lead e venda.
        </p>
      </details>

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Cliente</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right" title="Campanhas ligadas e dentro do prazo">Campanhas</TableHead>
              <TableHead className="text-right" title="Conjuntos ligados e dentro do prazo">Conjuntos</TableHead>
              <TableHead className="text-right" title="Anúncios ligados em conjuntos ativos">Anúncios</TableHead>
              <TableHead className="text-right">Gasto (7d)</TableHead>
              <TableHead className="text-right" title="Conversas, leads e vendas em 7 dias completos (sem hoje). Campanhas de seguidores e engajamento não entram.">
                Resultados (7d)
              </TableHead>
              <TableHead className="text-right">Custo/resultado</TableHead>
              <TableHead className="text-right" title="Conjuntos com orçamento total configurado que estão pausados — provavelmente porque o período do orçamento terminou">
                Pausados
              </TableHead>
              <TableHead className="text-right">Alertas</TableHead>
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
                  Nenhum cliente encontrado para esse filtro.
                </TableCell>
              </TableRow>
            )}
            {!isLoading &&
              filtered.map((a) => (
                <TableRow
                  key={a.ad_account_id}
                  className={`cursor-pointer ${!a.is_managed ? 'opacity-50' : ''}`}
                  onClick={() => navigate(`/clientes/${a.ad_account_id}`)}
                >
                  <TableCell className="font-medium">
                    <div className="flex items-center gap-1.5">
                      {a.account_name}
                      {!a.is_active && (
                        <span
                          className="inline-flex shrink-0 items-center gap-1 rounded-full border border-red-200 bg-red-50 px-1.5 py-0.5 text-[10px] font-medium text-red-700"
                          title={`A Meta reporta essa conta como "${metaAccountStatusLabel(a.account_status)}" — provavelmente a veiculação dos anúncios está pausada até isso ser resolvido diretamente na Meta.`}
                        >
                          <AlertTriangle className="size-3" />
                          {metaAccountStatusLabel(a.account_status)}
                        </span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={a.status} />
                    <StatusReasons reasons={a.status_reasons} className="max-w-72 whitespace-normal" />
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{a.campanhas_ativas || '—'}</TableCell>
                  <TableCell className="text-right tabular-nums">{a.conjuntos_ativos || '—'}</TableCell>
                  <TableCell className="text-right tabular-nums">{a.anuncios_ativos || '—'}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatMetricValue(a.spend_7d, 'currency', a.currency ?? undefined)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{(a.goal_spend_7d ?? 0) > 0 ? formatMetricValue(a.goal_results_7d ?? 0, 'decimal') : '—'}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatMetricValue(a.goal_cost_7d, 'currency', a.currency ?? undefined)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {a.paused_budget_adsets_count > 0 ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700">
                        ⏸ {a.paused_budget_adsets_count}
                      </span>
                    ) : (
                      '—'
                    )}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {a.high_anomalies_3d + a.medium_anomalies_3d || '—'}
                  </TableCell>
                  <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="gap-1.5 text-xs"
                      disabled={managedMutation.isPending}
                      title={
                        a.is_managed
                          ? 'Remove da lista de clientes sem desvincular a conta da BM na Meta — pode reativar quando quiser'
                          : `Removida da gestão${a.unmanaged_at ? ` em ${formatDateBR(a.unmanaged_at.slice(0, 10))}` : ''}`
                      }
                      onClick={() => managedMutation.mutate({ id: a.ad_account_id, managed: !a.is_managed })}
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
