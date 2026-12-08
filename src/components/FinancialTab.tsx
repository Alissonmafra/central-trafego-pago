import { useQuery } from '@tanstack/react-query'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { AdScheduleTable } from '@/components/AdScheduleTable'
import { BudgetInput } from '@/components/BudgetInput'
import { getAccountFinancial, getAdSchedules } from '@/lib/api'
import { formatMetricValue } from '@/lib/metrics'
import { balanceStatus, computeBudgetPacing, BALANCE_STATUS_LABEL } from '@/lib/financial'

export function FinancialTab({ accountId }: { accountId: number }) {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['account-financial', accountId],
    queryFn: () => getAccountFinancial(accountId).then((r) => r[0] ?? null),
  })

  if (isLoading) {
    return (
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-24 rounded-xl" />
        ))}
      </div>
    )
  }

  if (!data) {
    return (
      <p className="py-10 text-center text-sm text-muted-foreground">
        {isError ? 'Não foi possível carregar os dados financeiros. Recarregue a página para tentar de novo.' : 'Sem dados financeiros para esta conta.'}
      </p>
    )
  }

  const status = balanceStatus(data.days_of_balance)
  const pacing = computeBudgetPacing(data)
  const currency = data.currency ?? undefined

  return (
    <div className="space-y-6">
      <AccountSchedules accountId={accountId} />
      <div>
        <h3 className="mb-3 text-sm font-semibold text-muted-foreground">Saldo e cobrança</h3>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat label="Tipo de cobrança" value={data.is_prepaid ? 'Pré-paga' : data.funding_type != null ? 'Cartão / pós-paga' : 'Não configurado'} />
          <Stat
            label="Saldo disponível"
            value={data.is_prepaid ? formatMetricValue(data.balance_amount, 'currency', currency) : 'Não disponível'}
          />
          <Stat label="Dias restantes de saldo" value={data.days_of_balance !== null ? data.days_of_balance.toFixed(1) : '—'} />
          <Stat label="Status" value={BALANCE_STATUS_LABEL[status]} />
        </div>
        {data.funding_display_string && (
          <p className="mt-2 text-xs text-muted-foreground">Método: {data.funding_display_string}</p>
        )}
      </div>

      <div>
        <h3 className="mb-3 text-sm font-semibold text-muted-foreground">Orçamento e ritmo de gasto</h3>
        <div className="mb-3 flex items-center gap-2 text-sm">
          <span className="text-muted-foreground">Orçamento mensal:</span>
          <BudgetInput accountId={accountId} value={data.monthly_budget} currency={currency} />
        </div>
        {!data.monthly_budget ? (
          <p className="text-sm text-muted-foreground">
            Configure o orçamento mensal acima para acompanhar ritmo de gasto e projeção.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat label="Gasto no mês" value={formatMetricValue(data.spend_month, 'currency', currency)} />
            <Stat label="% do orçamento utilizado" value={pacing ? pacing.pctUsed?.toFixed(0) + '%' : '—'} />
            <Stat label="% do mês transcorrido" value={pacing?.pctMonthElapsed.toFixed(0) + '%'} />
            <Stat
              label="Projeção fim do mês"
              value={pacing?.projectedMonthEnd != null ? formatMetricValue(pacing.projectedMonthEnd, 'currency', currency) : '—'}
            />
          </div>
        )}
        {pacing && (
          <Card className="mt-3 gap-1 py-3">
            <CardContent className="px-4 text-sm">
              <span className="font-medium">{pacing.pacingLabel}</span>
              {pacing.difference !== null && pacing.difference > 0 && data.monthly_budget && (
                <span className="text-muted-foreground">
                  {' '}
                  — projeção {formatMetricValue(pacing.difference, 'currency', currency)} acima do orçamento se o ritmo atual continuar.
                </span>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}

// Aparece só quando a conta usa orçamento total (com data de término).
function AccountSchedules({ accountId }: { accountId: number }) {
  const { data } = useQuery({ queryKey: ['ad-schedules', accountId], queryFn: () => getAdSchedules(accountId) })
  const rows = (data ?? []).filter((s) => s.situacao !== 'pausado' && s.situacao !== 'campanha_pausada')
  if (rows.length === 0) return null
  return (
    <div>
      <h3 className="mb-3 text-sm font-semibold text-muted-foreground">Datas de término e orçamento total</h3>
      <AdScheduleTable rows={rows} showAccount={false} />
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string | undefined }) {
  return (
    <div>
      <div className="text-sm font-semibold">{value ?? '—'}</div>
      <div className="text-xs text-muted-foreground">{label}</div>
    </div>
  )
}
