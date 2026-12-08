import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getGa4SessionAcquisitionDaily } from '@/lib/api'
import { formatMetricValue } from '@/lib/metrics'
import { channelGroupLabel } from '@/lib/ga4/labels'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'

interface Row {
  key: string
  campaign: string
  source: string
  medium: string
  channel: string
  sessions: number
  activeUsers: number
  engagedSessions: number
  eventCount: number
  keyEvents: number
  totalRevenue: number
}

export function Ga4CampaignsTab({ propertyId, start, end, currency }: { propertyId: number; start: string; end: string; currency?: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ['ga4-session-acquisition', propertyId, start, end],
    queryFn: () => getGa4SessionAcquisitionDaily(propertyId, start, end),
  })

  const rows = useMemo<Row[]>(() => {
    const map = new Map<string, Row>()
    for (const r of data ?? []) {
      // "(not set)" não é uma campanha real — não faz sentido nesta aba, que é especificamente
      // sobre campanhas identificadas (a sessão sem campanha já aparece em Origem/Mídia)
      if (r.session_campaign === '(not set)') continue
      const key = `${r.session_campaign}::${r.session_source}::${r.session_medium}`
      const cur = map.get(key) ?? {
        key, campaign: r.session_campaign, source: r.session_source, medium: r.session_medium, channel: r.channel_group,
        sessions: 0, activeUsers: 0, engagedSessions: 0, eventCount: 0, keyEvents: 0, totalRevenue: 0,
      }
      cur.sessions += Number(r.sessions) || 0
      cur.activeUsers += Number(r.active_users) || 0
      cur.engagedSessions += Number(r.engaged_sessions) || 0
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
            <TableHead>Campanha</TableHead>
            <TableHead>Source</TableHead>
            <TableHead>Medium</TableHead>
            <TableHead>Canal</TableHead>
            <TableHead className="text-right">Sessões</TableHead>
            <TableHead className="text-right">Usuários</TableHead>
            <TableHead className="text-right">Sessões engajadas</TableHead>
            <TableHead className="text-right">Taxa de engajamento</TableHead>
            <TableHead className="text-right">Eventos</TableHead>
            <TableHead className="text-right">Eventos principais</TableHead>
            <TableHead className="text-right">Receita</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {isLoading &&
            Array.from({ length: 5 }).map((_, i) => (
              <TableRow key={i}>
                <TableCell colSpan={10}>
                  <Skeleton className="h-6 w-full" />
                </TableCell>
              </TableRow>
            ))}
          {!isLoading && rows.length === 0 && (
            <TableRow>
              <TableCell colSpan={10} className="py-10 text-center text-sm text-muted-foreground">
                Nenhuma campanha identificada nesse período (as sessões podem estar chegando sem UTM/campanha — ver aba UTMs).
              </TableCell>
            </TableRow>
          )}
          {!isLoading &&
            rows.map((r) => {
              const engRate = r.sessions > 0 ? (r.engagedSessions / r.sessions) * 100 : null
              return (
                <TableRow key={r.key}>
                  <TableCell className="whitespace-nowrap font-medium">{r.campaign}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{r.source}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{r.medium}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{channelGroupLabel(r.channel)}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatMetricValue(r.sessions, 'integer')}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatMetricValue(r.activeUsers, 'integer')}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatMetricValue(r.engagedSessions, 'integer')}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatMetricValue(engRate, 'percentage')}</TableCell>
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
