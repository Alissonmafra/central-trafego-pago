import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { ArrowDown, ArrowUp, Minus, Search } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { getAccountsHealth, getAccountsPeriodMetrics } from '@/lib/api'
import { formatMetricValue, pctChange } from '@/lib/metrics'
import { previousPeriod, resolvePreset, type DateRange, type PeriodPreset } from '@/lib/period'
import { PeriodPicker } from '@/components/PeriodPicker'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'

type SortKey = 'spend_delta' | 'results_delta' | 'cpr_delta' | 'spend'

const SORT_LABELS: Record<SortKey, string> = {
  spend_delta: 'Maior variação de investimento',
  results_delta: 'Maior variação de resultados',
  cpr_delta: 'Maior variação de custo por resultado',
  spend: 'Maior investimento no período',
}

export default function Comparatives() {
  const navigate = useNavigate()
  const [preset, setPreset] = useState<PeriodPreset>('last7')
  const [customRange, setCustomRange] = useState<DateRange>()
  const period = resolvePreset(preset, customRange)
  const prevPeriod = previousPeriod(period)

  const { data: accounts, isLoading: loadingAccounts } = useQuery({ queryKey: ['accounts-health'], queryFn: getAccountsHealth })
  const { data: current, isLoading: loadingCurrent } = useQuery({
    queryKey: ['accounts-period-metrics', period.start, period.end],
    queryFn: () => getAccountsPeriodMetrics(period.start, period.end),
  })
  const { data: previous, isLoading: loadingPrev } = useQuery({
    queryKey: ['accounts-period-metrics', prevPeriod.start, prevPeriod.end],
    queryFn: () => getAccountsPeriodMetrics(prevPeriod.start, prevPeriod.end),
  })

  const [search, setSearch] = useState('')
  const [sortKey, setSortKey] = useState<SortKey>('spend_delta')

  const isLoading = loadingAccounts || loadingCurrent || loadingPrev

  const rows = useMemo(() => {
    const prevMap = new Map((previous ?? []).map((p) => [p.ad_account_id, p]))
    let list = (current ?? [])
      .filter((c) => c.spend > 0)
      .map((c) => {
        const acc = (accounts ?? []).find((a) => a.ad_account_id === c.ad_account_id)
        const prev = prevMap.get(c.ad_account_id)
        return {
          id: c.ad_account_id,
          name: acc?.account_name ?? `Conta #${c.ad_account_id}`,
          currency: acc?.currency,
          spend: c.spend,
          prevSpend: prev?.spend ?? 0,
          results: c.results,
          prevResults: prev?.results ?? 0,
          costPerResult: c.cost_per_result,
          prevCostPerResult: prev?.cost_per_result ?? null,
          spendDelta: pctChange(c.spend, prev?.spend ?? 0),
          resultsDelta: pctChange(c.results, prev?.results ?? 0),
          cprDelta: pctChange(c.cost_per_result, prev?.cost_per_result ?? null),
        }
      })
    if (search.trim()) {
      const q = search.trim().toLowerCase()
      list = list.filter((r) => r.name.toLowerCase().includes(q))
    }
    return list.sort((a, b) => {
      switch (sortKey) {
        case 'spend_delta':
          return Math.abs(b.spendDelta ?? 0) - Math.abs(a.spendDelta ?? 0)
        case 'results_delta':
          return Math.abs(b.resultsDelta ?? 0) - Math.abs(a.resultsDelta ?? 0)
        case 'cpr_delta':
          return Math.abs(b.cprDelta ?? 0) - Math.abs(a.cprDelta ?? 0)
        case 'spend':
          return b.spend - a.spend
      }
    })
  }, [current, previous, accounts, search, sortKey])

  return (
    <AppShell title="Comparativos" subtitle="Cada conta, período atual vs. período anterior, lado a lado">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative w-64">
          <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
          <Input placeholder="Buscar conta..." className="pl-8" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={sortKey} onValueChange={(v) => setSortKey((v ?? 'spend_delta') as SortKey)}>
          <SelectTrigger className="w-64">
            <SelectValue>{(v: SortKey) => SORT_LABELS[v]}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {Object.entries(SORT_LABELS).map(([k, label]) => (
              <SelectItem key={k} value={k}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <PeriodPicker value={preset} onChange={setPreset} showCompare={false} customRange={customRange} onCustomRangeChange={setCustomRange} />
        <span className="ml-auto text-xs text-muted-foreground">{rows.length} conta(s)</span>
      </div>

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Conta</TableHead>
              <TableHead className="text-right">Investimento (período)</TableHead>
              <TableHead className="text-right">Investimento (anterior)</TableHead>
              <TableHead className="text-right">Δ Investimento</TableHead>
              <TableHead className="text-right">Resultados</TableHead>
              <TableHead className="text-right">Δ Resultados</TableHead>
              <TableHead className="text-right">Custo/resultado</TableHead>
              <TableHead className="text-right">Δ Custo/resultado</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading &&
              Array.from({ length: 8 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell colSpan={8}>
                    <Skeleton className="h-6 w-full" />
                  </TableCell>
                </TableRow>
              ))}
            {!isLoading && rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={8} className="py-10 text-center text-sm text-muted-foreground">
                  Nenhuma conta com investimento nesse período.
                </TableCell>
              </TableRow>
            )}
            {!isLoading &&
              rows.map((r) => (
                <TableRow key={r.id} className="cursor-pointer" onClick={() => navigate(`/clientes/${r.id}`)}>
                  <TableCell className="font-medium">{r.name}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatMetricValue(r.spend, 'currency', r.currency ?? undefined)}</TableCell>
                  <TableCell className="text-right tabular-nums text-muted-foreground">
                    {formatMetricValue(r.prevSpend, 'currency', r.currency ?? undefined)}
                  </TableCell>
                  <TableCell className="text-right">
                    <DeltaBadge value={r.spendDelta} />
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{formatMetricValue(r.results, 'decimal')}</TableCell>
                  <TableCell className="text-right">
                    <DeltaBadge value={r.resultsDelta} positiveIsGood />
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatMetricValue(r.costPerResult, 'currency', r.currency ?? undefined)}
                  </TableCell>
                  <TableCell className="text-right">
                    <DeltaBadge value={r.cprDelta} positiveIsGood={false} />
                  </TableCell>
                </TableRow>
              ))}
          </TableBody>
        </Table>
      </div>
    </AppShell>
  )
}

function DeltaBadge({ value, positiveIsGood }: { value: number | null; positiveIsGood?: boolean }) {
  if (value === null || !Number.isFinite(value)) return <span className="text-xs text-muted-foreground">—</span>
  const good = positiveIsGood === undefined ? null : positiveIsGood ? value >= 0 : value <= 0
  const color = good === null ? 'text-muted-foreground' : good ? 'text-emerald-600' : 'text-red-600'
  const Icon = value > 0 ? ArrowUp : value < 0 ? ArrowDown : Minus
  return (
    <span className={`inline-flex items-center gap-0.5 text-xs font-medium tabular-nums ${color}`}>
      <Icon className="size-3" />
      {Math.abs(value).toFixed(1)}%
    </span>
  )
}
