// Rosca com várias categorias (doc 25, §3: distribuição de tipos de postagem).
export function MultiDonutChart({ segments }: { segments: { key: string; label: string; value: number; color: string }[] }) {
  const total = segments.reduce((a, s) => a + s.value, 0)
  if (total === 0) return <p className="py-6 text-center text-sm text-muted-foreground">Sem dados.</p>
  const R = 60
  const C = 2 * Math.PI * R
  const arcs = segments
    .filter((s) => s.value > 0)
    .reduce<{ key: string; label: string; value: number; color: string; len: number; offset: number; frac: number }[]>((acc, s) => {
      const frac = s.value / total
      const len = C * frac
      const offset = acc.length ? acc[acc.length - 1].offset + acc[acc.length - 1].len : 0
      return [...acc, { ...s, len, offset, frac }]
    }, [])

  return (
    <div className="flex flex-wrap items-center justify-center gap-6">
      <svg viewBox="0 0 160 160" className="size-40" role="img" aria-label="Distribuição por tipo">
        <circle cx={80} cy={80} r={R} fill="none" stroke="#e5e7eb" strokeWidth={22} />
        {arcs.map((a) => (
          <circle
            key={a.key}
            cx={80}
            cy={80}
            r={R}
            fill="none"
            stroke={a.color}
            strokeWidth={22}
            strokeDasharray={`${a.len} ${C - a.len}`}
            strokeDashoffset={C / 4 - a.offset}
            transform="scale(-1,1) translate(-160,0)"
          />
        ))}
        <text x={80} y={75} textAnchor="middle" className="fill-foreground text-2xl font-bold">
          {total}
        </text>
        <text x={80} y={94} textAnchor="middle" className="fill-muted-foreground text-[10px]">
          postagens
        </text>
      </svg>
      <ul className="space-y-1 text-sm">
        {segments.map((s) => (
          <li key={s.key} className="flex items-center gap-2">
            <span className="size-2.5 rounded-full" style={{ background: s.color }} aria-hidden />
            {s.label}: <strong className="tabular-nums">{s.value}</strong> ({Math.round((s.value / total) * 100)}%)
          </li>
        ))}
      </ul>
    </div>
  )
}
