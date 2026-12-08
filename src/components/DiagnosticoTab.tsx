import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { CircleCheck, Sparkles, TriangleAlert } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { getAccountAnomalies, getAccountFinancial, getAdsetScheduleStatus, getCampaignAnalysisPeriod } from '@/lib/api'
import { ALERT_GROUPS, CATEGORY_LABEL, SEVERITY_LABEL, SEVERITY_STYLE, severityRank } from '@/lib/alerts'
import { previousPeriod, resolvePreset } from '@/lib/period'
import { balanceStatus, BALANCE_STATUS_LABEL } from '@/lib/financial'
import { analyzeCampaign, buildAccountRecommendation, PRIORITY_LABEL, type Priority } from '@/lib/analysis/recommendationEngine'
import { findScheduleAlerts } from '@/lib/analysis/scheduleAnalysis'
import { interpretCostTrend, compareWindows } from '@/lib/analysis/trendAnalysis'

const PRIORITY_STYLE: Record<Priority, string> = {
  urgent: 'bg-red-50 text-red-700 border-red-200',
  high: 'bg-amber-50 text-amber-700 border-amber-200',
  medium: 'bg-blue-50 text-blue-700 border-blue-200',
  opportunity: 'bg-emerald-50 text-emerald-700 border-emerald-200',
}

export function DiagnosticoTab({ accountId }: { accountId: number }) {
  const range7 = resolvePreset('last7')
  const prior7 = previousPeriod(range7)
  const range14 = resolvePreset('last14')
  const prior14 = previousPeriod(range14)

  const { data, isLoading } = useQuery({
    queryKey: ['account-anomalies', accountId],
    queryFn: () => getAccountAnomalies(accountId),
  })

  const campaigns14 = useQuery({
    queryKey: ['campaign-analysis', accountId, range14.start, range14.end],
    queryFn: () => getCampaignAnalysisPeriod(accountId, range14.start, range14.end),
  })
  const campaigns7 = useQuery({
    queryKey: ['campaign-analysis', accountId, range7.start, range7.end],
    queryFn: () => getCampaignAnalysisPeriod(accountId, range7.start, range7.end),
  })
  const campaignsPrior7 = useQuery({
    queryKey: ['campaign-analysis', accountId, prior7.start, prior7.end],
    queryFn: () => getCampaignAnalysisPeriod(accountId, prior7.start, prior7.end),
  })
  const campaignsPrior14 = useQuery({
    queryKey: ['campaign-analysis', accountId, prior14.start, prior14.end],
    queryFn: () => getCampaignAnalysisPeriod(accountId, prior14.start, prior14.end),
  })
  const schedule = useQuery({
    queryKey: ['adset-schedule-status', accountId],
    queryFn: () => getAdsetScheduleStatus(accountId),
  })
  const financial = useQuery({
    queryKey: ['account-financial', accountId],
    queryFn: () => getAccountFinancial(accountId).then((r) => r[0] ?? null),
  })

  const analysisLoading = campaigns14.isLoading || campaigns7.isLoading || campaignsPrior7.isLoading || campaignsPrior14.isLoading || schedule.isLoading

  const recommendation = useMemo(() => {
    if (!campaigns14.data) return null
    const insights = campaigns14.data.map(analyzeCampaign)

    const sum = (rows: typeof campaigns14.data | undefined) => {
      const spend = (rows ?? []).reduce((s, r) => s + r.spend, 0)
      const results = (rows ?? []).reduce((s, r) => s + r.results, 0)
      return { spend, results, costPerResult: results > 0 ? spend / results : null }
    }
    const trend7 = compareWindows(sum(campaigns7.data), sum(campaignsPrior7.data))
    const trend14 = compareWindows(sum(campaigns14.data), sum(campaignsPrior14.data))
    const costTrendNote = interpretCostTrend(trend7, trend14)

    const topPerformerIds = new Set(
      [...insights]
        .filter((i) => i.confidence !== 'low')
        .sort((a, b) => (a.costPerResult ?? Infinity) - (b.costPerResult ?? Infinity))
        .slice(0, 2)
        .map((i) => i.campaignId),
    )
    const scheduleAlerts = findScheduleAlerts(schedule.data ?? [], topPerformerIds)

    let balanceNote: string | null = null
    if (financial.data) {
      const status = balanceStatus(financial.data.days_of_balance)
      if (status === 'urgente' || status === 'atencao') {
        balanceNote = `Saldo atual estimado para aproximadamente ${financial.data.days_of_balance?.toFixed(1)} dia(s) de veiculação (${BALANCE_STATUS_LABEL[status]}). Recomenda-se nova recarga para evitar interrupção das campanhas.`
      }
    }

    return buildAccountRecommendation(insights, scheduleAlerts, costTrendNote, balanceNote)
  }, [campaigns14.data, campaigns7.data, campaignsPrior7.data, campaignsPrior14.data, schedule.data, financial.data])

  if (isLoading) {
    return (
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-20 rounded-xl" />
        ))}
      </div>
    )
  }

  const open = (data ?? []).filter((a) => !a.resolved)
  const priorities = [...open].sort((a, b) => severityRank(b.severity) - severityRank(a.severity)).slice(0, 5)

  return (
    <div className="space-y-6">
      <div>
        <div className="mb-3 flex items-center gap-2">
          <Sparkles className="size-4 text-indigo-600" />
          <h3 className="text-sm font-semibold text-muted-foreground">Análise estratégica (14 dias)</h3>
        </div>
        {analysisLoading ? (
          <Skeleton className="h-48 rounded-xl" />
        ) : !recommendation ? (
          <p className="text-sm text-muted-foreground">Sem campanhas com investimento nesse período.</p>
        ) : (
          <div className="space-y-4 rounded-xl border border-indigo-100 bg-indigo-50/30 p-4">
            <div>
              <p className="mb-1 text-xs font-semibold text-indigo-700">Resumo</p>
              <p className="text-sm">{recommendation.summary}</p>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <p className="mb-1.5 text-xs font-semibold text-emerald-700">Pontos positivos</p>
                <ul className="space-y-1 text-xs">
                  {recommendation.positives.map((p, i) => (
                    <li key={i}>• {p}</li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="mb-1.5 text-xs font-semibold text-amber-700">Pontos de atenção</p>
                <ul className="space-y-1 text-xs">
                  {recommendation.attentionPoints.map((p, i) => (
                    <li key={i}>• {p}</li>
                  ))}
                </ul>
              </div>
            </div>
            <div>
              <p className="mb-1.5 text-xs font-semibold text-indigo-700">Prioridades</p>
              <ol className="space-y-1.5">
                {recommendation.priorities.map((p, i) => (
                  <li key={i} className="flex items-start gap-2 text-xs">
                    <span className={`shrink-0 rounded-full border px-1.5 py-0.5 text-[10px] font-medium ${PRIORITY_STYLE[p.level]}`}>
                      {PRIORITY_LABEL[p.level]}
                    </span>
                    <span>{p.text}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        )}
      </div>

      <div>
        <h3 className="mb-3 text-sm font-semibold text-muted-foreground">Diagnóstico por área</h3>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          {ALERT_GROUPS.map((g) => {
            const issues = open.filter((a) => a.category === g.category)
            const healthy = issues.length === 0
            return (
              <Card key={g.category} className={healthy ? '' : 'border-amber-200'}>
                <CardContent className="p-4">
                  <div className="mb-1.5 flex items-center gap-2">
                    {healthy ? (
                      <CircleCheck className="size-4 text-emerald-600" />
                    ) : (
                      <TriangleAlert className="size-4 text-amber-600" />
                    )}
                    <span className="text-sm font-medium">{g.label}</span>
                  </div>
                  {healthy ? (
                    <p className="text-xs text-muted-foreground">Saudável — nenhum alerta em aberto.</p>
                  ) : (
                    <ul className="space-y-1 text-xs text-muted-foreground">
                      {issues.slice(0, 3).map((a) => (
                        <li key={a.id}>• {a.description}</li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>
            )
          })}
        </div>
      </div>

      <div>
        <h3 className="mb-3 text-sm font-semibold text-muted-foreground">Prioridades (alertas)</h3>
        {priorities.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhuma prioridade no momento — nenhum alerta em aberto para essa conta.</p>
        ) : (
          <ol className="space-y-2">
            {priorities.map((a, i) => (
              <li key={a.id} className="flex items-start gap-3 rounded-lg border p-3 text-sm">
                <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold">
                  {i + 1}
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${SEVERITY_STYLE[a.severity]}`}>
                      {SEVERITY_LABEL[a.severity]}
                    </span>
                    <span className="text-xs text-muted-foreground">{a.category ? CATEGORY_LABEL[a.category] : ''}</span>
                  </div>
                  <p className="mt-1">{a.description}</p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  )
}
