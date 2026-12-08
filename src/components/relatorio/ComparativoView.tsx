import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getGbpCriteriaMeta, getGbpDailyMetrics, getGbpHealthHistory, getGbpHealthItems, getGbpReviewsFull } from '@/lib/api'
import { Skeleton } from '@/components/ui/skeleton'
import { compareValues, itemClass, metricTotals, reviewTotals, stabilityLabel, variance, windowsFor, type Change, type MetricLike } from '@/lib/relatorio/comparativo'

const STABILITY_TEXT = {
  estavel: 'Estável (variância abaixo de 5)',
  intermediaria: 'Intermediária',
  instavel: 'Instável (variância acima de 15)',
} as const
const CLASS_RANK = { fraco: 0, razoavel: 1, bom: 2 } as const

function Arrow({ change }: { change: Change }) {
  if (change.direction == null) return <span className="text-muted-foreground">—</span>
  const symbol = change.direction === 'up' ? '▲' : change.direction === 'down' ? '▼' : '■'
  const color = change.direction === 'up' ? 'text-emerald-700' : change.direction === 'down' ? 'text-red-700' : 'text-muted-foreground'
  return (
    <span className={`tabular-nums ${color}`}>
      {symbol} {change.delta! > 0 ? '+' : ''}{change.delta!.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}
      {change.pct != null && ` (${change.pct > 0 ? '+' : ''}${change.pct.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%)`}
    </span>
  )
}

const fmt = (v: number | null, digits = 0) => (v == null ? '—' : v.toLocaleString('pt-BR', { maximumFractionDigits: digits, minimumFractionDigits: digits }))

export function ComparativoView({ locationId }: { locationId: number }) {
  const [days, setDays] = useState<30 | 90>(30)
  const [formato, setFormato] = useState<'completo' | 'simples'>('completo')
  const windows = useMemo(() => windowsFor(new Date(), days), [days])
  const range = { start: windows.previous.start, end: windows.current.end }

  const reviews = useQuery({ queryKey: ['cmp-reviews', locationId], queryFn: () => getGbpReviewsFull(locationId, 1000), enabled: locationId > 0 })
  const metrics = useQuery({
    queryKey: ['cmp-metrics', locationId, range.start, range.end],
    queryFn: () => getGbpDailyMetrics(locationId, range.start, range.end),
    enabled: locationId > 0,
  })
  const health = useQuery({ queryKey: ['cmp-health', locationId], queryFn: () => getGbpHealthHistory(locationId), enabled: locationId > 0 })
  const criteria = useQuery({ queryKey: ['gbp-check-criteria'], queryFn: getGbpCriteriaMeta })

  const checkA = (health.data ?? []).find((h) => h.created_at.slice(0, 10) <= windows.current.end) ?? null
  const checkB = (health.data ?? []).find((h) => h.created_at.slice(0, 10) <= windows.previous.end) ?? null
  const itemsA = useQuery({ queryKey: ['cmp-items', checkA?.id], queryFn: () => getGbpHealthItems(checkA!.id), enabled: !!checkA })
  const itemsB = useQuery({ queryKey: ['cmp-items', checkB?.id], queryFn: () => getGbpHealthItems(checkB!.id), enabled: !!checkB })

  const stability = stabilityLabel(variance((health.data ?? []).filter((h) => h.created_at.slice(0, 10) >= windows.previous.start).map((h) => h.score)))

  const improved: string[] = []
  const worsened: string[] = []
  const nameOf = (key: string) => criteria.data?.find((c) => c.key === key)?.name ?? key
  for (const a of itemsA.data ?? []) {
    const b = (itemsB.data ?? []).find((x) => x.criterion_key === a.criterion_key)
    const ca = itemClass(a.status)
    const cb = b ? itemClass(b.status) : null
    if (!ca || !cb) continue
    if (CLASS_RANK[ca] > CLASS_RANK[cb]) improved.push(nameOf(a.criterion_key))
    if (CLASS_RANK[ca] < CLASS_RANK[cb]) worsened.push(nameOf(a.criterion_key))
  }

  if (reviews.isLoading || metrics.isLoading || health.isLoading) return <Skeleton className="h-64 w-full" />

  const rA = reviewTotals(reviews.data ?? [], windows.current)
  const rB = reviewTotals(reviews.data ?? [], windows.previous)
  const metricRows = (metrics.data ?? []) as unknown as MetricLike[]
  const mA = metricTotals(metricRows, windows.current)
  const mB = metricTotals(metricRows, windows.previous)
  const avg = (t: typeof rA) => (t.ratedReviews ? t.ratingSum / t.ratedReviews : null)
  const rate = (n: number, d: number) => (d ? (n / d) * 100 : null)

  const rows: { label: string; a: number | null; b: number | null; digits?: number; suffix?: string }[] = [
    { label: 'Nota de saúde', a: checkA?.score ?? null, b: checkB?.score ?? null },
    { label: 'Avaliações recebidas', a: rA.reviews, b: rB.reviews },
    { label: 'Média de estrelas', a: avg(rA), b: avg(rB), digits: 2 },
    { label: 'Taxa de resposta', a: rate(rA.responded, rA.reviews), b: rate(rB.responded, rB.reviews), digits: 1, suffix: '%' },
    { label: 'Taxa de comentários', a: rate(rA.commented, rA.reviews), b: rate(rB.commented, rB.reviews), digits: 1, suffix: '%' },
    { label: 'Visualizações do perfil', a: mA.impressions, b: mB.impressions },
    { label: 'Ações (rotas, ligações e site)', a: mA.actions, b: mB.actions },
  ]

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <label className="space-y-1">
          <span className="font-medium">Comparar</span>
          <select className="h-9 w-56 rounded-md border bg-background px-2" value={days} onChange={(e) => setDays(Number(e.target.value) as 30 | 90)}>
            <option value={30}>Últimos 30 dias × 30 anteriores</option>
            <option value={90}>Últimos 90 dias × 90 anteriores</option>
          </select>
        </label>
        <label className="space-y-1">
          <span className="font-medium">Formato</span>
          <select className="h-9 w-40 rounded-md border bg-background px-2" value={formato} onChange={(e) => setFormato(e.target.value as 'completo' | 'simples')}>
            <option value="completo">Completo</option>
            <option value="simples">Simples (cards)</option>
          </select>
        </label>
        {stability && <span className="rounded-full border px-2 py-0.5 text-xs">{STABILITY_TEXT[stability]}</span>}
      </div>

      {formato === 'simples' ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((row) => {
            const change = compareValues(row.a, row.b)
            return (
              <div key={row.label} className="rounded-lg border bg-card p-4">
                <div className="text-xs text-muted-foreground">{row.label}</div>
                <div className="text-2xl font-bold tabular-nums">{fmt(row.a, row.digits)}{row.a != null && row.suffix}</div>
                <div className="mt-1 text-xs text-muted-foreground">antes: {fmt(row.b, row.digits)}{row.b != null && row.suffix}</div>
                <div className="mt-1 text-xs"><Arrow change={change} /></div>
              </div>
            )
          })}
        </div>
      ) : (
      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-left text-xs text-muted-foreground">
            <tr>
              <th className="px-3 py-2 font-medium">Indicador</th>
              <th className="px-3 py-2 text-right font-medium">Período A (atual)</th>
              <th className="px-3 py-2 text-right font-medium">Período B (anterior)</th>
              <th className="px-3 py-2 text-right font-medium">Variação</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const change = compareValues(row.a, row.b)
              return (
                <tr key={row.label} className="border-t">
                  <td className="px-3 py-2">{row.label}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{fmt(row.a, row.digits)}{row.a != null && row.suffix}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{fmt(row.b, row.digits)}{row.b != null && row.suffix}</td>
                  <td className="px-3 py-2 text-right"><Arrow change={change} /></td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-lg border bg-card p-4">
          <div className="text-sm font-semibold">Itens que melhoraram</div>
          <ul className="mt-2 list-inside list-disc text-sm">{improved.length ? improved.map((n) => <li key={n}>{n}</li>) : <li className="list-none text-muted-foreground">Nenhum</li>}</ul>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <div className="text-sm font-semibold">Itens que pioraram</div>
          <ul className="mt-2 list-inside list-disc text-sm">{worsened.length ? worsened.map((n) => <li key={n}>{n}</li>) : <li className="list-none text-muted-foreground">Nenhum</li>}</ul>
        </div>
      </div>
    </div>
  )
}
