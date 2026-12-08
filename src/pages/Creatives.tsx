import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Search } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { getAccountsHealth, getCreativesPeriodAll } from '@/lib/api'
import { aggregateCreatives } from '@/lib/aggregate'
import { resolvePreset, type DateRange, type PeriodPreset } from '@/lib/period'
import { PeriodPicker } from '@/components/PeriodPicker'
import { CreativeCard } from '@/components/CreativeCard'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'

type RankKey = 'spend' | 'results' | 'cost_per_result' | 'ctr' | 'hook_rate' | 'hold_rate'

const RANK_OPTIONS: { value: RankKey; label: string }[] = [
  { value: 'spend', label: 'Maior investimento' },
  { value: 'results', label: 'Mais resultados' },
  { value: 'cost_per_result', label: 'Menor custo por resultado' },
  { value: 'ctr', label: 'Maior CTR' },
  { value: 'hook_rate', label: 'Maior Hook Rate' },
  { value: 'hold_rate', label: 'Maior Hold Rate' },
]

export default function Creatives() {
  const [preset, setPreset] = useState<PeriodPreset>('last7')
  const [customRange, setCustomRange] = useState<DateRange>()
  const period = resolvePreset(preset, customRange)

  const { data, isLoading } = useQuery({
    queryKey: ['creatives-period-all', period.start, period.end],
    queryFn: () => getCreativesPeriodAll(period.start, period.end),
  })
  const { data: accounts } = useQuery({ queryKey: ['accounts-health'], queryFn: getAccountsHealth })

  const metaAccountIdByAccount = useMemo(() => {
    const map = new Map<number, string>()
    for (const a of accounts ?? []) map.set(a.ad_account_id, a.meta_account_id)
    return map
  }, [accounts])

  const [search, setSearch] = useState('')
  const [accountFilter, setAccountFilter] = useState('all')
  const [rank, setRank] = useState<RankKey>('spend')

  const creatives = useMemo(() => {
    return aggregateCreatives(data ?? []).map((c) => ({ ...c, metaAccountId: c.accountId ? metaAccountIdByAccount.get(c.accountId) : undefined }))
  }, [data, metaAccountIdByAccount])

  const accountOptions = useMemo(() => {
    const map = new Map<number, string>()
    for (const c of creatives) if (c.accountId && c.accountName) map.set(c.accountId, c.accountName)
    return [...map.entries()].sort((a, b) => a[1].localeCompare(b[1]))
  }, [creatives])

  const rows = useMemo(() => {
    let list = creatives
    if (search.trim()) {
      const q = search.trim().toLowerCase()
      list = list.filter((c) => c.name.toLowerCase().includes(q) || (c.accountName ?? '').toLowerCase().includes(q))
    }
    if (accountFilter !== 'all') list = list.filter((c) => String(c.accountId) === accountFilter)
    return [...list].sort((a, b) => {
      switch (rank) {
        case 'spend':
          return b.spend - a.spend
        case 'results':
          return b.results - a.results
        case 'cost_per_result':
          return (a.costPerResult ?? Infinity) - (b.costPerResult ?? Infinity)
        case 'ctr':
          return (b.ctr ?? -1) - (a.ctr ?? -1)
        case 'hook_rate':
          return (b.hookRate ?? -1) - (a.hookRate ?? -1)
        case 'hold_rate':
          return (b.holdRate ?? -1) - (a.holdRate ?? -1)
      }
    })
  }, [creatives, search, accountFilter, rank])

  return (
    <AppShell title="Criativos" subtitle="Biblioteca de criativos com gasto no período, de todas as contas">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative w-64">
          <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
          <Input placeholder="Buscar criativo ou conta..." className="pl-8" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={accountFilter} onValueChange={(v) => setAccountFilter(v ?? 'all')}>
          <SelectTrigger className="w-56">
            <SelectValue>{(v: string) => (v === 'all' ? 'Todas as contas' : accountOptions.find(([id]) => String(id) === v)?.[1])}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas as contas</SelectItem>
            {accountOptions.map(([id, name]) => (
              <SelectItem key={id} value={String(id)}>
                {name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={rank} onValueChange={(v) => setRank((v ?? 'spend') as RankKey)}>
          <SelectTrigger className="w-56">
            <SelectValue>{(v: RankKey) => RANK_OPTIONS.find((o) => o.value === v)?.label}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {RANK_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <PeriodPicker value={preset} onChange={setPreset} showCompare={false} customRange={customRange} onCustomRangeChange={setCustomRange} />
        <span className="ml-auto text-xs text-muted-foreground">{rows.length} criativo(s)</span>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {Array.from({ length: 15 }).map((_, i) => (
            <Skeleton key={i} className="aspect-[3/4] rounded-xl" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-20 text-center">
          <p className="text-sm font-medium">Nenhum criativo com gasto nesse período.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {rows.map((c) => (
            <CreativeCard key={`${c.accountId}-${c.adId}`} creative={c} />
          ))}
        </div>
      )}
    </AppShell>
  )
}
