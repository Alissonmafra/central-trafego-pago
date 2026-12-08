import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getGa4UtmDaily } from '@/lib/api'
import { formatMetricValue } from '@/lib/metrics'
import { diagnoseUtmHealth, type UtmHealthIssue } from '@/lib/ga4/diagnosis'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'
import { TriangleAlert } from 'lucide-react'

interface Row {
  key: string
  source: string
  medium: string
  campaign: string
  content: string
  term: string
  sessions: number
  activeUsers: number
  engagedSessions: number
  keyEvents: number
  totalRevenue: number
}

const ISSUE_LABEL: Record<UtmHealthIssue['type'], string> = {
  not_set_excessivo: 'Sessões sem UTM',
  fragmentacao_fonte: 'Origem fragmentada',
  fragmentacao_medium: 'Mídia fragmentada',
  fragmentacao_campanha: 'Campanha fragmentada',
}

export function Ga4UtmTab({ propertyId, start, end, currency }: { propertyId: number; start: string; end: string; currency?: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ['ga4-utm-daily', propertyId, start, end],
    queryFn: () => getGa4UtmDaily(propertyId, start, end),
  })

  const rows = useMemo<Row[]>(() => {
    const map = new Map<string, Row>()
    for (const r of data ?? []) {
      const key = `${r.utm_source}::${r.utm_medium}::${r.utm_campaign}::${r.utm_content}::${r.utm_term}`
      const cur = map.get(key) ?? {
        key, source: r.utm_source, medium: r.utm_medium, campaign: r.utm_campaign, content: r.utm_content, term: r.utm_term,
        sessions: 0, activeUsers: 0, engagedSessions: 0, keyEvents: 0, totalRevenue: 0,
      }
      cur.sessions += Number(r.sessions) || 0
      cur.activeUsers += Number(r.active_users) || 0
      cur.engagedSessions += Number(r.engaged_sessions) || 0
      cur.keyEvents += Number(r.key_events) || 0
      cur.totalRevenue += Number(r.total_revenue) || 0
      map.set(key, cur)
    }
    return [...map.values()].sort((a, b) => b.sessions - a.sessions)
  }, [data])

  const issues = useMemo(
    () => diagnoseUtmHealth((data ?? []).map((r) => ({ utm_campaign: r.utm_campaign, utm_source: r.utm_source, utm_medium: r.utm_medium, sessions: Number(r.sessions) || 0 }))),
    [data],
  )

  return (
    <div>
      {issues.length > 0 && (
        <div className="mb-4 space-y-2">
          <h3 className="text-sm font-semibold text-muted-foreground">Saúde de UTM</h3>
          {issues.map((issue, i) => (
            <div
              key={i}
              className={`flex items-start gap-2 rounded-lg border p-3 text-sm ${
                issue.severity === 'alta' ? 'border-red-200 bg-red-50' : 'border-amber-200 bg-amber-50'
              }`}
            >
              <TriangleAlert className={`mt-0.5 size-4 shrink-0 ${issue.severity === 'alta' ? 'text-red-600' : 'text-amber-600'}`} />
              <div>
                <p className="font-medium">{ISSUE_LABEL[issue.type]}</p>
                <p className="text-muted-foreground">{issue.description}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{issue.evidence}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Source</TableHead>
              <TableHead>Medium</TableHead>
              <TableHead>Campaign</TableHead>
              <TableHead>Content</TableHead>
              <TableHead>Term</TableHead>
              <TableHead className="text-right">Sessões</TableHead>
              <TableHead className="text-right">Usuários</TableHead>
              <TableHead className="text-right">Taxa de engajamento</TableHead>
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
                  Sem dados nesse período.
                </TableCell>
              </TableRow>
            )}
            {!isLoading &&
              rows.map((r) => {
                const engRate = r.sessions > 0 ? (r.engagedSessions / r.sessions) * 100 : null
                return (
                  <TableRow key={r.key}>
                    <TableCell className="whitespace-nowrap text-xs">{r.source}</TableCell>
                    <TableCell className="whitespace-nowrap text-xs">{r.medium}</TableCell>
                    <TableCell className="whitespace-nowrap text-xs">{r.campaign}</TableCell>
                    <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{r.content}</TableCell>
                    <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{r.term}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMetricValue(r.sessions, 'integer')}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMetricValue(r.activeUsers, 'integer')}</TableCell>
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
