import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { TrendingUp } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { getScaleUpOpportunities } from '@/lib/api'
import { formatMetricValue } from '@/lib/metrics'
import { resolvePreset, type DateRange, type PeriodPreset } from '@/lib/period'
import { PeriodPicker } from '@/components/PeriodPicker'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'

export default function Opportunities() {
  const navigate = useNavigate()
  const [preset, setPreset] = useState<PeriodPreset>('last30')
  const [customRange, setCustomRange] = useState<DateRange>()
  const period = resolvePreset(preset, customRange)

  const { data, isLoading } = useQuery({
    queryKey: ['scale-up-opportunities', period.start, period.end],
    queryFn: () => getScaleUpOpportunities(period.start, period.end),
  })

  return (
    <AppShell
      title="Oportunidades"
      subtitle="Campanhas com custo por resultado bem melhor que a média da própria conta e ainda com espaço para receber mais orçamento"
    >
      <div className="mb-4 flex justify-end">
        <PeriodPicker value={preset} onChange={setPreset} showCompare={false} customRange={customRange} onCustomRangeChange={setCustomRange} />
      </div>

      <div className="mb-4 rounded-lg border bg-muted/30 p-3 text-xs text-muted-foreground">
        Critério: campanhas com pelo menos 2 outras campanhas ativas na mesma conta no período, custo por resultado
        30% melhor (ou mais) que a média da conta, e gasto igual ou abaixo da média — ou seja, ainda não é a maior
        aposta da conta, mas já entrega mais barato que o normal por lá.
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24 w-full rounded-xl" />
          ))}
        </div>
      ) : (data ?? []).length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-20 text-center">
          <p className="text-sm font-medium">Nenhuma oportunidade clara nesse período.</p>
          <p className="mt-1 text-xs text-muted-foreground">Isso é normal — o critério é intencionalmente rigoroso, pra só aparecer sinal forte.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {(data ?? []).map((o) => (
            <Card key={o.campaign_id} className="cursor-pointer hover:bg-muted/30" onClick={() => navigate(`/clientes/${o.ad_account_id}`)}>
              <CardContent className="p-4">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-muted-foreground">{o.account_name}</span>
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700">
                    <TrendingUp className="size-3" /> {o.improvement_pct.toFixed(0)}% melhor que a média
                  </span>
                </div>
                <p className="mb-3 truncate text-sm font-medium">{o.campaign_name}</p>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <p className="text-muted-foreground">Custo/resultado</p>
                    <p className="font-semibold">{formatMetricValue(o.cost_per_result, 'currency', o.currency ?? undefined)}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Média da conta</p>
                    <p className="font-semibold">{formatMetricValue(o.account_avg_cost_per_result, 'currency', o.currency ?? undefined)}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Investimento no período</p>
                    <p className="font-semibold">{formatMetricValue(o.spend, 'currency', o.currency ?? undefined)}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Média de gasto/campanha</p>
                    <p className="font-semibold">{formatMetricValue(o.account_avg_spend, 'currency', o.currency ?? undefined)}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </AppShell>
  )
}
