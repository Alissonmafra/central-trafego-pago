import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { AppShell } from '@/components/layout/AppShell'
import { getAgencyDailyTrend, getAgencyPeriodMetrics } from '@/lib/api'
import { METRICS } from '@/lib/metrics'
import { previousPeriod, resolvePreset, type DateRange, type PeriodPreset } from '@/lib/period'
import { PeriodPicker } from '@/components/PeriodPicker'
import { TrendChart } from '@/components/TrendChart'
import { MetricCard } from '@/components/MetricCard'

const CORE_METRICS = ['spend', 'results', 'cost_per_result', 'ctr', 'cpc', 'cpm'] as const

export default function Performance() {
  const [preset, setPreset] = useState<PeriodPreset>('last30')
  const [customRange, setCustomRange] = useState<DateRange>()
  const period = resolvePreset(preset, customRange)
  const prevPeriod = previousPeriod(period)

  const trendQuery = useQuery({
    queryKey: ['agency-daily-trend', period.start, period.end],
    queryFn: () => getAgencyDailyTrend(period.start, period.end),
  })

  const metricsQuery = useQuery({
    queryKey: ['agency-finance', period.start, period.end],
    queryFn: () => getAgencyPeriodMetrics(period.start, period.end),
  })
  const prevMetricsQuery = useQuery({
    queryKey: ['agency-finance', prevPeriod.start, prevPeriod.end],
    queryFn: () => getAgencyPeriodMetrics(prevPeriod.start, prevPeriod.end),
  })

  const trendPoints = (trendQuery.data ?? []).map((t) => ({ date: t.date, value: t.spend }))
  const resultsPoints = (trendQuery.data ?? []).map((t) => ({ date: t.date, value: t.results }))

  return (
    <AppShell title="Performance" subtitle="Evolução do investimento e resultados de toda a agência ao longo do tempo">
      <div className="mb-6 flex justify-end">
        <PeriodPicker value={preset} onChange={setPreset} showCompare={false} customRange={customRange} onCustomRangeChange={setCustomRange} />
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-3">
        {CORE_METRICS.map((key) => (
          <MetricCard
            key={key}
            definition={METRICS[key]}
            value={metricsQuery.data?.[key as keyof typeof metricsQuery.data] as number | null}
            previousValue={prevMetricsQuery.data?.[key as keyof typeof prevMetricsQuery.data] as number | null}
            showComparison
          />
        ))}
      </div>

      <div className="mb-6 rounded-lg border bg-card p-4">
        <h3 className="mb-3 text-sm font-semibold text-muted-foreground">Investimento por dia</h3>
        <TrendChart points={trendPoints} height={80} />
      </div>

      <div className="rounded-lg border bg-card p-4">
        <h3 className="mb-3 text-sm font-semibold text-muted-foreground">Resultados por dia</h3>
        <TrendChart points={resultsPoints} height={80} color="#10b981" />
      </div>
    </AppShell>
  )
}
