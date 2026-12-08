import { useMemo, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { toPng } from 'html-to-image'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Download, GitCommitHorizontal, LineChart as LineIcon, TrendingDown, TrendingUp } from 'lucide-react'
import { getGbpDailyMetrics } from '@/lib/api'
import {
  aggregateMetrics,
  comparePeriodTotals,
  lastNDaysRange,
  monthToDateRange,
  previousRange,
  sameRangeLastYear,
  type MetricAggregation,
  type MetricDay,
  type PeriodRange,
} from '@/lib/gbp/insights'

const fmtBr = (d: string) => new Date(d + 'T00:00:00').toLocaleDateString('pt-BR')
const fmtPercent = (p: number | null) => (p === null ? '—' : `${p > 0 ? '+' : ''}${p.toFixed(2).replace('.', ',')}%`)

function totalImpressions(r: MetricDay) {
  return r.impressions_desktop_maps + r.impressions_desktop_search + r.impressions_mobile_maps + r.impressions_mobile_search
}
function totalInteractions(r: MetricDay) {
  return r.call_clicks + r.direction_requests + r.website_clicks + r.conversations + (r.bookings ?? 0) + (r.food_orders ?? 0)
}

function OverlayChart({ title, a, b }: { title: string; a: number[]; b: number[] }) {
  const ref = useRef<HTMLDivElement>(null)
  const [mode, setMode] = useState<'line' | 'bar'>('line')
  const len = Math.max(a.length, b.length)
  const points = Array.from({ length: len }, (_, i) => ({ day: `Dia ${i + 1}`, A: a[i] ?? null, B: b[i] ?? null }))
  const download = async () => {
    if (!ref.current) return
    const url = await toPng(ref.current, { backgroundColor: getComputedStyle(document.body).backgroundColor || '#ffffff', pixelRatio: 2 })
    const link = document.createElement('a')
    link.href = url
    link.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`
    link.click()
  }
  const Chart = mode === 'bar' ? BarChart : LineChart
  return (
    <div className="space-y-2 rounded-lg border p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-semibold">{title}</h4>
        <div className="flex gap-1.5">
          <Button size="sm" variant="outline" onClick={download}><Download className="size-3.5" aria-hidden /> PNG</Button>
          <Button size="sm" variant="outline" onClick={() => setMode((m) => (m === 'line' ? 'bar' : 'line'))}>
            {mode === 'line' ? <LineIcon className="size-3.5" aria-hidden /> : <GitCommitHorizontal className="size-3.5" aria-hidden />} {mode === 'line' ? 'Linha' : 'Barra'}
          </Button>
        </div>
      </div>
      <div ref={ref} className="h-56 w-full bg-card p-1">
        <ResponsiveContainer width="100%" height="100%">
          <Chart data={points} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="currentColor" strokeOpacity={0.1} />
            <XAxis dataKey="day" tick={{ fontSize: 10 }} />
            <YAxis tick={{ fontSize: 10 }} width={40} />
            <Tooltip />
            <Legend wrapperStyle={{ fontSize: 11 }} />
            {mode === 'bar' ? (
              <>
                <Bar dataKey="A" name="Período A" fill="#94a3b8" />
                <Bar dataKey="B" name="Período B" fill="#0ea5e9" />
              </>
            ) : (
              <>
                <Line type="monotone" dataKey="A" name="Período A" stroke="#94a3b8" dot={false} strokeWidth={2} />
                <Line type="monotone" dataKey="B" name="Período B" stroke="#0ea5e9" dot={false} strokeWidth={2} />
              </>
            )}
          </Chart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

export function PeriodComparisonModal({
  open,
  onOpenChange,
  locationId,
  minDate,
  maxDate,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  locationId: number
  minDate: string | null
  maxDate: string | null
}) {
  const [rangeB, setRangeB] = useState<PeriodRange>(() => lastNDaysRange(maxDate ?? new Date().toISOString().slice(0, 10), 30))
  const [rangeA, setRangeA] = useState<PeriodRange>(() => previousRange(rangeB))
  const [agg, setAgg] = useState<MetricAggregation>('day')

  const dataA = useQuery({ queryKey: ['gbp-metrics-compare-a', locationId, rangeA.start, rangeA.end], queryFn: () => getGbpDailyMetrics(locationId, rangeA.start, rangeA.end), enabled: open })
  const dataB = useQuery({ queryKey: ['gbp-metrics-compare-b', locationId, rangeB.start, rangeB.end], queryFn: () => getGbpDailyMetrics(locationId, rangeB.start, rangeB.end), enabled: open })

  const rowsA = useMemo(() => aggregateMetrics(dataA.data ?? [], agg), [dataA.data, agg])
  const rowsB = useMemo(() => aggregateMetrics(dataB.data ?? [], agg), [dataB.data, agg])
  const cards = useMemo(() => comparePeriodTotals(dataB.data ?? [], dataA.data ?? []), [dataB.data, dataA.data])

  const applyShortcut = (kind: 'month' | 'last30' | 'quarter' | 'yoy') => {
    const end = maxDate ?? new Date().toISOString().slice(0, 10)
    if (kind === 'month') { const b = monthToDateRange(end); setRangeB(b); setRangeA(previousRange(b)); return }
    if (kind === 'last30') { const b = lastNDaysRange(end, 30); setRangeB(b); setRangeA(previousRange(b)); return }
    if (kind === 'quarter') { const b = lastNDaysRange(end, 91); setRangeB(b); setRangeA(previousRange(b)); return }
    if (kind === 'yoy') { const b = monthToDateRange(end); setRangeB(b); setRangeA(sameRangeLastYear(b)); return }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88vh] w-full max-w-5xl overflow-y-auto sm:max-w-5xl">
        <DialogHeader>
          <DialogTitle>Comparativo de períodos — insights do negócio</DialogTitle>
        </DialogHeader>
        {minDate && maxDate && <p className="text-xs text-muted-foreground">Período disponível: {fmtBr(minDate)} a {fmtBr(maxDate)}</p>}

        <div className="flex flex-wrap items-end gap-3 rounded-lg border bg-muted/30 p-3">
          <label className="space-y-1 text-sm">
            <span className="font-medium">Período A</span>
            <span className="flex items-center gap-1">
              <input type="date" className="h-8 rounded-md border bg-background px-1.5 text-xs" value={rangeA.start} min={minDate ?? undefined} max={rangeA.end} onChange={(e) => setRangeA((r) => ({ ...r, start: e.target.value }))} />
              <span className="text-muted-foreground">a</span>
              <input type="date" className="h-8 rounded-md border bg-background px-1.5 text-xs" value={rangeA.end} min={rangeA.start} max={maxDate ?? undefined} onChange={(e) => setRangeA((r) => ({ ...r, end: e.target.value }))} />
            </span>
          </label>
          <span className="pb-1.5 text-xs text-muted-foreground">comparar com</span>
          <label className="space-y-1 text-sm">
            <span className="font-medium">Período B</span>
            <span className="flex items-center gap-1">
              <input type="date" className="h-8 rounded-md border bg-background px-1.5 text-xs" value={rangeB.start} min={minDate ?? undefined} max={rangeB.end} onChange={(e) => setRangeB((r) => ({ ...r, start: e.target.value }))} />
              <span className="text-muted-foreground">a</span>
              <input type="date" className="h-8 rounded-md border bg-background px-1.5 text-xs" value={rangeB.end} min={rangeB.start} max={maxDate ?? undefined} onChange={(e) => setRangeB((r) => ({ ...r, end: e.target.value }))} />
            </span>
          </label>
          <label className="space-y-1 text-sm">
            <span className="font-medium">Agregação</span>
            <span role="radiogroup" aria-label="Agregação" className="flex overflow-hidden rounded-md border text-xs">
              {(['day', 'week', 'month'] as const).map((v) => (
                <button key={v} type="button" role="radio" aria-checked={agg === v} onClick={() => setAgg(v)} className={`px-2 py-1 font-medium ${agg === v ? 'bg-foreground text-background' : 'text-muted-foreground hover:bg-muted'}`}>
                  {v === 'day' ? 'Diário' : v === 'week' ? 'Semanal' : 'Mensal'}
                </button>
              ))}
            </span>
          </label>
          <div className="flex flex-wrap gap-1.5">
            <Button size="sm" variant="outline" onClick={() => applyShortcut('month')}>Mês atual × anterior</Button>
            <Button size="sm" variant="outline" onClick={() => applyShortcut('last30')}>Últimos 30 × 30 anteriores</Button>
            <Button size="sm" variant="outline" onClick={() => applyShortcut('quarter')}>Trimestre × trimestre</Button>
            <Button size="sm" variant="outline" onClick={() => applyShortcut('yoy')}>Mesmo mês do ano passado</Button>
          </div>
        </div>

        <p className="text-sm text-muted-foreground">Comparando {fmtBr(rangeA.start)} a {fmtBr(rangeA.end)} com {fmtBr(rangeB.start)} a {fmtBr(rangeB.end)}</p>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {cards.map((c) => (
            <div key={c.key} className="rounded-lg border p-3">
              <div className="text-xs text-muted-foreground">{c.label}</div>
              <div className="text-xl font-bold tabular-nums">{c.current.toLocaleString('pt-BR')}</div>
              <div className={`mt-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${c.diff > 0 ? 'bg-emerald-100 text-emerald-700' : c.diff < 0 ? 'bg-red-100 text-red-700' : 'bg-muted text-muted-foreground'}`}>
                {c.diff > 0 ? <TrendingUp className="size-3" aria-hidden /> : c.diff < 0 ? <TrendingDown className="size-3" aria-hidden /> : null}
                {c.diff > 0 ? '+' : ''}{c.diff.toLocaleString('pt-BR')} ({fmtPercent(c.percent)})
              </div>
              <div className="mt-1 text-xs text-muted-foreground">{c.previous.toLocaleString('pt-BR')} no período anterior</div>
            </div>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <OverlayChart title="Impressões do negócio" a={rowsA.map(totalImpressions)} b={rowsB.map(totalImpressions)} />
          <OverlayChart title="Interações com o perfil" a={rowsA.map(totalInteractions)} b={rowsB.map(totalInteractions)} />
          <OverlayChart title="Chamadas" a={rowsA.map((r) => r.call_clicks)} b={rowsB.map((r) => r.call_clicks)} />
          <OverlayChart title="Direções" a={rowsA.map((r) => r.direction_requests)} b={rowsB.map((r) => r.direction_requests)} />
          <OverlayChart title="Website" a={rowsA.map((r) => r.website_clicks)} b={rowsB.map((r) => r.website_clicks)} />
        </div>
      </DialogContent>
    </Dialog>
  )
}
