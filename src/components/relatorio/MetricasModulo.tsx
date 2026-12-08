import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getGbpDailyMetrics } from '@/lib/api'
import { ACTION_LABELS, metricsOverview, type DailyRow } from '@/lib/relatorio/metricas'

const fmt = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1).replace('.', ',')}K` : String(n))
const pct = (n: number | null) => (n == null ? '—' : `${n.toFixed(1).replace('.', ',')}%`)

function Card({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-lg border bg-card p-3">
      <div className="text-lg font-semibold tabular-nums">{value}</div>
      <div className="text-xs text-muted-foreground">{label}</div>
      {hint && <div className="text-[11px] text-muted-foreground">{hint}</div>}
    </div>
  )
}

export function MetricasModulo({ locationId, period, data, periodLabel }: { locationId: number; period: string; data?: unknown[]; periodLabel?: string }) {
  const range = useMemo(() => {
    const end = new Date()
    const start = new Date(end)
    start.setDate(start.getDate() - (period === 'tudo' ? 730 : Number(period)))
    const iso = (d: Date) => d.toISOString().slice(0, 10)
    return { start: iso(start), end: iso(end), days: Math.round((end.getTime() - start.getTime()) / 86_400_000) }
  }, [period])
  const metrics = useQuery({
    queryKey: ['gbp-daily-metrics', locationId, range.start, range.end],
    queryFn: () => getGbpDailyMetrics(locationId, range.start, range.end),
    enabled: !data && locationId > 0,
  })
  const rows = useMemo(() => ((data ?? metrics.data ?? []) as unknown as DailyRow[]), [data, metrics.data])
  const o = useMemo(() => metricsOverview(rows), [rows])
  const maxMonth = Math.max(1, ...o.months.map((m) => m.views))
  const maxDay = Math.max(1, ...o.weekdays.map((w) => w.views))
  const totalActions = Math.max(1, o.interactions)

  if (metrics.isLoading) return <p className="text-sm text-muted-foreground">Carregando métricas…</p>
  if (rows.length === 0) return <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">Sem métricas no período. Os dados vêm do Google e podem levar alguns dias para aparecer.</p>

  return (
    <div className="space-y-6">
      <p className="text-xs text-muted-foreground">{periodLabel ? `Período: ${periodLabel}.` : `Período de ${range.days} dias.`} Os dados vêm do Google e os últimos 4 a 6 dias podem não estar disponíveis.</p>

      <div className="rounded-md border border-sky-200 bg-sky-50 p-3 text-xs text-sky-900">
        <strong>Taxa de interesse:</strong> interações ÷ visualizações × 100. Interações são ligações, rotas, cliques no site e mensagens, reservas e pedidos quando houver. Exemplo: 100 pessoas viram o perfil e 28 clicaram para ligar ou pedir rotas, então a taxa é 28%.
      </div>

      <section className="grid gap-3 sm:grid-cols-3">
        <Card label="Visualizações totais" value={fmt(o.views)} />
        <Card label="Interações totais" value={fmt(o.interactions)} />
        <Card label="Taxa de interesse" value={pct(o.rate)} />
        <Card label="Acesso por dispositivos móveis" value={pct(o.mobilePct)} />
        <Card label="Acesso por computadores" value={pct(o.desktopPct)} />
        <Card label="Dia mais ativo" value={o.topDay ?? '—'} />
      </section>

      <section className="grid gap-3 sm:grid-cols-3">
        <Card label="Visualizações" value={fmt(o.views)} hint={`${o.interactions} ações`} />
        <Card label="Taxa de interesse" value={pct(o.rate)} hint={`${o.interactions} de ${fmt(o.views)} impressões`} />
        <Card label="Pontuação de engajamento" value={String(o.engagement.score)} hint={o.engagement.label} />
        <Card label="Ação mais popular" value={o.topAction ?? '—'} hint={o.topAction ? `${fmt(o.topActionTotal)} interações` : undefined} />
        <Card label="Principal fonte" value={o.mainSource ?? '—'} />
      </section>

      <section className="space-y-2 rounded-lg border bg-card p-4">
        <h3 className="text-sm font-semibold">Funil de interesse</h3>
        <p className="text-sm">De cada 100 visualizações, <strong>{o.funnel.perHundred.toString().replace('.', ',')}</strong> viram interação. <strong>{o.funnel.noInteraction.toString().replace('.', ',')}%</strong> veem o perfil e não interagem.</p>
      </section>

      <section className="space-y-2 rounded-lg border bg-card p-4">
        <h3 className="text-sm font-semibold">Interações dos usuários</h3>
        {(Object.keys(ACTION_LABELS) as (keyof typeof ACTION_LABELS)[]).map((k) => {
          const v = o.actionTotals[k]
          return (
            <div key={k} className="grid grid-cols-[8rem_1fr_6rem] items-center gap-3 text-sm">
              <span>{ACTION_LABELS[k]}</span>
              <div className="h-3 rounded bg-muted"><div className="h-3 rounded bg-emerald-500" style={{ width: `${Math.round((v / totalActions) * 100)}%` }} /></div>
              <span className="text-right tabular-nums text-muted-foreground">{fmt(v)} · {pct(Math.round((v / totalActions) * 1000) / 10)}</span>
            </div>
          )
        })}
      </section>

      <section className="space-y-2 rounded-lg border bg-card p-4">
        <h3 className="text-sm font-semibold">Análise por dia da semana</h3>
        {o.weekdays.map((w) => (
          <div key={w.name} className="grid grid-cols-[4rem_1fr_5rem] items-center gap-3 text-sm">
            <span>{w.name}</span>
            <div className="h-3 rounded bg-muted"><div className="h-3 rounded bg-sky-500" style={{ width: `${Math.round((w.views / maxDay) * 100)}%` }} /></div>
            <span className="text-right tabular-nums text-muted-foreground">{fmt(w.views)}</span>
          </div>
        ))}
      </section>

      <section className="space-y-3 rounded-lg border bg-card p-4">
        <h3 className="text-sm font-semibold">Tendências de crescimento</h3>
        <div className="flex h-36 items-end gap-1 pt-4">
          {o.months.map((m, i) => (
            <div key={m.month} className="flex min-w-0 flex-1 flex-col items-center gap-1">
              <span className="text-[10px] tabular-nums text-muted-foreground">{fmt(m.views)}</span>
              <div className="flex h-24 w-6 items-end"><div className="w-full rounded-t bg-sky-500" style={{ height: `${Math.max(2, Math.round((m.views / maxMonth) * 96))}px` }} /></div>
              <span className="text-[10px] text-muted-foreground">{m.month.slice(2)}</span>
              <span className="text-[10px] text-violet-700">média {fmt(o.movingAverage[i])}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
