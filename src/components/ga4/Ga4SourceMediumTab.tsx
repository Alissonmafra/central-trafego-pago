import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getGa4SessionAcquisitionDaily } from '@/lib/api'
import { formatMetricValue } from '@/lib/metrics'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'

interface Row {
  key: string
  source: string
  medium: string
  sessions: number
  activeUsers: number
  newUsers: number
  engagedSessions: number
  userEngagementDuration: number
  eventCount: number
  keyEvents: number
  totalRevenue: number
}

// Classificação pago/orgânico honesta a partir do medium real — não é a taxonomia completa
// de "grupo de canais" do GA4 (essa fica na aba Aquisição), só um sinal rápido aqui.
const PAID_MEDIUMS = new Set(['cpc', 'paid', 'ppc', 'paidsocial', 'display', 'cpm'])
function isPaidMedium(medium: string): boolean {
  return PAID_MEDIUMS.has(medium.toLowerCase())
}

export function Ga4SourceMediumTab({ propertyId, start, end, currency }: { propertyId: number; start: string; end: string; currency?: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ['ga4-session-acquisition', propertyId, start, end],
    queryFn: () => getGa4SessionAcquisitionDaily(propertyId, start, end),
  })

  const rows = useMemo<Row[]>(() => {
    const map = new Map<string, Row>()
    for (const r of data ?? []) {
      const key = `${r.session_source}::${r.session_medium}`
      const cur = map.get(key) ?? {
        key, source: r.session_source, medium: r.session_medium,
        sessions: 0, activeUsers: 0, newUsers: 0, engagedSessions: 0, userEngagementDuration: 0, eventCount: 0, keyEvents: 0, totalRevenue: 0,
      }
      cur.sessions += Number(r.sessions) || 0
      cur.activeUsers += Number(r.active_users) || 0
      cur.newUsers += Number(r.new_users) || 0
      cur.engagedSessions += Number(r.engaged_sessions) || 0
      cur.userEngagementDuration += Number(r.user_engagement_duration) || 0
      cur.eventCount += Number(r.event_count) || 0
      cur.keyEvents += Number(r.key_events) || 0
      cur.totalRevenue += Number(r.total_revenue) || 0
      map.set(key, cur)
    }
    return [...map.values()].sort((a, b) => b.sessions - a.sessions)
  }, [data])

  return (
    <div className="rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Origem</TableHead>
            <TableHead>Mídia</TableHead>
            <TableHead className="text-right">Sessões</TableHead>
            <TableHead className="text-right">Usuários</TableHead>
            <TableHead className="text-right">Novos usuários</TableHead>
            <TableHead className="text-right">Sessões engajadas</TableHead>
            <TableHead className="text-right">Taxa de engajamento</TableHead>
            <TableHead className="text-right">Tempo médio engaj.</TableHead>
            <TableHead className="text-right">Eventos/sessão</TableHead>
            <TableHead className="text-right">Eventos</TableHead>
            <TableHead className="text-right">Eventos principais</TableHead>
            <TableHead className="text-right">Receita</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {isLoading &&
            Array.from({ length: 5 }).map((_, i) => (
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
              return (
                <TableRow key={r.key}>
                  <TableCell className="font-medium">{r.source}</TableCell>
                  <TableCell>
                    <span
                      className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                        isPaidMedium(r.medium) ? 'border-indigo-200 bg-indigo-50 text-indigo-700' : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      }`}
                    >
                      {r.medium}
                    </span>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{formatMetricValue(r.sessions, 'integer')}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatMetricValue(r.activeUsers, 'integer')}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatMetricValue(r.newUsers, 'integer')}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatMetricValue(r.engagedSessions, 'integer')}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatMetricValue(engRate, 'percentage')}</TableCell>
                  <TableCell className="text-right tabular-nums">{avgEngTime != null ? `${avgEngTime.toFixed(0)}s` : '—'}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatMetricValue(eventsPerSession, 'decimal')}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatMetricValue(r.eventCount, 'integer')}</TableCell>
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
  )
}
