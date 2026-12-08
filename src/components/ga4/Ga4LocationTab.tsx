import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getGa4GeoDaily } from '@/lib/api'
import { formatMetricValue } from '@/lib/metrics'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'

type Granularity = 'region' | 'city'
type SortKey = 'volume' | 'rate' | 'revenue'
const SORT_LABELS: Record<SortKey, string> = { volume: 'Maior volume', rate: 'Melhor taxa', revenue: 'Maior receita' }
const MIN_SESSIONS_FOR_RATE = 10

interface Row {
  key: string
  label: string
  sessions: number
  activeUsers: number
  engagedSessions: number
  keyEvents: number
  totalRevenue: number
}

export function Ga4LocationTab({ propertyId, start, end, currency }: { propertyId: number; start: string; end: string; currency?: string }) {
  const [granularity, setGranularity] = useState<Granularity>('region')
  const [sort, setSort] = useState<SortKey>('volume')
  const { data, isLoading } = useQuery({
    queryKey: ['ga4-geo-daily', propertyId, start, end],
    queryFn: () => getGa4GeoDaily(propertyId, start, end),
  })

  const rows = useMemo<Row[]>(() => {
    const map = new Map<string, Row>()
    for (const r of data ?? []) {
      const label = granularity === 'region' ? r.region : r.city
      const key = granularity === 'region' ? r.region : `${r.city}::${r.region}`
      const cur = map.get(key) ?? { key, label: granularity === 'city' && r.region !== '(not set)' ? `${label} (${r.region})` : label, sessions: 0, activeUsers: 0, engagedSessions: 0, keyEvents: 0, totalRevenue: 0 }
      cur.sessions += Number(r.sessions) || 0
      cur.activeUsers += Number(r.active_users) || 0
      cur.engagedSessions += Number(r.engaged_sessions) || 0
      cur.keyEvents += Number(r.key_events) || 0
      cur.totalRevenue += Number(r.total_revenue) || 0
      map.set(key, cur)
    }
    const list = [...map.values()]
    switch (sort) {
      case 'rate':
        return list.filter((r) => r.sessions >= MIN_SESSIONS_FOR_RATE).sort((a, b) => b.keyEvents / b.sessions - a.keyEvents / a.sessions)
      case 'revenue':
        return list.sort((a, b) => b.totalRevenue - a.totalRevenue)
      default:
        return list.sort((a, b) => b.sessions - a.sessions)
    }
  }, [data, granularity, sort])

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="flex gap-1.5">
          <Button size="sm" variant={granularity === 'region' ? 'default' : 'outline'} onClick={() => setGranularity('region')}>
            Estados
          </Button>
          <Button size="sm" variant={granularity === 'city' ? 'default' : 'outline'} onClick={() => setGranularity('city')}>
            Cidades
          </Button>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(SORT_LABELS) as SortKey[]).map((k) => (
            <Button key={k} size="sm" variant={sort === k ? 'default' : 'outline'} onClick={() => setSort(k)}>
              {SORT_LABELS[k]}
            </Button>
          ))}
        </div>
      </div>

      {sort === 'rate' && (
        <p className="mb-2 text-xs text-muted-foreground">
          Só considera locais com pelo menos {MIN_SESSIONS_FOR_RATE} sessões no período — amostra pequena não vira "melhor lugar".
        </p>
      )}

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{granularity === 'region' ? 'Estado' : 'Cidade'}</TableHead>
              <TableHead className="text-right">Usuários</TableHead>
              <TableHead className="text-right">Sessões</TableHead>
              <TableHead className="text-right">Taxa de engajamento</TableHead>
              <TableHead className="text-right">Eventos principais</TableHead>
              <TableHead className="text-right">Taxa de conversão</TableHead>
              <TableHead className="text-right">Receita</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading &&
              Array.from({ length: 6 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell colSpan={7}>
                    <Skeleton className="h-6 w-full" />
                  </TableCell>
                </TableRow>
              ))}
            {!isLoading && rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="py-10 text-center text-sm text-muted-foreground">
                  Sem dados nesse período.
                </TableCell>
              </TableRow>
            )}
            {!isLoading &&
              rows.map((r) => {
                const engRate = r.sessions > 0 ? (r.engagedSessions / r.sessions) * 100 : null
                const convRate = r.sessions > 0 ? (r.keyEvents / r.sessions) * 100 : null
                return (
                  <TableRow key={r.key}>
                    <TableCell className="font-medium">{r.label}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMetricValue(r.activeUsers, 'integer')}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMetricValue(r.sessions, 'integer')}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMetricValue(engRate, 'percentage')}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMetricValue(r.keyEvents, 'decimal')}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMetricValue(convRate, 'percentage')}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {r.totalRevenue > 0 ? formatMetricValue(r.totalRevenue, 'currency', currency) : '—'}
                    </TableCell>
                  </TableRow>
                )
              })}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
