import { Bar, BarChart, CartesianGrid, LabelList, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { WeekdayTypeRow } from '@/lib/gbp/insights'
import type { SeriesSpec } from '@/components/gbp/SeriesChart'

// Barras horizontais empilhadas (segunda a domingo), com o valor dentro de cada segmento.
export function StackedWeekdayChart({ rows, series }: { rows: WeekdayTypeRow[]; series: SeriesSpec[] }) {
  return (
    <div className="h-80 w-full bg-card p-2">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} layout="vertical" margin={{ top: 8, right: 24, left: 8, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="currentColor" strokeOpacity={0.1} horizontal={false} />
          <XAxis type="number" tick={{ fontSize: 11 }} />
          <YAxis type="category" dataKey="day" tick={{ fontSize: 11 }} width={64} />
          <Tooltip />
          <Legend wrapperStyle={{ fontSize: 11 }} />
          {series.map((s) => (
            <Bar key={s.key} dataKey={s.key} name={s.label} stackId="wd" fill={s.color}>
              <LabelList dataKey={s.key} position="inside" fill="#fff" fontSize={10} formatter={(v: number) => (v > 0 ? v.toLocaleString('pt-BR') : '')} />
            </Bar>
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
