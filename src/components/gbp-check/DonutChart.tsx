// Rosca com dois valores (ex.: respondidas × sem resposta), rótulos com quantidade e %.
export function DonutChart({
  yes,
  no,
  yesLabel,
  noLabel,
  color = '#4f46e5',
}: {
  yes: number
  no: number
  yesLabel: string
  noLabel: string
  color?: string
}) {
  const total = yes + no
  if (total === 0) return <p className="py-6 text-center text-sm text-muted-foreground">Sem dados.</p>
  const R = 60
  const C = 2 * Math.PI * R
  const yesFrac = yes / total
  const yesLen = C * yesFrac
  return (
    <div className="flex flex-wrap items-center justify-center gap-6">
      <svg viewBox="0 0 160 160" className="size-40" role="img" aria-label={`${yesLabel}: ${yes} de ${total}`}>
        <circle cx={80} cy={80} r={R} fill="none" stroke="#e5e7eb" strokeWidth={22} />
        <circle
          cx={80}
          cy={80}
          r={R}
          fill="none"
          stroke={color}
          strokeWidth={22}
          strokeDasharray={`${yesLen} ${C - yesLen}`}
          strokeDashoffset={C / 4}
          transform="scale(-1,1) translate(-160,0)"
        />
        <text x={80} y={75} textAnchor="middle" className="fill-foreground text-2xl font-bold">
          {Math.round(yesFrac * 100)}%
        </text>
        <text x={80} y={94} textAnchor="middle" className="fill-muted-foreground text-[10px]">
          {yesLabel.toLowerCase()}
        </text>
      </svg>
      <ul className="space-y-1 text-sm">
        <li className="flex items-center gap-2">
          <span className="size-2.5 rounded-full" style={{ background: color }} aria-hidden />
          {yesLabel}: <strong className="tabular-nums">{yes}</strong> ({Math.round(yesFrac * 100)}%)
        </li>
        <li className="flex items-center gap-2">
          <span className="size-2.5 rounded-full bg-muted-foreground/30" aria-hidden />
          {noLabel}: <strong className="tabular-nums">{no}</strong> ({Math.round((1 - yesFrac) * 100)}%)
        </li>
      </ul>
    </div>
  )
}
