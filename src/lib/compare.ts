import { pctChange } from '@/lib/metrics'
import { formatDateBR, previousPeriod, type DateRange } from '@/lib/period'

export type Direction = 'higherIsBetter' | 'lowerIsBetter' | 'neutral'

export interface Delta {
  text: string
  tone: 'good' | 'bad' | 'neutral'
}

/** Variação contra o período anterior. Sem base de comparação, devolve null ("novo" quando antes era zero). */
export function delta(current: number | null | undefined, previous: number | null | undefined, direction: Direction): Delta | null {
  if (current == null || previous == null) return null
  const cur = Number(current)
  const prev = Number(previous)
  if (prev === 0) return cur > 0 ? { text: 'novo', tone: 'neutral' } : null
  const pct = pctChange(cur, prev)
  if (pct === null) return null
  if (Math.abs(pct) < 0.5) return { text: 'igual', tone: 'neutral' }
  const abs = Math.abs(pct)
  const text = `${pct > 0 ? '▲' : '▼'} ${abs >= 1000 ? '999+' : abs >= 10 ? Math.round(abs) : abs.toFixed(1).replace('.', ',')}%`
  if (direction === 'neutral') return { text, tone: 'neutral' }
  return { text, tone: pct > 0 === (direction === 'higherIsBetter') ? 'good' : 'bad' }
}

/** Texto do rodapé: com qual período está comparando. */
export function compareNote(period: DateRange, today: string): string {
  const p = previousPeriod(period)
  const range = p.start === p.end ? formatDateBR(p.start) : `${formatDateBR(p.start)} a ${formatDateBR(p.end)}`
  return `Comparando com ${range}, período anterior com a mesma quantidade de dias.${period.end >= today ? ' O período escolhido inclui hoje, que ainda não terminou, então a comparação fica para baixo.' : ''}`
}
