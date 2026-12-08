import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getGbpDailyMetrics } from '@/lib/api'
import { ACTION_KEYS, engagementOverview } from '@/lib/relatorio/engajamento'
import { ACTION_LABELS, type DailyRow } from '@/lib/relatorio/metricas'

const COLORS: Record<string, string> = {
  call_clicks: 'bg-emerald-500',
  direction_requests: 'bg-orange-500',
  website_clicks: 'bg-sky-500',
  conversations: 'bg-violet-500',
  bookings: 'bg-pink-500',
  food_orders: 'bg-amber-500',
}
const fmt = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1).replace('.', ',')}K` : String(n))
const pctText = (n: number) => `${n.toFixed(1).replace('.', ',')}%`

export function EngajamentoModulo({ locationId, period, data }: { locationId: number; period: string; data?: unknown[] }) {
  const range = useMemo(() => {
    const end = new Date()
    const start = new Date(end)
    start.setDate(start.getDate() - (period === 'tudo' ? 730 : Number(period)))
    const iso = (d: Date) => d.toISOString().slice(0, 10)
    return { start: iso(start), end: iso(end) }
  }, [period])
  const metrics = useQuery({
    queryKey: ['gbp-daily-metrics', locationId, range.start, range.end],
    queryFn: () => getGbpDailyMetrics(locationId, range.start, range.end),
    enabled: !data && locationId > 0,
  })
  const rows = useMemo(() => ((data ?? metrics.data ?? []) as unknown as DailyRow[]), [data, metrics.data])
  const o = useMemo(() => engagementOverview(rows), [rows])
  const maxWeek = Math.max(1, ...o.weekdays.map((w) => w.total))

  if (metrics.isLoading) return <p className="text-sm text-muted-foreground">Carregando interações…</p>
  if (rows.length === 0) return <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">Sem interações no período.</p>

  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <h3 className="text-sm font-semibold">Visão geral de interações</h3>
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-lg border bg-card p-3"><div className="text-lg font-semibold tabular-nums">{fmt(o.total)}</div><div className="text-xs text-muted-foreground">Total de interações</div></div>
          {ACTION_KEYS.map((k) => (
            <div key={k} className="rounded-lg border bg-card p-3">
              <div className="text-lg font-semibold tabular-nums">{fmt(o.totals[k])}</div>
              <div className="text-xs text-muted-foreground">{ACTION_LABELS[k]}</div>
              <div className="text-[11px] text-muted-foreground">{pctText(o.shares[k])} do total</div>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-2 rounded-lg border bg-card p-4">
        <h3 className="text-sm font-semibold">Distribuição de interações</h3>
        <div className="flex h-4 overflow-hidden rounded">
          {ACTION_KEYS.filter((k) => o.totals[k] > 0).map((k) => (
            <div key={k} className={COLORS[k]} style={{ width: `${o.shares[k]}%` }} title={`${ACTION_LABELS[k]}: ${pctText(o.shares[k])}`} />
          ))}
        </div>
        <ul className="space-y-2 text-sm">
          {ACTION_KEYS.map((k) => (
            <li key={k} className="grid grid-cols-[8rem_1fr_6rem] items-center gap-3">
              <span className="flex items-center gap-2"><span className={`size-2.5 rounded-full ${COLORS[k]}`} />{ACTION_LABELS[k]}</span>
              <div className="h-2 rounded bg-muted"><div className={`h-2 rounded ${COLORS[k]}`} style={{ width: `${o.shares[k]}%` }} /></div>
              <span className="text-right tabular-nums text-muted-foreground">{fmt(o.totals[k])} · {pctText(o.shares[k])}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-3 rounded-lg border bg-card p-4">
        <h3 className="text-sm font-semibold">Evolução mensal por tipo</h3>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {ACTION_KEYS.map((k) => (
            <div key={k} className="rounded-md border p-3 text-sm">
              <div className="font-medium">{ACTION_LABELS[k]}</div>
              <div className="mt-1 text-xs text-muted-foreground">Média por mês: <strong className="text-foreground">{fmt(o.perType[k].average)}</strong></div>
              <div className="text-xs text-muted-foreground">Máximo: {fmt(o.perType[k].max)} · Mínimo: {fmt(o.perType[k].min)}</div>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-2 rounded-lg border bg-card p-4">
        <h3 className="text-sm font-semibold">Padrões semanais</h3>
        {o.rankedWeekdays.map((w) => (
          <div key={w.name} className="grid grid-cols-[4rem_1fr_5rem] items-center gap-3 text-sm">
            <span>{w.name}</span>
            <div className="h-3 rounded bg-muted"><div className="h-3 rounded bg-emerald-500" style={{ width: `${Math.round((w.total / maxWeek) * 100)}%` }} /></div>
            <span className="text-right tabular-nums text-muted-foreground">{fmt(w.total)}</span>
          </div>
        ))}
      </section>

      <section className="space-y-3 rounded-lg border bg-card p-4">
        <h3 className="text-sm font-semibold">Análise de crescimento</h3>
        {o.insufficientGrowth ? (
          <p className="text-sm text-muted-foreground">Dados insuficientes para crescimento: são necessários pelo menos 2 meses.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="text-left text-muted-foreground">
                <tr><th className="py-2 pr-3 font-medium">Mês</th>{ACTION_KEYS.map((k) => <th key={k} className="py-2 pr-3 text-right font-medium">{ACTION_LABELS[k]}</th>)}</tr>
              </thead>
              <tbody>
                {o.growth.map((g) => (
                  <tr key={g.month} className="border-t">
                    <td className="py-2 pr-3">{g.month.slice(5)}/{g.month.slice(0, 4)}</td>
                    {ACTION_KEYS.map((k) => {
                      const v = g.values[k]
                      return (
                        <td key={k} className="py-2 pr-3 text-right tabular-nums">
                          {fmt(v.value)}
                          {v.variation != null && <span className={`ml-1 ${v.variation >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>{v.variation >= 0 ? '+' : ''}{pctText(v.variation)}</span>}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
