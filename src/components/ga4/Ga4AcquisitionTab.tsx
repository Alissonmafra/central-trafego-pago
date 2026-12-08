import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getGa4FirstUserAcquisitionDaily, getGa4SessionAcquisitionDaily } from '@/lib/api'
import { formatMetricValue } from '@/lib/metrics'
import { channelGroupLabel } from '@/lib/ga4/labels'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

type Scope = 'session' | 'firstUser'

// Escopo diferente = pergunta diferente (seção 9): "o que trouxe esta sessão" é uma coisa,
// "como esse usuário conheceu a empresa pela 1ª vez" é outra. Nunca misturar numa só tabela.
const SCOPE_LABEL: Record<Scope, string> = {
  session: 'Aquisição da sessão',
  firstUser: 'Primeira aquisição do usuário',
}
const SCOPE_HINT: Record<Scope, string> = {
  session: 'O que trouxe esta sessão específica.',
  firstUser: 'Como esse usuário conheceu o site pela primeira vez — pode ser diferente do que trouxe a sessão atual.',
}

interface Row {
  key: string
  channel: string
  source: string
  medium: string
  campaign: string
  sessions: number
  activeUsers: number
  newUsers: number
  engagedSessions: number
  userEngagementDuration: number
  eventCount: number
  keyEvents: number
  totalRevenue: number
}

export function Ga4AcquisitionTab({ propertyId, start, end, currency }: { propertyId: number; start: string; end: string; currency?: string }) {
  const [scope, setScope] = useState<Scope>('session')

  const sessionQ = useQuery({
    queryKey: ['ga4-session-acquisition', propertyId, start, end],
    queryFn: () => getGa4SessionAcquisitionDaily(propertyId, start, end),
    enabled: scope === 'session',
  })
  const firstUserQ = useQuery({
    queryKey: ['ga4-first-user-acquisition', propertyId, start, end],
    queryFn: () => getGa4FirstUserAcquisitionDaily(propertyId, start, end),
    enabled: scope === 'firstUser',
  })
  const isLoading = scope === 'session' ? sessionQ.isLoading : firstUserQ.isLoading

  const rows = useMemo<Row[]>(() => {
    const map = new Map<string, Row>()
    if (scope === 'session') {
      for (const r of sessionQ.data ?? []) {
        const key = `${r.channel_group}::${r.session_source}::${r.session_medium}::${r.session_campaign}`
        const cur = map.get(key) ?? {
          key, channel: r.channel_group, source: r.session_source, medium: r.session_medium, campaign: r.session_campaign,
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
    } else {
      for (const r of firstUserQ.data ?? []) {
        const key = `${r.first_user_channel_group}::${r.first_user_source}::${r.first_user_medium}::${r.first_user_campaign}`
        const cur = map.get(key) ?? {
          key, channel: r.first_user_channel_group, source: r.first_user_source, medium: r.first_user_medium, campaign: r.first_user_campaign,
          sessions: 0, activeUsers: 0, newUsers: 0, engagedSessions: 0, userEngagementDuration: 0, eventCount: 0, keyEvents: 0, totalRevenue: 0,
        }
        cur.activeUsers += Number(r.active_users) || 0
        cur.newUsers += Number(r.new_users) || 0
        cur.keyEvents += Number(r.key_events) || 0
        map.set(key, cur)
      }
    }
    return [...map.values()].sort((a, b) => (b.sessions || b.newUsers) - (a.sessions || a.newUsers))
  }, [scope, sessionQ.data, firstUserQ.data])

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {(Object.keys(SCOPE_LABEL) as Scope[]).map((s) => (
          <Tooltip key={s}>
            <TooltipTrigger render={<Button size="sm" variant={scope === s ? 'default' : 'outline'} onClick={() => setScope(s)} />}>
              {SCOPE_LABEL[s]}
            </TooltipTrigger>
            <TooltipContent side="top" className="max-w-64">
              {SCOPE_HINT[s]}
            </TooltipContent>
          </Tooltip>
        ))}
      </div>

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Grupo de canais</TableHead>
              <TableHead>Origem</TableHead>
              <TableHead>Mídia</TableHead>
              <TableHead>Campanha</TableHead>
              {scope === 'session' && (
                <>
                  <TableHead className="text-right">Sessões</TableHead>
                  <TableHead className="text-right">Usuários</TableHead>
                  <TableHead className="text-right">Novos usuários</TableHead>
                  <TableHead className="text-right">Sessões engajadas</TableHead>
                  <TableHead className="text-right">Taxa de engajamento</TableHead>
                  <TableHead className="text-right">Tempo médio engaj./sessão</TableHead>
                  <TableHead className="text-right">Eventos/sessão</TableHead>
                  <TableHead className="text-right">Eventos</TableHead>
                  <TableHead className="text-right">Eventos principais</TableHead>
                  <TableHead className="text-right">Taxa ev. principais</TableHead>
                  <TableHead className="text-right">Receita</TableHead>
                </>
              )}
              {scope === 'firstUser' && (
                <>
                  <TableHead className="text-right">Novos usuários</TableHead>
                  <TableHead className="text-right">Usuários</TableHead>
                  <TableHead className="text-right">Eventos principais</TableHead>
                </>
              )}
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
                const keyEventRate = r.sessions > 0 ? (r.keyEvents / r.sessions) * 100 : null
                return (
                  <TableRow key={r.key}>
                    <TableCell className="font-medium">{channelGroupLabel(r.channel)}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{r.source}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{r.medium}</TableCell>
                    <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{r.campaign}</TableCell>
                    {scope === 'session' && (
                      <>
                        <TableCell className="text-right tabular-nums">{formatMetricValue(r.sessions, 'integer')}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatMetricValue(r.activeUsers, 'integer')}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatMetricValue(r.newUsers, 'integer')}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatMetricValue(r.engagedSessions, 'integer')}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatMetricValue(engRate, 'percentage')}</TableCell>
                        <TableCell className="text-right tabular-nums">{avgEngTime != null ? `${avgEngTime.toFixed(0)}s` : '—'}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatMetricValue(eventsPerSession, 'decimal')}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatMetricValue(r.eventCount, 'integer')}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatMetricValue(r.keyEvents, 'decimal')}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatMetricValue(keyEventRate, 'percentage')}</TableCell>
                        <TableCell className="text-right tabular-nums">
                          {r.totalRevenue > 0 ? formatMetricValue(r.totalRevenue, 'currency', currency) : '—'}
                        </TableCell>
                      </>
                    )}
                    {scope === 'firstUser' && (
                      <>
                        <TableCell className="text-right tabular-nums">{formatMetricValue(r.newUsers, 'integer')}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatMetricValue(r.activeUsers, 'integer')}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatMetricValue(r.keyEvents, 'decimal')}</TableCell>
                      </>
                    )}
                  </TableRow>
                )
              })}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
