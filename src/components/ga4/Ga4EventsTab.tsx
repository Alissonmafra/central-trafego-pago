import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getGa4EventDaily, getGa4KeyEvents } from '@/lib/api'
import { formatMetricValue } from '@/lib/metrics'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'

interface Row {
  eventName: string
  eventCount: number
  totalUsers: number
}

export function Ga4EventsTab({ propertyId, start, end }: { propertyId: number; start: string; end: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ['ga4-event-daily', propertyId, start, end],
    queryFn: () => getGa4EventDaily(propertyId, start, end),
  })
  const keyEventsQ = useQuery({ queryKey: ['ga4-key-events', propertyId], queryFn: () => getGa4KeyEvents(propertyId) })
  const keyEventNames = useMemo(() => new Set((keyEventsQ.data ?? []).map((k) => k.event_name)), [keyEventsQ.data])

  const rows = useMemo<Row[]>(() => {
    const map = new Map<string, Row>()
    for (const r of data ?? []) {
      const cur = map.get(r.event_name) ?? { eventName: r.event_name, eventCount: 0, totalUsers: 0 }
      cur.eventCount += Number(r.event_count) || 0
      // total_users soma por canal — pode contar o mesmo usuário mais de uma vez entre canais,
      // então isso é uma aproximação (soma de linhas), não um total de usuários únicos exato
      cur.totalUsers += Number(r.total_users) || 0
      map.set(r.event_name, cur)
    }
    return [...map.values()].sort((a, b) => b.eventCount - a.eventCount)
  }, [data])

  return (
    <div className="rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Evento</TableHead>
            <TableHead className="text-right">Contagem</TableHead>
            <TableHead className="text-right">Usuários</TableHead>
            <TableHead className="text-right">Eventos por usuário</TableHead>
            <TableHead>Evento principal?</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {isLoading &&
            Array.from({ length: 6 }).map((_, i) => (
              <TableRow key={i}>
                <TableCell colSpan={5}>
                  <Skeleton className="h-6 w-full" />
                </TableCell>
              </TableRow>
            ))}
          {!isLoading && rows.length === 0 && (
            <TableRow>
              <TableCell colSpan={5} className="py-10 text-center text-sm text-muted-foreground">
                Sem eventos nesse período.
              </TableCell>
            </TableRow>
          )}
          {!isLoading &&
            rows.map((r) => {
              const perUser = r.totalUsers > 0 ? r.eventCount / r.totalUsers : null
              const isKey = keyEventNames.has(r.eventName)
              return (
                <TableRow key={r.eventName}>
                  <TableCell className="font-medium">{r.eventName}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatMetricValue(r.eventCount, 'integer')}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatMetricValue(r.totalUsers, 'integer')}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatMetricValue(perUser, 'decimal')}</TableCell>
                  <TableCell>
                    {isKey ? (
                      <span className="inline-flex rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700">
                        Sim
                      </span>
                    ) : (
                      <span className="text-xs text-muted-foreground">—</span>
                    )}
                  </TableCell>
                </TableRow>
              )
            })}
        </TableBody>
      </Table>
    </div>
  )
}
