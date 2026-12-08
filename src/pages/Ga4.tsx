import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { Search, EyeOff, Undo2 } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { getGa4AccountsHealth, setGa4PropertyManaged } from '@/lib/api'
import { formatMetricValue } from '@/lib/metrics'
import { formatDateBR, formatRelativeTime } from '@/lib/period'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
import type { Ga4AccountHealth } from '@/types'

type SortKey = 'name' | 'sessions' | 'users' | 'events'

const SORT_LABELS: Record<SortKey, string> = {
  name: 'Nome',
  sessions: 'Mais sessões (7d)',
  users: 'Mais usuários (7d)',
  events: 'Mais eventos-chave (7d)',
}

// Sem-dados-recentes: propriedade ativa sem nenhum dado sincronizado nos últimos 3 dias —
// mesmo proxy honesto de "alerta" usado no Google Ads (não há um status de entrega no GA4).
function isStale(p: Ga4AccountHealth): boolean {
  if (!p.is_active) return false
  if (!p.last_data_date) return true
  const days = (Date.now() - new Date(p.last_data_date).getTime()) / 86_400_000
  return days > 3
}

export default function Ga4() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { data, isLoading } = useQuery({ queryKey: ['ga4-accounts-health'], queryFn: getGa4AccountsHealth })
  const [search, setSearch] = useState('')
  const [onlyStale, setOnlyStale] = useState(false)
  const [showUnmanaged, setShowUnmanaged] = useState(false)
  const [sort, setSort] = useState<SortKey>('name')

  const managedMutation = useMutation({
    mutationFn: ({ id, managed }: { id: number; managed: boolean }) => setGa4PropertyManaged(id, managed),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['ga4-accounts-health'] }),
  })

  const staleCount = (data ?? []).filter((r) => r.is_managed).filter(isStale).length
  const unmanagedCount = (data ?? []).filter((r) => !r.is_managed).length

  const filtered = useMemo(() => {
    let rows = data ?? []
    if (!showUnmanaged) rows = rows.filter((r) => r.is_managed)
    if (search.trim()) {
      const q = search.trim().toLowerCase()
      rows = rows.filter((r) => r.property_name.toLowerCase().includes(q))
    }
    if (onlyStale) rows = rows.filter(isStale)

    const list = [...rows]
    switch (sort) {
      case 'sessions':
        return list.sort((a, b) => b.sessions_7d - a.sessions_7d)
      case 'users':
        return list.sort((a, b) => b.users_7d - a.users_7d)
      case 'events':
        return list.sort((a, b) => b.key_events_7d - a.key_events_7d)
      default:
        return list.sort((a, b) => a.property_name.localeCompare(b.property_name))
    }
  }, [data, search, onlyStale, showUnmanaged, sort])

  return (
    <AppShell title="GA4" subtitle="Propriedades do Google Analytics 4 conectadas — leitura direta via Analytics Data API">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative w-64">
          <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
          <Input placeholder="Buscar propriedade..." className="pl-8" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={sort} onValueChange={(v) => setSort((v ?? 'name') as SortKey)}>
          <SelectTrigger className="w-56">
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
          onClick={() => setOnlyStale((v) => !v)}
          className={cn(
            'rounded-full border px-3 py-1.5 text-xs font-medium transition',
            onlyStale ? 'border-amber-300 bg-amber-50 text-amber-700' : 'border-border bg-card text-muted-foreground hover:bg-muted/50',
          )}
          title="Propriedade sem dado nos últimos 3 dias — verificar se o site/app ainda está enviando eventos"
        >
          {onlyStale ? `✓ Sem dados recentes (${staleCount})` : `Sem dados recentes (${staleCount})`}
        </button>
        {unmanagedCount > 0 && (
          <Button variant={showUnmanaged ? 'default' : 'outline'} size="sm" onClick={() => setShowUnmanaged((v) => !v)}>
            {showUnmanaged ? 'Mostrando removidas da gestão' : `Mostrar removidas da gestão (${unmanagedCount})`}
          </Button>
        )}
        <span className="ml-auto text-xs text-muted-foreground">{filtered.length} propriedade(s)</span>
      </div>

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Propriedade</TableHead>
              <TableHead>Conta GA4</TableHead>
              <TableHead className="text-right">Sessões (7d)</TableHead>
              <TableHead className="text-right">Usuários (7d)</TableHead>
              <TableHead className="text-right">Eventos-chave (7d)</TableHead>
              <TableHead className="text-right">Receita (7d)</TableHead>
              <TableHead>Última sincronização</TableHead>
              <TableHead className="text-right">Gestão</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading &&
              Array.from({ length: 6 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell colSpan={8}>
                    <Skeleton className="h-6 w-full" />
                  </TableCell>
                </TableRow>
              ))}
            {!isLoading && filtered.length === 0 && (
              <TableRow>
                <TableCell colSpan={8} className="py-10 text-center text-sm text-muted-foreground">
                  Nenhuma propriedade encontrada para esse filtro.
                </TableCell>
              </TableRow>
            )}
            {!isLoading &&
              filtered.map((p) => (
                <TableRow
                  key={p.ga4_property_id}
                  className={`cursor-pointer ${!p.is_managed ? 'opacity-50' : ''}`}
                  onClick={() => navigate(`/ga4/${p.ga4_property_id}`)}
                >
                  <TableCell className="font-medium">
                    {p.property_name}
                    {isStale(p) && (
                      <span
                        className="ml-1.5 inline-flex rounded-full border border-amber-200 bg-amber-50 px-1.5 py-0 align-middle text-[10px] font-medium text-amber-700"
                        title="Sem dado recente — verificar se o site/app ainda está enviando eventos"
                      >
                        sem dados recentes
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">{p.ga_account_name ?? '—'}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatMetricValue(p.sessions_7d, 'integer')}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatMetricValue(p.users_7d, 'integer')}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatMetricValue(p.key_events_7d, 'decimal')}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {p.revenue_7d > 0 ? formatMetricValue(p.revenue_7d, 'currency', p.currency_code ?? undefined) : '—'}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {p.last_synced_at ? formatRelativeTime(p.last_synced_at) : 'nunca'}
                  </TableCell>
                  <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="gap-1.5 text-xs"
                      disabled={managedMutation.isPending}
                      title={
                        p.is_managed
                          ? 'Remove da lista de propriedades sem desconectar — pode reativar quando quiser'
                          : `Removida da gestão${p.unmanaged_at ? ` em ${formatDateBR(p.unmanaged_at.slice(0, 10))}` : ''}`
                      }
                      onClick={() => managedMutation.mutate({ id: p.ga4_property_id, managed: !p.is_managed })}
                    >
                      {p.is_managed ? (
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
