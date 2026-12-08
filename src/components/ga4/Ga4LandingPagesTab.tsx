import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getGa4LandingPageDaily } from '@/lib/api'
import { formatMetricValue } from '@/lib/metrics'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'

interface Row {
  page: string
  sessions: number
  activeUsers: number
  newUsers: number
  engagedSessions: number
  userEngagementDuration: number
  eventCount: number
  keyEvents: number
  totalRevenue: number
  screenPageViews: number
}

type SortKey = 'sessions' | 'keyEvents' | 'conversion'
const SORT_LABELS: Record<SortKey, string> = { sessions: 'Maior tráfego', keyEvents: 'Mais eventos principais', conversion: 'Melhor taxa de conversão' }

export function Ga4LandingPagesTab({ propertyId, start, end, currency }: { propertyId: number; start: string; end: string; currency?: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ['ga4-landing-page-daily', propertyId, start, end],
    queryFn: () => getGa4LandingPageDaily(propertyId, start, end),
  })
  const [sort, setSort] = useState<SortKey>('sessions')

  const rows = useMemo<Row[]>(() => {
    const map = new Map<string, Row>()
    for (const r of data ?? []) {
      // a Meta/Google anexam parâmetros de rastreio (fbclid, gclid, utm_*) na URL — sem
      // isso a mesma página vira dezenas de linhas diferentes. Agrupa só pelo caminho.
      const path = r.landing_page.split('?')[0] || '/'
      const cur = map.get(path) ?? {
        page: path, sessions: 0, activeUsers: 0, newUsers: 0, engagedSessions: 0,
        userEngagementDuration: 0, eventCount: 0, keyEvents: 0, totalRevenue: 0, screenPageViews: 0,
      }
      cur.sessions += Number(r.sessions) || 0
      cur.activeUsers += Number(r.active_users) || 0
      cur.newUsers += Number(r.new_users) || 0
      cur.engagedSessions += Number(r.engaged_sessions) || 0
      cur.userEngagementDuration += Number(r.user_engagement_duration) || 0
      cur.eventCount += Number(r.event_count) || 0
      cur.keyEvents += Number(r.key_events) || 0
      cur.totalRevenue += Number(r.total_revenue) || 0
      cur.screenPageViews += Number(r.screen_page_views) || 0
      map.set(path, cur)
    }
    const list = [...map.values()]
    switch (sort) {
      case 'keyEvents':
        return list.sort((a, b) => b.keyEvents - a.keyEvents)
      case 'conversion':
        return list
          .filter((r) => r.sessions >= 10)
          .sort((a, b) => b.keyEvents / b.sessions - a.keyEvents / a.sessions)
      default:
        return list.sort((a, b) => b.sessions - a.sessions)
    }
  }, [data, sort])

  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-1.5">
        {(Object.keys(SORT_LABELS) as SortKey[]).map((k) => (
          <Button key={k} size="sm" variant={sort === k ? 'default' : 'outline'} onClick={() => setSort(k)}>
            {SORT_LABELS[k]}
          </Button>
        ))}
      </div>
      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Landing Page</TableHead>
              <TableHead className="text-right">Sessões</TableHead>
              <TableHead className="text-right">Usuários</TableHead>
              <TableHead className="text-right">Novos usuários</TableHead>
              <TableHead className="text-right">Taxa de engajamento</TableHead>
              <TableHead className="text-right">Tempo médio engaj.</TableHead>
              <TableHead className="text-right">Visualizações</TableHead>
              <TableHead className="text-right">Eventos/sessão</TableHead>
              <TableHead className="text-right">Eventos principais</TableHead>
              <TableHead className="text-right">Receita</TableHead>
              <TableHead className="text-right">Taxa de conversão</TableHead>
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
            {!isLoading && rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={11} className="py-10 text-center text-sm text-muted-foreground">
                  Sem dados nesse período.
                </TableCell>
              </TableRow>
            )}
            {!isLoading &&
              rows.map((r) => {
                const engRate = r.sessions > 0 ? (r.engagedSessions / r.sessions) * 100 : null
                const avgEngTime = r.sessions > 0 ? r.userEngagementDuration / r.sessions : null
                const eventsPerSession = r.sessions > 0 ? r.eventCount / r.sessions : null
                const convRate = r.sessions > 0 ? (r.keyEvents / r.sessions) * 100 : null
                return (
                  <TableRow key={r.page}>
                    <TableCell className="max-w-64 truncate font-medium" title={r.page}>
                      {r.page}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{formatMetricValue(r.sessions, 'integer')}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMetricValue(r.activeUsers, 'integer')}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMetricValue(r.newUsers, 'integer')}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMetricValue(engRate, 'percentage')}</TableCell>
                    <TableCell className="text-right tabular-nums">{avgEngTime != null ? `${avgEngTime.toFixed(0)}s` : '—'}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMetricValue(r.screenPageViews, 'integer')}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMetricValue(eventsPerSession, 'decimal')}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMetricValue(r.keyEvents, 'decimal')}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {r.totalRevenue > 0 ? formatMetricValue(r.totalRevenue, 'currency', currency) : '—'}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{formatMetricValue(convRate, 'percentage')}</TableCell>
                  </TableRow>
                )
              })}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
