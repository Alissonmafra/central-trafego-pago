import { useMemo } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getGa4EventDaily, getGa4KeyEvents, getGa4SessionAcquisitionDaily, updateGa4KeyEventRole } from '@/lib/api'
import { formatMetricValue } from '@/lib/metrics'
import { channelGroupLabel } from '@/lib/ga4/labels'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import type { Ga4EventBusinessRole } from '@/types'

const ROLE_LABEL: Record<NonNullable<Ga4EventBusinessRole>, string> = { lead: 'Lead', purchase: 'Compra' }

export function Ga4KeyEventsTab({ propertyId, start, end }: { propertyId: number; start: string; end: string }) {
  const queryClient = useQueryClient()
  const keyEventsQ = useQuery({ queryKey: ['ga4-key-events', propertyId], queryFn: () => getGa4KeyEvents(propertyId) })
  const eventDailyQ = useQuery({ queryKey: ['ga4-event-daily', propertyId, start, end], queryFn: () => getGa4EventDaily(propertyId, start, end) })
  const sessionQ = useQuery({
    queryKey: ['ga4-session-acquisition', propertyId, start, end],
    queryFn: () => getGa4SessionAcquisitionDaily(propertyId, start, end),
  })

  const setRole = useMutation({
    mutationFn: ({ eventName, role }: { eventName: string; role: Ga4EventBusinessRole }) => updateGa4KeyEventRole(propertyId, eventName, role),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['ga4-key-events', propertyId] }),
  })

  const totalSessions = useMemo(() => (sessionQ.data ?? []).reduce((s, r) => s + (Number(r.sessions) || 0), 0), [sessionQ.data])

  const rows = useMemo(() => {
    const countByEvent = new Map<string, { count: number; users: number; byChannel: Map<string, number> }>()
    for (const r of eventDailyQ.data ?? []) {
      const cur = countByEvent.get(r.event_name) ?? { count: 0, users: 0, byChannel: new Map<string, number>() }
      cur.count += Number(r.event_count) || 0
      cur.users += Number(r.total_users) || 0
      cur.byChannel.set(r.channel_group, (cur.byChannel.get(r.channel_group) ?? 0) + (Number(r.event_count) || 0))
      countByEvent.set(r.event_name, cur)
    }
    return (keyEventsQ.data ?? [])
      .map((k) => {
        const agg = countByEvent.get(k.event_name) ?? { count: 0, users: 0, byChannel: new Map<string, number>() }
        const topChannel = [...agg.byChannel.entries()].sort((a, b) => b[1] - a[1])[0]
        return { ...k, count: agg.count, users: agg.users, topChannel: topChannel?.[0] ?? null }
      })
      .sort((a, b) => b.count - a.count)
  }, [keyEventsQ.data, eventDailyQ.data])

  const isLoading = keyEventsQ.isLoading || eventDailyQ.isLoading

  return (
    <div>
      <p className="mb-3 text-xs text-muted-foreground">
        Lista real dos eventos-chave configurados nesta propriedade no GA4 (não inferido por nome). Classifique abaixo quais representam Lead ou Compra
        pro sistema — sem a classificação de Lead, a aba Leads e o Diagnóstico não têm como saber quais eventos contar. A aba Ecommerce não usa essa
        classificação: ela lê direto os eventos de produto e compra do GA4.
      </p>
      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Evento principal</TableHead>
              <TableHead className="text-right">Quantidade</TableHead>
              <TableHead className="text-right">Usuários</TableHead>
              <TableHead className="text-right">Taxa por sessão</TableHead>
              <TableHead>Canal principal</TableHead>
              <TableHead>Classificar como</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading &&
              Array.from({ length: 4 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell colSpan={6}>
                    <Skeleton className="h-6 w-full" />
                  </TableCell>
                </TableRow>
              ))}
            {!isLoading && rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="py-10 text-center text-sm text-muted-foreground">
                  Nenhum evento-chave configurado nesta propriedade do GA4.
                </TableCell>
              </TableRow>
            )}
            {!isLoading &&
              rows.map((r) => {
                const rate = totalSessions > 0 ? (r.count / totalSessions) * 100 : null
                return (
                  <TableRow key={r.event_name}>
                    <TableCell className="font-medium">{r.event_name}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMetricValue(r.count, 'decimal')}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMetricValue(r.users, 'integer')}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMetricValue(rate, 'percentage')}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{r.topChannel ? channelGroupLabel(r.topChannel) : '—'}</TableCell>
                    <TableCell>
                      <Select
                        value={r.business_role ?? 'none'}
                        onValueChange={(v) => setRole.mutate({ eventName: r.event_name, role: v === 'none' ? null : (v as Ga4EventBusinessRole) })}
                      >
                        <SelectTrigger className="w-32">
                          <SelectValue>{(v: string) => (v === 'none' ? 'Nenhum' : ROLE_LABEL[v as 'lead' | 'purchase'])}</SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">Nenhum</SelectItem>
                          <SelectItem value="lead">Lead</SelectItem>
                          <SelectItem value="purchase">Compra</SelectItem>
                        </SelectContent>
                      </Select>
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
