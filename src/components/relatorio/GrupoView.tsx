import { useMemo, useState } from 'react'
import { useQueries, useQuery } from '@tanstack/react-query'
import { getGbpCheckLocations, getGbpDailyMetrics, getGbpReviewsFull, getReportGroups } from '@/lib/api'
import { Skeleton } from '@/components/ui/skeleton'
import { consolidateGroup, metricTotals, reviewTotals, windowsFor, type MetricLike } from '@/lib/relatorio/comparativo'

const fmt = (v: number | null, digits = 0) => (v == null ? '—' : v.toLocaleString('pt-BR', { maximumFractionDigits: digits, minimumFractionDigits: digits }))

export function GrupoView({ groupId, onGroupChange }: { groupId: number | null; onGroupChange: (id: number) => void }) {
  const groups = useQuery({ queryKey: ['report-groups'], queryFn: getReportGroups })
  const group = (groups.data ?? []).find((g) => g.id === groupId) ?? null
  const [days, setDays] = useState<30 | 90>(30)
  const window = useMemo(() => windowsFor(new Date(), days).current, [days])
  const locations = useQuery({ queryKey: ['ranking-locations'], queryFn: getGbpCheckLocations })
  const titleOf = (id: number) => locations.data?.find((l) => l.id === id)?.title ?? `Local ${id}`
  const ids = group?.location_ids ?? []

  const reviewQueries = useQueries({
    queries: ids.map((id) => ({ queryKey: ['grp-reviews', id], queryFn: () => getGbpReviewsFull(id, 1000) })),
  })
  const metricQueries = useQueries({
    queries: ids.map((id) => ({
      queryKey: ['grp-metrics', id, window.start, window.end],
      queryFn: () => getGbpDailyMetrics(id, window.start, window.end),
    })),
  })

  if (groups.isLoading) return <Skeleton className="h-48 w-full" />
  if (!groups.data?.length) return <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">Crie um grupo para ver o relatório consolidado.</p>

  const loading = reviewQueries.some((q) => q.isLoading) || metricQueries.some((q) => q.isLoading)
  const perLocation = ids.map((id, i) => {
    const reviews = reviewTotals(reviewQueries[i]?.data ?? [], window)
    const metrics = metricTotals((metricQueries[i]?.data ?? []) as unknown as MetricLike[], window)
    return {
      id,
      reviews: reviews.reviews,
      ratingSum: reviews.ratingSum,
      ratedReviews: reviews.ratedReviews,
      responded: reviews.responded,
      impressions: metrics.impressions,
      actions: metrics.actions,
    }
  })
  const total = consolidateGroup(perLocation)

  return (
    <div className="space-y-4">
      <label className="space-y-1 text-sm">
        <span className="font-medium">Grupo</span>
        <select className="h-9 w-72 rounded-md border bg-background px-2" value={groupId ?? ''} onChange={(e) => onGroupChange(Number(e.target.value))}>
          <option value="" disabled>Escolha um grupo</option>
          {groups.data.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
        </select>
      </label>

      {group && (
        loading ? <Skeleton className="h-48 w-full" /> : (
          <>
            <label className="flex items-center gap-2 text-sm">
              <span className="text-muted-foreground">Período</span>
              <select className="h-8 rounded-md border bg-background px-2" value={days} onChange={(e) => setDays(Number(e.target.value) as 30 | 90)}>
                <option value={30}>Últimos 30 dias</option>
                <option value={90}>Últimos 90 dias</option>
              </select>
              <span className="text-xs text-muted-foreground">{total.locations} locais</span>
            </label>
            <div className="grid gap-3 md:grid-cols-4">
              {[
                { label: 'Avaliações', value: fmt(total.reviews) },
                { label: 'Média de estrelas', value: fmt(total.averageRating, 2) },
                { label: 'Taxa de resposta', value: total.responseRate == null ? '—' : `${fmt(total.responseRate, 1)}%` },
                { label: 'Visualizações', value: fmt(total.impressions) },
              ].map((k) => (
                <div key={k.label} className="rounded-lg border bg-card p-4">
                  <div className="text-xs text-muted-foreground">{k.label}</div>
                  <div className="text-2xl font-bold tabular-nums">{k.value}</div>
                </div>
              ))}
            </div>
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 text-left text-xs text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 font-medium">Local</th>
                    <th className="px-3 py-2 text-right font-medium">Avaliações</th>
                    <th className="px-3 py-2 text-right font-medium">Visualizações</th>
                    <th className="px-3 py-2 text-right font-medium">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {perLocation.map((row) => (
                    <tr key={row.id} className="border-t">
                      <td className="px-3 py-2">{titleOf(row.id)}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{row.reviews}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{fmt(row.impressions)}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{fmt(row.actions)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )
      )}
    </div>
  )
}
