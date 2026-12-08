import { formatMetricValue } from '@/lib/metrics'

/** Número com o nome do resultado e a divisão por tipo de conversão. */
export function GoogleResult({ value, label, breakdown, hasData }: { value: number; label: string | null; breakdown: { label: string; results: number }[] | null; hasData: boolean }) {
  if (!hasData) return <>—</>
  const num = (n: number) => formatMetricValue(n, Number.isInteger(Number(n)) ? 'integer' : 'decimal')
  return (
    <>
      {num(value)}
      <span className="block text-[11px] text-muted-foreground">{label ?? 'Conversões'}</span>
      {breakdown && breakdown.length > 1 && breakdown.map((b) => <span key={b.label} className="block whitespace-nowrap text-[11px] text-muted-foreground">{num(b.results)} {b.label}</span>)}
    </>
  )
}
