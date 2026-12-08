import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getGa4DemographicsDaily } from '@/lib/api'
import { formatMetricValue } from '@/lib/metrics'
import { ga4GenderLabel } from '@/lib/ga4/labels'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'

interface Row {
  key: string
  ageBracket: string
  gender: string
  activeUsers: number
  sessions: number
  engagedSessions: number
  keyEvents: number
  totalRevenue: number
}

function isUnknown(v: string): boolean {
  return v === 'unknown' || v === '(not set)'
}

export function Ga4AudienceTab({ propertyId, start, end, currency }: { propertyId: number; start: string; end: string; currency?: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ['ga4-demographics-daily', propertyId, start, end],
    queryFn: () => getGa4DemographicsDaily(propertyId, start, end),
  })

  const rows = useMemo<Row[]>(() => {
    const map = new Map<string, Row>()
    for (const r of data ?? []) {
      const key = `${r.age_bracket}::${r.gender}`
      const cur = map.get(key) ?? { key, ageBracket: r.age_bracket, gender: r.gender, activeUsers: 0, sessions: 0, engagedSessions: 0, keyEvents: 0, totalRevenue: 0 }
      cur.activeUsers += Number(r.active_users) || 0
      cur.sessions += Number(r.sessions) || 0
      cur.engagedSessions += Number(r.engaged_sessions) || 0
      cur.keyEvents += Number(r.key_events) || 0
      cur.totalRevenue += Number(r.total_revenue) || 0
      map.set(key, cur)
    }
    return [...map.values()].sort((a, b) => b.activeUsers - a.activeUsers)
  }, [data])

  const knownUsers = rows.filter((r) => !isUnknown(r.ageBracket) || !isUnknown(r.gender)).reduce((s, r) => s + r.activeUsers, 0)
  const totalUsers = rows.reduce((s, r) => s + r.activeUsers, 0)
  const knownShare = totalUsers > 0 ? (knownUsers / totalUsers) * 100 : null
  // menos de 20% de dado demográfico real não dá pra tirar conclusão nenhuma — mostrar isso
  // explicitamente em vez de deixar o usuário achar que os números batem com a audiência real
  const insufficientData = knownShare != null && knownShare < 20

  if (isLoading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-6 w-full" />
        ))}
      </div>
    )
  }

  return (
    <div>
      {insufficientData && (
        <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          Dados demográficos insuficientes ou não disponíveis — só {formatMetricValue(knownShare, 'percentage')} dos usuários do período têm idade
          ou gênero identificados pelo GA4 (o resto é "unknown", geralmente por falta de sinal do Google Signals ou consentimento de cookies). Os
          números abaixo são reais, mas não representam a audiência inteira.
        </div>
      )}
      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Idade</TableHead>
              <TableHead>Gênero</TableHead>
              <TableHead className="text-right">Usuários</TableHead>
              <TableHead className="text-right">Sessões</TableHead>
              <TableHead className="text-right">Taxa de engajamento</TableHead>
              <TableHead className="text-right">Eventos principais</TableHead>
              <TableHead className="text-right">Receita</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="py-10 text-center text-sm text-muted-foreground">
                  Sem dados nesse período.
                </TableCell>
              </TableRow>
            )}
            {rows.map((r) => {
              const engRate = r.sessions > 0 ? (r.engagedSessions / r.sessions) * 100 : null
              const unknown = isUnknown(r.ageBracket) && isUnknown(r.gender)
              return (
                <TableRow key={r.key}>
                  <TableCell className={unknown ? 'text-muted-foreground' : 'font-medium'}>{unknown ? 'Não identificado' : r.ageBracket}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{unknown ? '—' : ga4GenderLabel(r.gender)}</TableCell>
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
