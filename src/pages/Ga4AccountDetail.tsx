import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { PeriodPicker } from '@/components/PeriodPicker'
import { MetricCard } from '@/components/MetricCard'
import { getGa4AccountHealth, getGa4SessionAcquisitionDaily } from '@/lib/api'
import { METRICS } from '@/lib/metrics'
import { formatRelativeTime, previousPeriod, resolvePreset, type DateRange, type PeriodPreset } from '@/lib/period'
import { Ga4AcquisitionTab } from '@/components/ga4/Ga4AcquisitionTab'
import { Ga4SourceMediumTab } from '@/components/ga4/Ga4SourceMediumTab'
import { Ga4CampaignsTab } from '@/components/ga4/Ga4CampaignsTab'
import { Ga4UtmTab } from '@/components/ga4/Ga4UtmTab'
import { Ga4PaidOrganicTab } from '@/components/ga4/Ga4PaidOrganicTab'
import { Ga4LandingPagesTab } from '@/components/ga4/Ga4LandingPagesTab'
import { Ga4EventsTab } from '@/components/ga4/Ga4EventsTab'
import { Ga4KeyEventsTab } from '@/components/ga4/Ga4KeyEventsTab'
import { Ga4LeadsTab } from '@/components/ga4/Ga4LeadsTab'
import { Ga4EcommerceTab } from '@/components/ga4/Ga4EcommerceTab'
import { Ga4ProductsTab } from '@/components/ga4/Ga4ProductsTab'
import { Ga4LocationTab } from '@/components/ga4/Ga4LocationTab'
import { Ga4AudienceTab } from '@/components/ga4/Ga4AudienceTab'
import { Ga4TechnologyTab } from '@/components/ga4/Ga4TechnologyTab'
import { Ga4DiagnosticoTab } from '@/components/ga4/Ga4DiagnosticoTab'
import { RecommendationSection } from '@/components/RecommendationSection'
import type { Ga4SessionAcquisitionDailyRow } from '@/types'

function sumAcquisition(rows: Ga4SessionAcquisitionDailyRow[]) {
  return rows.reduce(
    (acc, r) => {
      acc.sessions += Number(r.sessions) || 0
      acc.activeUsers += Number(r.active_users) || 0
      acc.newUsers += Number(r.new_users) || 0
      acc.engagedSessions += Number(r.engaged_sessions) || 0
      acc.userEngagementDuration += Number(r.user_engagement_duration) || 0
      acc.eventCount += Number(r.event_count) || 0
      acc.keyEvents += Number(r.key_events) || 0
      acc.revenue += Number(r.total_revenue) || 0
      acc.pageViews += Number(r.screen_page_views) || 0
      return acc
    },
    { sessions: 0, activeUsers: 0, newUsers: 0, engagedSessions: 0, userEngagementDuration: 0, eventCount: 0, keyEvents: 0, revenue: 0, pageViews: 0 },
  )
}

export default function Ga4AccountDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const propertyId = Number(id)

  const [preset, setPreset] = useState<PeriodPreset>('last7')
  const [customRange, setCustomRange] = useState<DateRange>()
  const [compare, setCompare] = useState(false)
  const period = resolvePreset(preset, customRange)
  const prevPeriod = previousPeriod(period)

  const accountQuery = useQuery({
    queryKey: ['ga4-account-health', propertyId],
    queryFn: () => getGa4AccountHealth(propertyId),
    enabled: Number.isFinite(propertyId),
  })
  const account = accountQuery.data?.[0]

  // mesma cache-key usada pela aba Aquisição — abrir essa aba depois não custa outra chamada
  const dailyQuery = useQuery({
    queryKey: ['ga4-session-acquisition', propertyId, period.start, period.end],
    queryFn: () => getGa4SessionAcquisitionDaily(propertyId, period.start, period.end),
    enabled: Number.isFinite(propertyId),
  })
  const prevDailyQuery = useQuery({
    queryKey: ['ga4-session-acquisition', propertyId, prevPeriod.start, prevPeriod.end],
    queryFn: () => getGa4SessionAcquisitionDaily(propertyId, prevPeriod.start, prevPeriod.end),
    enabled: Number.isFinite(propertyId) && compare,
  })

  const totals = useMemo(() => sumAcquisition(dailyQuery.data ?? []), [dailyQuery.data])
  const prevTotals = useMemo(() => sumAcquisition(prevDailyQuery.data ?? []), [prevDailyQuery.data])
  const engagementRate = totals.sessions > 0 ? (totals.engagedSessions / totals.sessions) * 100 : null
  const prevEngagementRate = prevTotals.sessions > 0 ? (prevTotals.engagedSessions / prevTotals.sessions) * 100 : null
  // tempo médio de engajamento por sessão: soma o total e divide pela soma de sessões — nunca
  // fazer média de médias diárias (viés real, seção "89" do briefing sobre matemática fora da IA)
  const avgEngagementTime = totals.sessions > 0 ? totals.userEngagementDuration / totals.sessions : null
  const prevAvgEngagementTime = prevTotals.sessions > 0 ? prevTotals.userEngagementDuration / prevTotals.sessions : null
  const eventsPerSession = totals.sessions > 0 ? totals.eventCount / totals.sessions : null
  const prevEventsPerSession = prevTotals.sessions > 0 ? prevTotals.eventCount / prevTotals.sessions : null
  const hasRevenue = totals.revenue > 0 || prevTotals.revenue > 0

  const currency = account?.currency_code ?? undefined

  return (
    <AppShell title={account?.property_name ?? 'Propriedade GA4'} subtitle={account ? `Conta GA4: ${account.ga_account_name ?? '—'}` : undefined}>
      <Button variant="ghost" size="sm" className="mb-4 -ml-2" onClick={() => navigate('/ga4')}>
        <ArrowLeft className="mr-1 size-4" /> Voltar
      </Button>

      {accountQuery.isLoading ? (
        <Skeleton className="mb-6 h-16 w-full rounded-lg" />
      ) : account ? (
        <div className="mb-6 flex flex-wrap items-center gap-3 rounded-lg border bg-card p-4 text-sm">
          <span className="font-medium">{account.is_active ? '🟢 Ativa' : '⚪ Inativa'}</span>
          <span className="text-muted-foreground">Moeda: {account.currency_code ?? '—'}</span>
          <span className="text-muted-foreground">Fuso: {account.time_zone ?? '—'}</span>
          <span className="text-muted-foreground">
            Última sincronização: {account.last_synced_at ? formatRelativeTime(account.last_synced_at) : 'nunca'}
          </span>
        </div>
      ) : (
        <p className="mb-6 text-sm text-muted-foreground">Propriedade não encontrada.</p>
      )}

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <PeriodPicker
          value={preset}
          onChange={setPreset}
          showCompare
          compare={compare}
          onCompareChange={setCompare}
          customRange={customRange}
          onCustomRangeChange={setCustomRange}
        />
      </div>

      {account?.latest_recommendation && (
        <div className="mb-6 rounded-lg border border-indigo-200 bg-indigo-50 p-4 text-sm text-indigo-950">
          <div className="mb-2 text-xs font-semibold text-indigo-700">
            🤖 Última análise da IA {account.latest_recommendation_date ? `(${account.latest_recommendation_date})` : ''}
          </div>
          <div>
            <p className="mb-0.5 text-[11px] font-semibold uppercase tracking-wide text-indigo-500">Resumo executivo</p>
            <p>{account.latest_recommendation}</p>
          </div>
          {account.latest_recommendation_items && (
            <div className="mt-3 space-y-3">
              <RecommendationSection title="Melhores resultados" items={account.latest_recommendation_items.melhores_resultados} />
              <RecommendationSection title="Pontos de atenção" items={account.latest_recommendation_items.pontos_atencao} />
              <RecommendationSection title="Oportunidades" items={account.latest_recommendation_items.oportunidades} />
              <RecommendationSection title="Prioridades" items={account.latest_recommendation_items.prioridades} ordered />
            </div>
          )}
        </div>
      )}

      <Tabs defaultValue="geral">
        <TabsList className="mb-4 flex-wrap">
          <TabsTrigger value="geral">Visão Geral</TabsTrigger>
          <TabsTrigger value="aquisicao">Aquisição</TabsTrigger>
          <TabsTrigger value="origem">Origem / Mídia</TabsTrigger>
          <TabsTrigger value="campanhas">Campanhas</TabsTrigger>
          <TabsTrigger value="utms">UTMs</TabsTrigger>
          <TabsTrigger value="pago-organico">Pago x Orgânico</TabsTrigger>
          <TabsTrigger value="landing-pages">Landing Pages</TabsTrigger>
          <TabsTrigger value="eventos">Eventos</TabsTrigger>
          <TabsTrigger value="eventos-principais">Eventos principais</TabsTrigger>
          <TabsTrigger value="leads">Leads</TabsTrigger>
          <TabsTrigger value="ecommerce">Ecommerce</TabsTrigger>
          <TabsTrigger value="produtos">Produtos</TabsTrigger>
          <TabsTrigger value="localizacao">Localização</TabsTrigger>
          <TabsTrigger value="publico">Público</TabsTrigger>
          <TabsTrigger value="tecnologia">Tecnologia</TabsTrigger>
          <TabsTrigger value="diagnostico">Diagnóstico</TabsTrigger>
        </TabsList>

        <TabsContent value="geral">
          {dailyQuery.isLoading ? (
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-24 rounded-xl" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <MetricCard definition={METRICS.ga4_sessions} value={totals.sessions} previousValue={prevTotals.sessions} showComparison={compare} />
              <MetricCard definition={METRICS.ga4_users} value={totals.activeUsers} previousValue={prevTotals.activeUsers} showComparison={compare} />
              <MetricCard definition={METRICS.ga4_new_users} value={totals.newUsers} previousValue={prevTotals.newUsers} showComparison={compare} />
              <MetricCard
                definition={METRICS.ga4_engagement_rate}
                value={engagementRate}
                previousValue={prevEngagementRate}
                showComparison={compare}
              />
              <MetricCard
                definition={METRICS.ga4_avg_session_duration}
                value={avgEngagementTime}
                previousValue={prevAvgEngagementTime}
                showComparison={compare}
              />
              <MetricCard
                definition={METRICS.ga4_events_per_session}
                value={eventsPerSession}
                previousValue={prevEventsPerSession}
                showComparison={compare}
              />
              <MetricCard definition={METRICS.ga4_key_events} value={totals.keyEvents} previousValue={prevTotals.keyEvents} showComparison={compare} />
              {hasRevenue && (
                <MetricCard
                  definition={METRICS.ga4_revenue}
                  value={totals.revenue}
                  previousValue={prevTotals.revenue}
                  currency={currency}
                  showComparison={compare}
                />
              )}
            </div>
          )}
        </TabsContent>

        <TabsContent value="aquisicao">
          <Ga4AcquisitionTab propertyId={propertyId} start={period.start} end={period.end} currency={currency} />
        </TabsContent>

        <TabsContent value="origem">
          <Ga4SourceMediumTab propertyId={propertyId} start={period.start} end={period.end} currency={currency} />
        </TabsContent>

        <TabsContent value="campanhas">
          <Ga4CampaignsTab propertyId={propertyId} start={period.start} end={period.end} currency={currency} />
        </TabsContent>

        <TabsContent value="utms">
          <Ga4UtmTab propertyId={propertyId} start={period.start} end={period.end} currency={currency} />
        </TabsContent>

        <TabsContent value="pago-organico">
          <Ga4PaidOrganicTab propertyId={propertyId} start={period.start} end={period.end} currency={currency} />
        </TabsContent>

        <TabsContent value="landing-pages">
          <Ga4LandingPagesTab propertyId={propertyId} start={period.start} end={period.end} currency={currency} />
        </TabsContent>

        <TabsContent value="eventos">
          <Ga4EventsTab propertyId={propertyId} start={period.start} end={period.end} />
        </TabsContent>

        <TabsContent value="eventos-principais">
          <Ga4KeyEventsTab propertyId={propertyId} start={period.start} end={period.end} />
        </TabsContent>

        <TabsContent value="leads">
          <Ga4LeadsTab propertyId={propertyId} start={period.start} end={period.end} />
        </TabsContent>

        <TabsContent value="ecommerce">
          <Ga4EcommerceTab propertyId={propertyId} start={period.start} end={period.end} currency={currency} />
        </TabsContent>

        <TabsContent value="produtos">
          <Ga4ProductsTab propertyId={propertyId} start={period.start} end={period.end} currency={currency} />
        </TabsContent>

        <TabsContent value="localizacao">
          <Ga4LocationTab propertyId={propertyId} start={period.start} end={period.end} currency={currency} />
        </TabsContent>

        <TabsContent value="publico">
          <Ga4AudienceTab propertyId={propertyId} start={period.start} end={period.end} currency={currency} />
        </TabsContent>

        <TabsContent value="tecnologia">
          <Ga4TechnologyTab propertyId={propertyId} start={period.start} end={period.end} currency={currency} />
        </TabsContent>

        <TabsContent value="diagnostico">
          <Ga4DiagnosticoTab propertyId={propertyId} start={period.start} end={period.end} currency={currency} />
        </TabsContent>
      </Tabs>
    </AppShell>
  )
}
