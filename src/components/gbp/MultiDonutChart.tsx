import { Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import type { DonutSlice } from '@/lib/gbp/insights'

// Rosca com várias fatias (ex.: impressões por canal), rótulos com valor e %, legenda embaixo.
export function MultiDonutChart({ slices, totalLabel }: { slices: DonutSlice[]; totalLabel?: string }) {
  const total = slices.reduce((a, s) => a + s.value, 0)
  if (total === 0) return <p className="py-10 text-center text-sm text-muted-foreground">Sem dados no período.</p>

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={slices}
            dataKey="value"
            nameKey="label"
            innerRadius="55%"
            outerRadius="80%"
            paddingAngle={1}
            label={({ value, percent }) => `${Number(value).toLocaleString('pt-BR')} (${(percent! * 100).toFixed(1)}%)`}
            labelLine={false}
          >
            {slices.map((s) => (
              <Cell key={s.key} fill={s.color} />
            ))}
          </Pie>
          <Tooltip formatter={(v: number, _n, p) => [`${v.toLocaleString('pt-BR')} (${((v / total) * 100).toFixed(1)}%)`, p.payload.label]} />
          <Legend verticalAlign="bottom" wrapperStyle={{ fontSize: 11 }} formatter={(v) => v} />
        </PieChart>
      </ResponsiveContainer>
      {totalLabel && <p className="-mt-2 text-center text-xs text-muted-foreground">{totalLabel}: {total.toLocaleString('pt-BR')}</p>}
    </div>
  )
}
