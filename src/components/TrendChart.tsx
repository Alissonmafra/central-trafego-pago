interface Point {
  date: string
  value: number
}

/** Gráfico de linha leve, sem dependência externa — usado na seção "Evolução" do relatório. */
export function TrendChart({ points, height = 64, color = '#4f46e5' }: { points: Point[]; height?: number; color?: string }) {
  if (points.length < 2) {
    return <div className="flex h-16 items-center justify-center text-xs text-muted-foreground">Dados insuficientes para o gráfico.</div>
  }

  const width = 100 // viewBox percentual, escala com o container
  const values = points.map((p) => p.value)
  const max = Math.max(...values, 0)
  const min = Math.min(...values, 0)
  const range = max - min || 1

  const coords = points.map((p, i) => {
    const x = (i / (points.length - 1)) * width
    const y = height - ((p.value - min) / range) * height
    return `${x},${y}`
  })

  const areaPath = `M0,${height} L${coords.join(' L')} L${width},${height} Z`
  const linePath = `M${coords.join(' L')}`

  return (
    <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" className="h-16 w-full print:break-inside-avoid">
      <path d={areaPath} fill={color} opacity={0.08} />
      <path d={linePath} fill="none" stroke={color} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
    </svg>
  )
}
