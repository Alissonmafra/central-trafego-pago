// Linha + área do total acumulado, com uma segunda linha opcional (ex.: média) em eixo separado.
export interface AreaLinePoint {
  label: string
  total: number
  secondary?: number | null
}

export function AreaLineChart({ points, secondaryLabel, secondaryMax = 5 }: { points: AreaLinePoint[]; secondaryLabel?: string; secondaryMax?: number }) {
  if (points.length < 2) return <p className="py-6 text-center text-sm text-muted-foreground">Sem dados suficientes.</p>
  const W = 900
  const H = 220
  const P = 32
  const PT = P + 14 // espaço extra no topo para os rótulos de valor
  const maxTotal = Math.max(1, ...points.map((p) => p.total))
  const x = (i: number) => P + (i * (W - 2 * P)) / (points.length - 1)
  const yTotal = (v: number) => H - P - (v / maxTotal) * (H - P - PT)
  const ySecondary = (v: number) => H - P - (Math.max(0, Math.min(secondaryMax, v)) / secondaryMax) * (H - P - PT)

  const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${x(i)} ${yTotal(p.total)}`).join(' ')
  const areaPath = `${linePath} L ${x(points.length - 1)} ${H - P} L ${x(0)} ${H - P} Z`
  const hasSecondary = points.some((p) => p.secondary != null)
  const secondaryPts = points.filter((p) => p.secondary != null)
  const secondaryPath = hasSecondary
    ? points
        .map((p, i) => (p.secondary == null ? null : `${secondaryPts[0] === p ? 'M' : 'L'} ${x(i)} ${ySecondary(p.secondary)}`))
        .filter(Boolean)
        .join(' ')
    : ''

  return (
    <div className="w-full overflow-x-auto">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full min-w-[480px]" role="img" aria-label="Evolução no período">
        <path d={areaPath} className="fill-primary/10" />
        <path d={linePath} fill="none" className="stroke-primary" strokeWidth={2} />
        {hasSecondary && <path d={secondaryPath} fill="none" stroke="#f59e0b" strokeWidth={2} strokeDasharray="4 3" />}
        {points.map((p, i) => (
          <g key={i}>
            <circle cx={x(i)} cy={yTotal(p.total)} r={3} className="fill-primary">
              <title>{`${p.label}: ${p.total}`}</title>
            </circle>
            <text x={x(i)} y={yTotal(p.total) - 8} textAnchor="middle" className="fill-foreground text-[9px] font-semibold tabular-nums">{p.total}</text>
            {p.secondary != null && (
              <>
                <circle cx={x(i)} cy={ySecondary(p.secondary)} r={3} fill="#f59e0b">
                  <title>{`${p.label}: ${p.secondary}`}</title>
                </circle>
                <text x={x(i)} y={ySecondary(p.secondary) + 14} textAnchor="middle" fill="#b45309" className="text-[9px] font-semibold tabular-nums">{p.secondary}</text>
              </>
            )}
          </g>
        ))}
      </svg>
      <div className="mt-1 flex justify-between text-[11px] text-muted-foreground">
        <span>{points[0].label}</span>
        <span>{points[points.length - 1].label}</span>
      </div>
      {hasSecondary && secondaryLabel && (
        <div className="mt-1 flex items-center justify-center gap-4 text-[11px] text-muted-foreground">
          <span className="flex items-center gap-1"><span className="inline-block h-0.5 w-4 bg-primary" /> Total acumulado</span>
          <span className="flex items-center gap-1"><span className="inline-block h-0.5 w-4 border-t-2 border-dashed border-amber-500" /> {secondaryLabel}</span>
        </div>
      )}
    </div>
  )
}
