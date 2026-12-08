import { calculatePercentage, formatMetricValue } from '@/lib/metrics'

interface RetentionStep {
  label: string
  value: number | null // 0-100, já validado (nunca acima de 100 — ver lib/metrics.ts)
  invalid: boolean // true = havia dado, mas o cálculo bruto deu fora de [0,100]
  count: number // reproduções nesse nível — base do CPV daquele degrau
}

/**
 * Antes esse componente tinha seu próprio `pct()` local (não passava por
 * `calculatePercentage`) — o texto exibido usava o percentual bruto sem validar, só a largura da
 * barra era clampada visualmente. Isso deixava passar um "134%" como se fosse um número normal.
 * Corrigido na auditoria de métricas Meta Ads de 2026-08-31: mesma função central de todo o resto
 * do app, `value` só vem preenchido quando o cálculo é válido.
 */
export function VideoRetentionChart({
  impressions,
  videoPlays,
  p25,
  p50,
  p75,
  p95,
  p100,
  spend,
  currency,
}: {
  impressions: number
  videoPlays: number
  p25: number
  p50: number
  p75: number
  p95: number
  p100: number
  /** Gasto do anúncio no período — base do CPV de cada degrau (gasto ÷ reproduções naquele nível). */
  spend?: number
  currency?: string
}) {
  const step = (num: number, den: number): Pick<RetentionStep, 'value' | 'invalid' | 'count'> => {
    const r = calculatePercentage(num, den)
    return { value: r.value, invalid: r.reason === 'PERCENTAGE_ABOVE_100' || r.reason === 'PERCENTAGE_BELOW_0', count: num }
  }

  const steps: RetentionStep[] = [
    { label: '3s (Hook)', ...step(videoPlays, impressions) },
    { label: '25%', ...step(p25, videoPlays) },
    { label: '50%', ...step(p50, videoPlays) },
    { label: '75%', ...step(p75, videoPlays) },
    { label: '95%', ...step(p95, videoPlays) },
    { label: '100%', ...step(p100, videoPlays) },
  ]

  return (
    <div className="space-y-1.5">
      {spend !== undefined && (
        <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
          <span className="w-16 shrink-0" />
          <span className="flex-1" />
          <span className="w-10 shrink-0 text-right">Retenção</span>
          <span className="w-16 shrink-0 text-right">CPV</span>
        </div>
      )}
      {steps.map((s) => (
        <div key={s.label} className="flex items-center gap-2 text-xs">
          <span className="w-16 shrink-0 text-muted-foreground">{s.label}</span>
          <div className="h-3 flex-1 overflow-hidden rounded-sm bg-muted">
            <div className="h-full rounded-sm bg-indigo-500" style={{ width: `${s.value ?? 0}%` }} />
          </div>
          <span
            className="w-10 shrink-0 text-right font-medium tabular-nums"
            title={s.invalid ? 'Percentual calculado fora de 0–100% — provável inconsistência nos dados de vídeo desse anúncio. Não exibido.' : undefined}
          >
            {s.value !== null ? s.value.toFixed(0) + '%' : '—'}
          </span>
          {spend !== undefined && (
            <span className="w-16 shrink-0 text-right text-muted-foreground tabular-nums" title={`Gasto ÷ reproduções em "${s.label}"`}>
              {s.count > 0 ? formatMetricValue(spend / s.count, 'currency', currency) : '—'}
            </span>
          )}
        </div>
      ))}
    </div>
  )
}
