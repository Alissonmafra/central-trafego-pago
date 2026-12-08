interface DemoRow {
  age: string
  gender: string
  value: number
}

/** Gráfico de barras simples de uma série, sem dependência externa. */
export function SimpleBarChart({ labels, values, color = '#10b981' }: { labels: string[]; values: number[]; color?: string }) {
  const max = Math.max(...values, 1)
  return (
    <div className="print:break-inside-avoid">
      <div className="flex h-32 items-end gap-1.5 border-b pb-1">
        {values.map((v, i) => (
          <div key={i} className="flex h-full flex-1 items-end justify-center">
            <div
              className="w-full rounded-t-sm"
              style={{ height: `${(v / max) * 100}%`, backgroundColor: color, minHeight: v > 0 ? 2 : 0 }}
              title={`${labels[i]}: ${Math.round(v)}`}
            />
          </div>
        ))}
      </div>
      <div className="mt-1 flex gap-1.5 text-[9px] text-muted-foreground">
        {labels.map((l, i) => (
          <div key={i} className="flex-1 truncate text-center">
            {l}
          </div>
        ))}
      </div>
    </div>
  )
}

const AGE_ORDER = ['13-17', '18-24', '25-34', '35-44', '45-54', '55-64', '65+']
const GENDER_COLOR: Record<string, string> = { M: '#10b981', F: '#4f46e5', U: '#94a3b8' }
const GENDER_LABEL: Record<string, string> = { M: 'Masculino', F: 'Feminino', U: 'Desconhecido' }

/** Gráfico de barras agrupadas por idade/gênero, sem dependência externa. */
export function DemographicsBarChart({ rows }: { rows: DemoRow[] }) {
  if (rows.length === 0) {
    return <p className="text-xs text-muted-foreground">Sem dados de audiência disponíveis.</p>
  }
  const ages = AGE_ORDER.filter((a) => rows.some((r) => r.age === a))
  const genders = [...new Set(rows.map((r) => r.gender))].sort()
  const max = Math.max(...rows.map((r) => r.value), 1)

  return (
    <div className="print:break-inside-avoid">
      <div className="flex h-40 items-end gap-3 border-b pb-1">
        {ages.map((age) => (
          <div key={age} className="flex h-full flex-1 items-end justify-center gap-0.5">
            {genders.map((g) => {
              const v = rows.find((r) => r.age === age && r.gender === g)?.value ?? 0
              return (
                <div
                  key={g}
                  className="w-3 rounded-t-sm"
                  style={{ height: `${(v / max) * 100}%`, backgroundColor: GENDER_COLOR[g] ?? '#94a3b8', minHeight: v > 0 ? 2 : 0 }}
                  title={`${age} · ${GENDER_LABEL[g] ?? g}: ${v}`}
                />
              )
            })}
          </div>
        ))}
      </div>
      <div className="mt-1 flex gap-3 text-[10px] text-muted-foreground">
        {ages.map((age) => (
          <div key={age} className="flex-1 text-center">
            {age}
          </div>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-3 text-xs">
        {genders.map((g) => (
          <div key={g} className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full" style={{ backgroundColor: GENDER_COLOR[g] ?? '#94a3b8' }} />
            {GENDER_LABEL[g] ?? g}
          </div>
        ))}
      </div>
    </div>
  )
}

/** Donut simples via conic-gradient, sem dependência externa. */
export function GenderPieChart({ rows }: { rows: DemoRow[] }) {
  const totals = new Map<string, number>()
  for (const r of rows) totals.set(r.gender, (totals.get(r.gender) ?? 0) + r.value)
  const total = [...totals.values()].reduce((a, b) => a + b, 0)
  if (total === 0) {
    return <p className="text-xs text-muted-foreground">Sem dados de gênero disponíveis.</p>
  }

  let acc = 0
  const stops: string[] = []
  const entries = [...totals.entries()].sort((a, b) => b[1] - a[1])
  for (const [g, v] of entries) {
    const start = (acc / total) * 360
    acc += v
    const end = (acc / total) * 360
    stops.push(`${GENDER_COLOR[g] ?? '#94a3b8'} ${start}deg ${end}deg`)
  }

  return (
    <div className="flex items-center gap-4 print:break-inside-avoid">
      <div
        className="size-28 shrink-0 rounded-full"
        style={{ background: `conic-gradient(${stops.join(', ')})` }}
      />
      <div className="space-y-1.5 text-xs">
        {entries.map(([g, v]) => (
          <div key={g} className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full" style={{ backgroundColor: GENDER_COLOR[g] ?? '#94a3b8' }} />
            {GENDER_LABEL[g] ?? g}
            <span className="font-medium text-foreground">{((v / total) * 100).toFixed(1)}%</span>
          </div>
        ))}
      </div>
    </div>
  )
}
