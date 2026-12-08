import { delta, type Direction } from '@/lib/compare'
import { formatMetricValue } from '@/lib/metrics'
import { cn } from '@/lib/utils'

const TONE = { good: 'text-emerald-600', bad: 'text-red-600', neutral: 'text-muted-foreground' }

interface Props {
  show: boolean
  current: number | null | undefined
  previous: number | null | undefined
  direction: Direction
  format: Parameters<typeof formatMetricValue>[1]
  currency?: string
}

/** Variação contra o período anterior, com o valor de antes ao lado. */
export function CompareDelta({ show, current, previous, direction, format, currency }: Props) {
  if (!show) return null
  const d = delta(current, previous, direction)
  if (!d) return null
  const before = formatMetricValue(Number(previous), format === 'integer' && !Number.isInteger(Number(previous)) ? 'decimal' : format, currency)
  return (
    <span className="block whitespace-nowrap text-[11px] text-muted-foreground" title={`Período anterior: ${before}`}>
      <span className={cn('font-medium', TONE[d.tone])}>{d.text}</span>
      {d.text !== 'novo' && ` antes ${before}`}
    </span>
  )
}
