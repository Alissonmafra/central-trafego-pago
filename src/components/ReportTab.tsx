import { Megaphone, Printer } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { TrendChart } from '@/components/TrendChart'
import { CreativeCard } from '@/components/CreativeCard'
import { formatMetricValue } from '@/lib/metrics'
import { dominantObjective, objectiveInfo, CHANNEL_INFO } from '@/lib/objective'
import type { AccountHealth, CampaignDailyRow, PeriodMetrics } from '@/types'
import type { AggregatedCreative } from '@/lib/aggregate'
import type { EntityMetricRow } from '@/components/EntityMetricsTable'

interface ReportTabProps {
  account: AccountHealth
  periodLabel: string
  metrics: PeriodMetrics | undefined
  campaignRows: CampaignDailyRow[]
  campaigns: EntityMetricRow[]
  creatives: AggregatedCreative[]
}

export function ReportTab({ account, periodLabel, metrics, campaignRows, campaigns, creatives }: ReportTabProps) {
  const currency = account.currency ?? undefined
  const objective = dominantObjective(campaignRows.map((r) => r.objective))
  const fallback = objectiveInfo(objective)
  const channelInfo = account.dominant_channel ? CHANNEL_INFO[account.dominant_channel] : null
  const objectiveLabel = channelInfo?.label ?? fallback.label
  const resultLabel = channelInfo?.resultLabel ?? fallback.resultLabel

  const byDate = new Map<string, { spend: number; results: number }>()
  for (const r of campaignRows) {
    const acc = byDate.get(r.date) ?? { spend: 0, results: 0 }
    acc.spend += Number(r.spend ?? 0)
    acc.results += Number(r.results ?? 0)
    byDate.set(r.date, acc)
  }
  const trendPoints = [...byDate.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, v]) => ({ date, value: v.spend }))

  const topCampaigns = campaigns.slice(0, 5)
  const topCreatives = creatives.slice(0, 3)

  return (
    <div className="print:text-black">
      <div className="mb-4 flex justify-end print:hidden">
        <Button variant="outline" size="sm" onClick={() => window.print()}>
          <Printer className="size-4" /> Imprimir / Salvar PDF
        </Button>
      </div>

      <div className="rounded-xl border bg-card p-6 print:border-0 print:p-0">
        {/* Cabeçalho */}
        <div className="mb-6 flex items-start justify-between border-b pb-4">
          <div className="flex items-center gap-2">
            <div className="flex size-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <Megaphone className="size-4" />
            </div>
            <div>
              <p className="font-semibold leading-none">Sua Agência</p>
              <p className="text-xs text-muted-foreground">Relatório de Performance</p>
            </div>
          </div>
          <div className="text-right">
            <p className="font-semibold">{account.account_name}</p>
            <p className="text-xs text-muted-foreground">
              {periodLabel} · Objetivo predominante: {objectiveLabel}
            </p>
          </div>
        </div>

        {/* Resumo executivo */}
        {account.latest_recommendation && (
          <div className="mb-6">
            <h3 className="mb-2 text-sm font-semibold text-muted-foreground">Resumo executivo</h3>
            <p className="text-sm leading-relaxed">{account.latest_recommendation}</p>
          </div>
        )}

        {/* Principais métricas */}
        <div className="mb-6">
          <h3 className="mb-3 text-sm font-semibold text-muted-foreground">Principais métricas</h3>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <ReportStat label="Investimento" value={formatMetricValue(metrics?.spend ?? null, 'currency', currency)} />
            <ReportStat label={resultLabel} value={formatMetricValue(metrics?.results ?? null, 'decimal')} />
            <ReportStat label={`Custo por ${resultLabel.toLowerCase()}`} value={formatMetricValue(metrics?.cost_per_result ?? null, 'currency', currency)} />
            <ReportStat label="CTR" value={metrics?.ctr != null ? metrics.ctr.toFixed(2) + '%' : '—'} />
          </div>
        </div>

        {/* Evolução */}
        <div className="mb-6">
          <h3 className="mb-3 text-sm font-semibold text-muted-foreground">Evolução do investimento no período</h3>
          <TrendChart points={trendPoints} />
        </div>

        {/* Campanhas em destaque */}
        <div className="mb-6">
          <h3 className="mb-3 text-sm font-semibold text-muted-foreground">Campanhas em destaque</h3>
          {topCampaigns.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhuma campanha com atividade no período.</p>
          ) : (
            <div className="space-y-2">
              {topCampaigns.map((c) => (
                <div key={c.key} className="flex items-center justify-between rounded-lg border p-3 text-sm">
                  <span className="truncate font-medium">{c.name}</span>
                  <span className="shrink-0 text-muted-foreground">
                    {formatMetricValue(c.spend, 'currency', currency)} · {c.official?.[0] ? `${formatMetricValue(c.official[0].value, 'integer')} ${c.official[0].label.toLowerCase()}` : `${formatMetricValue(c.results, 'decimal')} ${resultLabel.toLowerCase()}`}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Criativos em destaque */}
        {topCreatives.length > 0 && (
          <div className="mb-2">
            <h3 className="mb-3 text-sm font-semibold text-muted-foreground">Criativos em destaque</h3>
            <div className="grid grid-cols-3 gap-3">
              {topCreatives.map((c) => (
                <CreativeCard key={c.adId} creative={c} currency={currency} metaAccountId={account.meta_account_id} />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function ReportStat({ label, value }: { label: string; value: string }) {
  return (
    <Card className="gap-1 py-3">
      <CardContent className="px-4">
        <div className="text-lg font-semibold tracking-tight">{value}</div>
        <div className="text-xs text-muted-foreground">{label}</div>
      </CardContent>
    </Card>
  )
}
