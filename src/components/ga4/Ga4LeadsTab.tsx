import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getGa4EventDaily, getGa4KeyEvents, getGa4SessionAcquisitionDaily } from '@/lib/api'
import { formatMetricValue, METRICS } from '@/lib/metrics'
import { channelGroupLabel } from '@/lib/ga4/labels'
import { MetricCard } from '@/components/MetricCard'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'

export function Ga4LeadsTab({ propertyId, start, end }: { propertyId: number; start: string; end: string }) {
  const keyEventsQ = useQuery({ queryKey: ['ga4-key-events', propertyId], queryFn: () => getGa4KeyEvents(propertyId) })
  const eventDailyQ = useQuery({ queryKey: ['ga4-event-daily', propertyId, start, end], queryFn: () => getGa4EventDaily(propertyId, start, end) })
  const sessionQ = useQuery({
    queryKey: ['ga4-session-acquisition', propertyId, start, end],
    queryFn: () => getGa4SessionAcquisitionDaily(propertyId, start, end),
  })

  const leadEventNames = useMemo(() => new Set((keyEventsQ.data ?? []).filter((k) => k.business_role === 'lead').map((k) => k.event_name)), [keyEventsQ.data])
  const isConfigured = leadEventNames.size > 0

  const totalSessions = useMemo(() => (sessionQ.data ?? []).reduce((s, r) => s + (Number(r.sessions) || 0), 0), [sessionQ.data])
  const totalUsers = useMemo(() => {
    const set = new Map<string, number>()
    for (const r of sessionQ.data ?? []) set.set('all', (set.get('all') ?? 0) + (Number(r.active_users) || 0))
    return set.get('all') ?? 0
  }, [sessionQ.data])

  const byChannel = useMemo(() => {
    const map = new Map<string, { channel: string; leads: number }>()
    for (const r of eventDailyQ.data ?? []) {
      if (!leadEventNames.has(r.event_name)) continue
      const cur = map.get(r.channel_group) ?? { channel: r.channel_group, leads: 0 }
      cur.leads += Number(r.event_count) || 0
      map.set(r.channel_group, cur)
    }
    return [...map.values()].sort((a, b) => b.leads - a.leads)
  }, [eventDailyQ.data, leadEventNames])

  const totalLeads = byChannel.reduce((s, c) => s + c.leads, 0)
  const sessionToLeadRate = totalSessions > 0 ? (totalLeads / totalSessions) * 100 : null
  const userToLeadRate = totalUsers > 0 ? (totalLeads / totalUsers) * 100 : null

  const isLoading = keyEventsQ.isLoading || eventDailyQ.isLoading || sessionQ.isLoading

  if (isLoading) {
    return (
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-24 rounded-xl" />
        ))}
      </div>
    )
  }

  if (!isConfigured) {
    return (
      <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
        Nenhum evento foi classificado como "Lead" ainda para esta propriedade. Vá na aba <strong>Eventos principais</strong> e marque quais dos
        eventos reais do GA4 dessa conta representam um lead — o sistema nunca assume isso sozinho.
      </div>
    )
  }

  return (
    <div>
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <MetricCard definition={{ key: 'leads_total', label: 'Leads totais', description: `Soma de: ${[...leadEventNames].join(', ')}`, format: 'decimal', direction: 'higherIsBetter' }} value={totalLeads} />
        <MetricCard definition={METRICS.ga4_sessions} value={totalSessions} />
        <MetricCard
          definition={{ key: 'session_lead_rate', label: 'Taxa sessão → lead', description: 'Leads dividido por sessões do período.', format: 'percentage', direction: 'higherIsBetter' }}
          value={sessionToLeadRate}
        />
        <MetricCard
          definition={{ key: 'user_lead_rate', label: 'Taxa usuário → lead', description: 'Leads dividido por usuários ativos do período.', format: 'percentage', direction: 'higherIsBetter' }}
          value={userToLeadRate}
        />
      </div>

      <div>
        <h3 className="mb-3 text-sm font-semibold text-muted-foreground">Leads por canal</h3>
        <p className="mb-2 text-xs text-muted-foreground">
          Quebra por campanha/UTM/landing page ainda não disponível nesta fase — precisa de uma consulta cruzando evento com essas dimensões, que
          ainda não foi construída (evitando estourar o limite de 9 dimensões por consulta da API do GA4 com dado que ainda não temos certeza que
          vale o custo extra de chamadas).
        </p>
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Canal</TableHead>
                <TableHead className="text-right">Leads</TableHead>
                <TableHead className="text-right">% do total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {byChannel.length === 0 && (
                <TableRow>
                  <TableCell colSpan={3} className="py-10 text-center text-sm text-muted-foreground">
                    Sem leads nesse período.
                  </TableCell>
                </TableRow>
              )}
              {byChannel.map((c) => (
                <TableRow key={c.channel}>
                  <TableCell className="font-medium">{channelGroupLabel(c.channel)}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatMetricValue(c.leads, 'decimal')}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {totalLeads > 0 ? formatMetricValue((c.leads / totalLeads) * 100, 'percentage') : '—'}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  )
}
