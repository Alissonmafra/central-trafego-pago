import { useRef, useState } from 'react'
import { Area, AreaChart, Bar, BarChart, Brush, CartesianGrid, ComposedChart, Legend, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { toPng } from 'html-to-image'
import { Button } from '@/components/ui/button'
import { Download, GitCommitHorizontal, Layers, LineChart as LineIcon, RotateCcw } from 'lucide-react'
import { average } from '@/lib/gbp/insights'

export interface SeriesSpec {
  key: string
  label: string
  color: string
}

export type SeriesPoint = { date: string } & Record<string, number | string>

const fmtDate = (d: string) => new Date(d + 'T00:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })

// Gráfico de série temporal com várias métricas: alterna linha/barra, empilhar, zoom e linha de média por série.
export function SeriesChart({
  title,
  points,
  series,
  stackableDefault = false,
  hideTitle = false,
}: {
  title: string
  points: SeriesPoint[]
  series: SeriesSpec[]
  stackableDefault?: boolean
  hideTitle?: boolean
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [mode, setMode] = useState<'line' | 'bar'>('line')
  const [stacked, setStacked] = useState(stackableDefault)
  const [zoomKey, setZoomKey] = useState(0)

  const download = async () => {
    if (!ref.current) return
    const url = await toPng(ref.current, { backgroundColor: getComputedStyle(document.body).backgroundColor || '#ffffff', pixelRatio: 2 })
    const a = document.createElement('a')
    a.href = url
    a.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`
    a.click()
  }

  const averages = series.map((s) => average(points.map((p) => Number(p[s.key]) || 0)))
  const Chart = mode === 'bar' ? BarChart : AreaChart

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {!hideTitle && <h3 className="text-sm font-semibold">{title}</h3>}
        <div className="ml-auto flex flex-wrap items-center gap-1.5">
          <Button size="sm" variant="outline" onClick={download} disabled={points.length === 0}>
            <Download className="size-3.5" aria-hidden /> PNG
          </Button>
          <Button size="sm" variant="outline" onClick={() => setZoomKey((k) => k + 1)}>
            <RotateCcw className="size-3.5" aria-hidden /> Restaurar
          </Button>
          <Button size="sm" variant="outline" onClick={() => setMode((m) => (m === 'line' ? 'bar' : 'line'))}>
            {mode === 'line' ? <LineIcon className="size-3.5" aria-hidden /> : <GitCommitHorizontal className="size-3.5" aria-hidden />} {mode === 'line' ? 'Linha' : 'Barra'}
          </Button>
          {series.length > 1 && (
            <Button size="sm" variant={stacked ? 'default' : 'outline'} onClick={() => setStacked((s) => !s)}>
              <Layers className="size-3.5" aria-hidden /> Empilhar
            </Button>
          )}
        </div>
      </div>
      <div ref={ref} className="h-64 w-full bg-card p-2">
        <ResponsiveContainer width="100%" height="100%">
          <Chart key={zoomKey} data={points} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="currentColor" strokeOpacity={0.1} />
            <XAxis dataKey="date" tick={{ fontSize: 11 }} tickFormatter={fmtDate} />
            <YAxis tick={{ fontSize: 11 }} width={44} />
            <Tooltip labelFormatter={(d) => fmtDate(String(d))} />
            {series.length > 1 && <Legend wrapperStyle={{ fontSize: 11 }} />}
            {series.map((s) =>
              mode === 'bar' ? (
                <Bar key={s.key} dataKey={s.key} name={s.label} fill={s.color} stackId={stacked ? 'stack' : s.key} />
              ) : (
                <Area key={s.key} type="monotone" dataKey={s.key} name={s.label} stroke={s.color} fill={s.color} fillOpacity={0.2} stackId={stacked ? 'stack' : s.key} />
              ),
            )}
            {series.map((s, i) => (
              <ReferenceLine
                key={`avg-${s.key}`}
                y={averages[i]}
                stroke={s.color}
                strokeDasharray="4 4"
                label={{ value: `média ${Math.round(averages[i]).toLocaleString('pt-BR')}`, position: 'right', fill: s.color, fontSize: 10 }}
              />
            ))}
            {points.length > 7 && <Brush dataKey="date" height={18} tickFormatter={fmtDate} />}
          </Chart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

// Gráfico com dois eixos: áreas empilhadas à esquerda e uma linha à direita (ex.: interações × impressões).
export function DualAxisChart({
  title,
  points,
  areaSeries,
  lineSeries,
  hideTitle = false,
}: {
  title: string
  points: SeriesPoint[]
  areaSeries: SeriesSpec[]
  lineSeries: SeriesSpec
  hideTitle?: boolean
}) {
  const ref = useRef<HTMLDivElement>(null)
  const download = async () => {
    if (!ref.current) return
    const url = await toPng(ref.current, { backgroundColor: getComputedStyle(document.body).backgroundColor || '#ffffff', pixelRatio: 2 })
    const a = document.createElement('a')
    a.href = url
    a.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`
    a.click()
  }
  const lineAvg = average(points.map((p) => Number(p[lineSeries.key]) || 0))

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {!hideTitle && <h3 className="text-sm font-semibold">{title}</h3>}
        <Button size="sm" variant="outline" className="ml-auto" onClick={download} disabled={points.length === 0}>
          <Download className="size-3.5" aria-hidden /> PNG
        </Button>
      </div>
      <div ref={ref} className="h-72 w-full bg-card p-2">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={points} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="currentColor" strokeOpacity={0.1} />
            <XAxis dataKey="date" tick={{ fontSize: 11 }} tickFormatter={fmtDate} />
            <YAxis yAxisId="left" tick={{ fontSize: 11 }} width={44} />
            <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11 }} width={44} />
            <Tooltip labelFormatter={(d) => fmtDate(String(d))} />
            <Legend wrapperStyle={{ fontSize: 11 }} />
            {areaSeries.map((s) => (
              <Area key={s.key} yAxisId="left" type="monotone" dataKey={s.key} name={s.label} stroke={s.color} fill={s.color} fillOpacity={0.2} stackId="int" />
            ))}
            <Line yAxisId="right" type="monotone" dataKey={lineSeries.key} name={lineSeries.label} stroke={lineSeries.color} dot={false} strokeWidth={2} />
            <ReferenceLine yAxisId="right" y={lineAvg} stroke={lineSeries.color} strokeDasharray="4 4" label={{ value: `média ${Math.round(lineAvg).toLocaleString('pt-BR')}`, position: 'right', fill: lineSeries.color, fontSize: 10 }} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
