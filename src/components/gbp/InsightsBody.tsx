import { useMemo } from 'react'
import { MultiDonutChart } from '@/components/gbp/MultiDonutChart'
import { MetricChip } from '@/components/gbp/MetricChip'
import { DualAxisChart, SeriesChart, type SeriesPoint } from '@/components/gbp/SeriesChart'
import { StackedWeekdayChart } from '@/components/gbp/StackedWeekdayChart'
import { ExplainButton, ExplainTrigger, useChartExplanations } from '@/components/gbp/ChartExplanations'
import {
  aggregateMetrics,
  impressionDonutSlices,
  impressionTotals,
  interactionDonutSlices,
  interactionsByWeekdayByType,
  METRIC_COLORS,
  type MetricDay,
  type MetricAggregation,
} from '@/lib/gbp/insights'

export function InsightsBody({ rows, agg, aiLocationId }: { rows: MetricDay[]; agg: MetricAggregation; aiLocationId: number | null }) {
  const aggregated = useMemo(() => aggregateMetrics(rows, agg), [rows, agg])
  const imp = impressionTotals(rows)
  const impSlices = useMemo(() => impressionDonutSlices(rows), [rows])
  const interSlices = useMemo(() => interactionDonutSlices(rows), [rows])
  const weekdayRows = useMemo(() => interactionsByWeekdayByType(rows), [rows])

  const impressionPoints: SeriesPoint[] = aggregated.map((r) => ({
    date: r.date,
    search: r.impressions_desktop_search + r.impressions_mobile_search,
    maps: r.impressions_desktop_maps + r.impressions_mobile_maps,
  }))
  const interactionPoints: SeriesPoint[] = aggregated.map((r) => ({
    date: r.date,
    calls: r.call_clicks,
    directions: r.direction_requests,
    website: r.website_clicks,
    conversations: r.conversations,
    bookings: r.bookings ?? 0,
    food_orders: r.food_orders ?? 0,
  }))
  const callsPoints: SeriesPoint[] = aggregated.map((r) => ({ date: r.date, value: r.call_clicks }))
  const directionsPoints: SeriesPoint[] = aggregated.map((r) => ({ date: r.date, value: r.direction_requests }))
  const websitePoints: SeriesPoint[] = aggregated.map((r) => ({ date: r.date, value: r.website_clicks }))
  const impVsInterPoints: SeriesPoint[] = aggregated.map((r) => ({
    date: r.date,
    calls: r.call_clicks,
    directions: r.direction_requests,
    website: r.website_clicks,
    impressions: r.impressions_desktop_maps + r.impressions_desktop_search + r.impressions_mobile_maps + r.impressions_mobile_search,
  }))

  const chartsPayload = useMemo(
    () => ({
      impressoes_donut: impSlices.map((s) => ({ label: s.label, value: s.value })),
      evolucao_impressoes: { busca: imp.search, mapas: imp.maps, total: imp.total },
      interacoes_donut: interSlices.map((s) => ({ label: s.label, value: s.value })),
      evolucao_interacoes: interSlices.map((s) => ({ label: s.label, value: s.value })),
      chamadas: interSlices.find((s) => s.key === 'calls')?.value ?? 0,
      rotas: interSlices.find((s) => s.key === 'directions')?.value ?? 0,
      website: interSlices.find((s) => s.key === 'website')?.value ?? 0,
      dia_semana: weekdayRows,
      impressoes_x_interacoes: { impressoes: imp.total, chamadas: interSlices.find((s) => s.key === 'calls')?.value ?? 0 },
    }),
    [impSlices, interSlices, weekdayRows, imp.search, imp.maps, imp.total],
  )
  const chartExplain = useChartExplanations(aiLocationId, chartsPayload, 'insights_charts_explain')

  return (
    <div className="space-y-6">
      <div className="flex justify-end print:hidden">
        <ExplainTrigger busy={chartExplain.busy} generated={chartExplain.generated} onGenerate={chartExplain.generate} />
      </div>

      <section className="rounded-lg border bg-card p-4">
        <div className="mb-1 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold">Impressões do negócio</h2>
            <p className="text-xs text-muted-foreground">A plataforma e os dispositivos que as pessoas usaram para encontrar seu perfil</p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {impSlices.map((s) => <MetricChip key={s.key} label={s.label} value={s.value} color={s.color} />)}
            <MetricChip label="Impressões totais" value={imp.total} color={METRIC_COLORS.total} />
          </div>
        </div>
        <hr className="my-3" />
        <MultiDonutChart slices={impSlices} />
        <ExplainButton chartKey="impressoes_donut" explanations={chartExplain.explanations} />
      </section>

      <section className="rounded-lg border bg-card p-4">
        <div className="mb-1 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold">Evolução das impressões</h2>
            <p className="text-xs text-muted-foreground">Os serviços do Google que os clientes usam para encontrar sua empresa</p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <MetricChip label="Busca" value={imp.search} color={METRIC_COLORS.verde} />
            <MetricChip label="Mapas" value={imp.maps} color={METRIC_COLORS.amarelo} />
            <MetricChip label="Impressões totais" value={imp.total} color={METRIC_COLORS.total} />
          </div>
        </div>
        <hr className="my-3" />
        <SeriesChart title="Evolução das impressões" hideTitle points={impressionPoints} series={[
          { key: 'search', label: 'Busca', color: METRIC_COLORS.verde },
          { key: 'maps', label: 'Mapas', color: METRIC_COLORS.amarelo },
        ]} />
        <ExplainButton chartKey="evolucao_impressoes" explanations={chartExplain.explanations} />
      </section>

      <section className="rounded-lg border bg-card p-4">
        <div className="mb-1 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold">Interações com o perfil</h2>
            <p className="text-xs text-muted-foreground">As interações são chamadas, mensagens, solicitações de rota e visitas ao site feitas a partir do perfil</p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {interSlices.map((s) => <MetricChip key={s.key} label={s.label} value={s.value} color={s.color} />)}
            <MetricChip label="Total de interações" value={interSlices.reduce((a, s) => a + s.value, 0)} color={METRIC_COLORS.total} />
          </div>
        </div>
        <hr className="my-3" />
        <MultiDonutChart slices={interSlices} />
        <ExplainButton chartKey="interacoes_donut" explanations={chartExplain.explanations} />
      </section>

      <section className="rounded-lg border bg-card p-4">
        <div className="mb-1 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold">Evolução das interações</h2>
            <p className="text-xs text-muted-foreground">As interações ao longo do período analisado</p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {interSlices.map((s) => <MetricChip key={s.key} label={s.label} value={s.value} color={s.color} />)}
          </div>
        </div>
        <hr className="my-3" />
        <SeriesChart title="Evolução das interações" hideTitle points={interactionPoints} series={interSlices.map((s) => ({ key: s.key, label: s.label, color: s.color }))} />
        <ExplainButton chartKey="evolucao_interacoes" explanations={chartExplain.explanations} />
      </section>

      <section className="rounded-lg border bg-card p-4">
        <div className="mb-1 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold">Chamadas</h2>
            <p className="text-xs text-muted-foreground">Chamadas feitas do seu perfil da empresa</p>
          </div>
          <MetricChip label="Chamadas" value={interSlices.find((s) => s.key === 'calls')?.value ?? 0} color={METRIC_COLORS.verde} />
        </div>
        <hr className="my-3" />
        <SeriesChart title="Chamadas" hideTitle points={callsPoints} series={[{ key: 'value', label: 'Chamadas', color: METRIC_COLORS.verde }]} />
        <ExplainButton chartKey="chamadas" explanations={chartExplain.explanations} />
      </section>

      <section className="rounded-lg border bg-card p-4">
        <div className="mb-1 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold">Solicitações de rota</h2>
            <p className="text-xs text-muted-foreground">Solicitações de rota feitas no seu perfil da empresa</p>
          </div>
          <MetricChip label="Solicitações de rota" value={interSlices.find((s) => s.key === 'directions')?.value ?? 0} color={METRIC_COLORS.vermelho} />
        </div>
        <hr className="my-3" />
        <SeriesChart title="Solicitações de rota" hideTitle points={directionsPoints} series={[{ key: 'value', label: 'Solicitações de rota', color: METRIC_COLORS.vermelho }]} />
        <ExplainButton chartKey="rotas" explanations={chartExplain.explanations} />
      </section>

      <section className="rounded-lg border bg-card p-4">
        <div className="mb-1 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold">Visitas ao website</h2>
            <p className="text-xs text-muted-foreground">Cliques para acessar o site no seu perfil da empresa</p>
          </div>
          <MetricChip label="Visitas ao website" value={interSlices.find((s) => s.key === 'website')?.value ?? 0} color={METRIC_COLORS.amarelo} />
        </div>
        <hr className="my-3" />
        <SeriesChart title="Visitas ao website" hideTitle points={websitePoints} series={[{ key: 'value', label: 'Visitas ao website', color: METRIC_COLORS.amarelo }]} />
        <ExplainButton chartKey="website" explanations={chartExplain.explanations} />
      </section>

      <section aria-labelledby="wd-title" className="rounded-lg border bg-card p-4">
        <div className="mb-1 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="wd-title" className="text-sm font-semibold">Interações por dia da semana</h2>
            <p className="text-xs text-muted-foreground">Ações tomadas por usuários divididas por dias da semana</p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {interSlices.slice(0, 3).map((s) => <MetricChip key={s.key} label={s.label} value={s.value} color={s.color} />)}
          </div>
        </div>
        <hr className="my-3" />
        <StackedWeekdayChart rows={weekdayRows} series={[
          { key: 'calls', label: 'Chamadas', color: METRIC_COLORS.verde },
          { key: 'directions', label: 'Solicitações de rota', color: METRIC_COLORS.vermelho },
          { key: 'website', label: 'Visitas ao website', color: METRIC_COLORS.amarelo },
        ]} />
        <ExplainButton chartKey="dia_semana" explanations={chartExplain.explanations} />
      </section>

      <section className="rounded-lg border bg-card p-4">
        <div className="mb-1 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold">Impressões do negócio × interações</h2>
            <p className="text-xs text-muted-foreground">A quantidade de interações conforme as impressões do negócio</p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <MetricChip label="Impressões" value={imp.total} color={METRIC_COLORS.azul} />
            {interSlices.slice(0, 3).map((s) => <MetricChip key={s.key} label={s.label} value={s.value} color={s.color} />)}
          </div>
        </div>
        <hr className="my-3" />
        <DualAxisChart
          title="Impressões do negócio × interações"
          hideTitle
          points={impVsInterPoints}
          areaSeries={[
            { key: 'calls', label: 'Chamadas', color: METRIC_COLORS.verde },
            { key: 'directions', label: 'Solicitações de rota', color: METRIC_COLORS.vermelho },
            { key: 'website', label: 'Visitas ao website', color: METRIC_COLORS.amarelo },
          ]}
          lineSeries={{ key: 'impressions', label: 'Impressões', color: METRIC_COLORS.azul }}
        />
        <ExplainButton chartKey="impressoes_x_interacoes" explanations={chartExplain.explanations} />
      </section>
    </div>
  )
}
