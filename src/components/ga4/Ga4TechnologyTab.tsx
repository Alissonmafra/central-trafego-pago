import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getGa4TechnologyDaily } from '@/lib/api'
import { formatMetricValue } from '@/lib/metrics'
import { deviceCategoryLabel } from '@/lib/ga4/labels'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'

type Dimension = 'device' | 'browser' | 'os'
const DIM_LABELS: Record<Dimension, string> = { device: 'Dispositivo', browser: 'Navegador', os: 'Sistema operacional' }

interface Row {
  key: string
  label: string
  sessions: number
  activeUsers: number
  engagedSessions: number
  keyEvents: number
  totalRevenue: number
}

export function Ga4TechnologyTab({ propertyId, start, end, currency }: { propertyId: number; start: string; end: string; currency?: string }) {
  const [dimension, setDimension] = useState<Dimension>('device')
  const { data, isLoading } = useQuery({
    queryKey: ['ga4-technology-daily', propertyId, start, end],
    queryFn: () => getGa4TechnologyDaily(propertyId, start, end),
  })

  const rows = useMemo<Row[]>(() => {
    const map = new Map<string, Row>()
    for (const r of data ?? []) {
      const rawValue = dimension === 'device' ? r.device_category : dimension === 'browser' ? r.browser : r.operating_system
      const label = dimension === 'device' ? deviceCategoryLabel(rawValue) : rawValue
      const cur = map.get(rawValue) ?? { key: rawValue, label, sessions: 0, activeUsers: 0, engagedSessions: 0, keyEvents: 0, totalRevenue: 0 }
      cur.sessions += Number(r.sessions) || 0
      cur.activeUsers += Number(r.active_users) || 0
      cur.engagedSessions += Number(r.engaged_sessions) || 0
      cur.keyEvents += Number(r.key_events) || 0
      cur.totalRevenue += Number(r.total_revenue) || 0
      map.set(rawValue, cur)
    }
    return [...map.values()].sort((a, b) => b.sessions - a.sessions)
  }, [data, dimension])

  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-1.5">
        {(Object.keys(DIM_LABELS) as Dimension[]).map((d) => (
          <Button key={d} size="sm" variant={dimension === d ? 'default' : 'outline'} onClick={() => setDimension(d)}>
            {DIM_LABELS[d]}
          </Button>
        ))}
      </div>
      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{DIM_LABELS[dimension]}</TableHead>
              <TableHead className="text-right">Usuários</TableHead>
              <TableHead className="text-right">Sessões</TableHead>
              <TableHead className="text-right">Taxa de engajamento</TableHead>
              <TableHead className="text-right">Eventos principais</TableHead>
              <TableHead className="text-right">Receita</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading &&
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell colSpan={6}>
                    <Skeleton className="h-6 w-full" />
                  </TableCell>
                </TableRow>
              ))}
            {!isLoading && rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="py-10 text-center text-sm text-muted-foreground">
                  Sem dados nesse período.
                </TableCell>
              </TableRow>
            )}
            {!isLoading &&
              rows.map((r) => {
                const engRate = r.sessions > 0 ? (r.engagedSessions / r.sessions) * 100 : null
                return (
                  <TableRow key={r.key}>
                    <TableCell className="font-medium">{r.label}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMetricValue(r.activeUsers, 'integer')}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMetricValue(r.sessions, 'integer')}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMetricValue(engRate, 'percentage')}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMetricValue(r.keyEvents, 'decimal')}</TableCell>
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
