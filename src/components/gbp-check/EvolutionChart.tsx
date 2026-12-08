import { useMemo, useState } from 'react'
import type { GbpHealthCheck } from '@/types'

const fmtDate = (iso: string) => {
  const d = new Date(iso)
  return `${String(d.getDate()).padStart(2, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${d.getFullYear()}`
}

// Linha da nota ao longo das análises (doc 25, §8): curva suave com área verde, faixas de fundo e
// zoom de período (dois controles de intervalo, no lugar do dataZoom do ECharts).
export function EvolutionChart({ checks }: { checks: GbpHealthCheck[] }) {
  const sorted = useMemo(() => [...checks].sort((a, b) => a.created_at.localeCompare(b.created_at)), [checks])
  const [range, setRange] = useState<[number, number]>([0, 100])

  if (sorted.length < 2) {
    return <p className="py-6 text-center text-sm text-muted-foreground">Faça pelo menos duas análises para ver a evolução.</p>
  }

  const from = Math.round((range[0] / 100) * (sorted.length - 1))
  const to = Math.max(from + 1, Math.round((range[1] / 100) * (sorted.length - 1)))
  const points = sorted.slice(from, to + 1)

  const W = 600
  const H = 200
  const P = 28
  const x = (i: number) => P + (i * (W - 2 * P)) / Math.max(1, points.length - 1)
  const y = (v: number) => H - P - (Math.max(0, Math.min(100, v)) / 100) * (H - 2 * P)

  // Curva suave: Catmull-Rom convertido em Béziers cúbicas.
  const smoothPath = (() => {
    if (points.length < 2) return ''
    const pts = points.map((p, i) => [x(i), y(p.score)] as const)
    let d = `M ${pts[0][0]} ${pts[0][1]}`
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] ?? pts[i]
      const p1 = pts[i]
      const p2 = pts[i + 1]
      const p3 = pts[i + 2] ?? p2
      const c1x = p1[0] + (p2[0] - p0[0]) / 6
      const c1y = p1[1] + (p2[1] - p0[1]) / 6
      const c2x = p2[0] - (p3[0] - p1[0]) / 6
      const c2y = p2[1] - (p3[1] - p1[1]) / 6
      d += ` C ${c1x} ${c1y}, ${c2x} ${c2y}, ${p2[0]} ${p2[1]}`
    }
    return d
  })()
  const areaPath = `${smoothPath} L ${x(points.length - 1)} ${H - P} L ${x(0)} ${H - P} Z`

  const labelEvery = Math.max(1, Math.ceil(points.length / 6))

  return (
    <div className="w-full space-y-2">
      <div className="w-full overflow-x-auto">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full min-w-[320px]" role="img" aria-label="Evolução da nota ao longo das análises">
          <defs>
            <linearGradient id="evo-area" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#00AA66" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#00AA66" stopOpacity="0" />
            </linearGradient>
          </defs>
          <rect x={P} y={y(100)} width={W - 2 * P} height={y(80) - y(100)} className="fill-emerald-500/10" />
          <rect x={P} y={y(80)} width={W - 2 * P} height={y(60) - y(80)} className="fill-amber-400/10" />
          <rect x={P} y={y(60)} width={W - 2 * P} height={y(0) - y(60)} className="fill-red-500/10" />
          {[0, 60, 80, 100].map((v) => (
            <text key={v} x={4} y={y(v) + 4} className="fill-muted-foreground text-[10px]">
              {v}
            </text>
          ))}
          <path d={areaPath} fill="url(#evo-area)" />
          <path d={smoothPath} fill="none" stroke="#00AA66" strokeWidth={2.5} />
          {points.map((p, i) => (
            <g key={p.id}>
              <circle cx={x(i)} cy={y(p.score)} r={3.5} fill="#00AA66">
                <title>{`${fmtDate(p.created_at)}: ${Math.round(p.score)}`}</title>
              </circle>
              {i % labelEvery === 0 && (
                <text x={x(i)} y={H - 6} textAnchor="middle" className="fill-muted-foreground text-[9px]">
                  {fmtDate(p.created_at)}
                </text>
              )}
            </g>
          ))}
        </svg>
      </div>
      <div className="flex items-center gap-2 px-1" aria-label="Zoom de período">
        <input
          type="range"
          min={0}
          max={100}
          value={range[0]}
          onChange={(e) => setRange(([, b]) => [Math.min(Number(e.target.value), b - 1), b])}
          className="h-1.5 w-full accent-emerald-600"
          aria-label="Início do período"
        />
        <input
          type="range"
          min={0}
          max={100}
          value={range[1]}
          onChange={(e) => setRange(([a]) => [a, Math.max(Number(e.target.value), a + 1)])}
          className="h-1.5 w-full accent-emerald-600"
          aria-label="Fim do período"
        />
      </div>
    </div>
  )
}
