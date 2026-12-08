// Gráfico de linhas suaves com várias séries (doc 25, §7: comparar até 10 palavras-chave por mês).
export interface MultiLineSeries {
  key: string
  label: string
  color: string
  values: (number | null)[]
}

export function MultiLineChart({ labels, series }: { labels: string[]; series: MultiLineSeries[] }) {
  if (labels.length < 2 || series.length === 0) {
    return <p className="py-6 text-center text-sm text-muted-foreground">Selecione ao menos uma palavra-chave para comparar.</p>
  }
  const W = 900
  const H = 240
  const P = 32
  const max = Math.max(1, ...series.flatMap((s) => s.values.filter((v): v is number => v != null)))
  const x = (i: number) => P + (i * (W - 2 * P)) / (labels.length - 1)
  const y = (v: number) => H - P - (v / max) * (H - 2 * P)

  const pathOf = (values: (number | null)[]) => {
    let d = ''
    let started = false
    values.forEach((v, i) => {
      if (v == null) return
      d += `${started ? 'L' : 'M'} ${x(i)} ${y(v)} `
      started = true
    })
    return d.trim()
  }

  return (
    <div className="w-full space-y-2">
      <div className="w-full overflow-x-auto">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full min-w-[480px]" role="img" aria-label="Comparação de palavras-chave por mês">
          {series.map((s) => (
            <g key={s.key}>
              <path d={pathOf(s.values)} fill="none" stroke={s.color} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
              {s.values.map((v, i) =>
                v == null ? null : (
                  <circle key={i} cx={x(i)} cy={y(v)} r={3} fill={s.color}>
                    <title>{`${s.label} · ${labels[i]}: ${v}`}</title>
                  </circle>
                ),
              )}
            </g>
          ))}
        </svg>
      </div>
      <div className="flex justify-between text-[11px] text-muted-foreground">
        <span>{labels[0]}</span>
        <span>{labels[labels.length - 1]}</span>
      </div>
      <div className="flex flex-wrap justify-center gap-3 text-xs">
        {series.map((s) => (
          <span key={s.key} className="flex items-center gap-1.5">
            <span className="inline-block h-0.5 w-4" style={{ background: s.color }} /> {s.label}
          </span>
        ))}
      </div>
    </div>
  )
}
