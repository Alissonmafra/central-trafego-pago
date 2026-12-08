import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getGa4SessionAcquisitionDaily } from '@/lib/api'
import { formatMetricValue } from '@/lib/metrics'
import { channelGroupLabel } from '@/lib/ga4/labels'
import { classifyPaidOrganic, PAID_ORGANIC_LABEL, type PaidOrganic } from '@/lib/ga4/classifier'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'

interface Row {
  key: string
  channel: string
  bucket: PaidOrganic
  sessions: number
  activeUsers: number
  engagedSessions: number
  keyEvents: number
  totalRevenue: number
}

const BUCKET_CLASS: Record<PaidOrganic, string> = {
  paid: 'border-indigo-200 bg-indigo-50 text-indigo-700',
  organic: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  other: 'border-gray-200 bg-gray-50 text-gray-600',
}

export function Ga4PaidOrganicTab({ propertyId, start, end, currency }: { propertyId: number; start: string; end: string; currency?: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ['ga4-session-acquisition', propertyId, start, end],
    queryFn: () => getGa4SessionAcquisitionDaily(propertyId, start, end),
  })

  const rows = useMemo<Row[]>(() => {
    const map = new Map<string, Row>()
    for (const r of data ?? []) {
      const cur = map.get(r.channel_group) ?? {
        key: r.channel_group, channel: r.channel_group, bucket: classifyPaidOrganic(r.channel_group),
        sessions: 0, activeUsers: 0, engagedSessions: 0, keyEvents: 0, totalRevenue: 0,
      }
      cur.sessions += Number(r.sessions) || 0
      cur.activeUsers += Number(r.active_users) || 0
      cur.engagedSessions += Number(r.engaged_sessions) || 0
      cur.keyEvents += Number(r.key_events) || 0
      cur.totalRevenue += Number(r.total_revenue) || 0
      map.set(r.channel_group, cur)
    }
    return [...map.values()].sort((a, b) => b.sessions - a.sessions)
  }, [data])

  const summary = useMemo(() => {
    const acc: Record<PaidOrganic, { sessions: number; keyEvents: number }> = {
      paid: { sessions: 0, keyEvents: 0 },
      organic: { sessions: 0, keyEvents: 0 },
      other: { sessions: 0, keyEvents: 0 },
    }
    for (const r of rows) {
      acc[r.bucket].sessions += r.sessions
      acc[r.bucket].keyEvents += r.keyEvents
    }
    return acc
  }, [rows])

  return (
    <div>
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-3">
        {(['paid', 'organic', 'other'] as PaidOrganic[]).map((bucket) => {
          const s = summary[bucket]
          const rate = s.sessions > 0 ? (s.keyEvents / s.sessions) * 100 : null
          return (
            <div key={bucket} className="rounded-lg border p-3">
              <span className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-medium ${BUCKET_CLASS[bucket]}`}>
                {PAID_ORGANIC_LABEL[bucket]}
              </span>
              <p className="mt-2 text-xl font-semibold tabular-nums">{formatMetricValue(s.sessions, 'integer')}</p>
              <p className="text-xs text-muted-foreground">
                sessões · {formatMetricValue(s.keyEvents, 'decimal')} eventos principais
                {rate != null && ` · ${formatMetricValue(rate, 'percentage')} taxa`}
              </p>
            </div>
          )
        })}
      </div>

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Canal</TableHead>
              <TableHead>Classificação</TableHead>
              <TableHead className="text-right">Sessões</TableHead>
              <TableHead className="text-right">Usuários</TableHead>
              <TableHead className="text-right">Taxa de engajamento</TableHead>
              <TableHead className="text-right">Eventos principais</TableHead>
              <TableHead className="text-right">Taxa ev. principais</TableHead>
              <TableHead className="text-right">Receita</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading &&
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell colSpan={8}>
                    <Skeleton className="h-6 w-full" />
                  </TableCell>
                </TableRow>
              ))}
            {!isLoading &&
              rows.map((r) => {
                const engRate = r.sessions > 0 ? (r.engagedSessions / r.sessions) * 100 : null
                const keyRate = r.sessions > 0 ? (r.keyEvents / r.sessions) * 100 : null
                return (
                  <TableRow key={r.key}>
                    <TableCell className="font-medium">{channelGroupLabel(r.channel)}</TableCell>
                    <TableCell>
                      <span className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-medium ${BUCKET_CLASS[r.bucket]}`}>
                        {PAID_ORGANIC_LABEL[r.bucket]}
                      </span>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{formatMetricValue(r.sessions, 'integer')}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMetricValue(r.activeUsers, 'integer')}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMetricValue(engRate, 'percentage')}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMetricValue(r.keyEvents, 'decimal')}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMetricValue(keyRate, 'percentage')}</TableCell>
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
