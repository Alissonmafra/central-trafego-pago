import { useQuery } from '@tanstack/react-query'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { BudgetInput } from '@/components/BudgetInput'
import { getGoogleAccountFinancial, updateGoogleMonthlyBudget } from '@/lib/api'
import { formatMetricValue } from '@/lib/metrics'
import { balanceStatus, BALANCE_STATUS_LABEL, computeBudgetPacing } from '@/lib/financial'

export function GoogleFinancialTab({ accountId }: { accountId: number }) {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['google-account-financial', accountId],
    queryFn: () => getGoogleAccountFinancial(accountId).then((r) => r[0] ?? null),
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

  const pacing = computeBudgetPacing(data)
  const currency = data.currency ?? undefined
  const status = balanceStatus(data.days_of_balance)

  return (
    <div className="space-y-6">
      <div>
        <h3 className="mb-3 text-sm font-semibold text-muted-foreground">Cobrança</h3>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat label="Conta de pagamento" value={data.payments_account_name} />
          <Stat label="Perfil de pagamento" value={data.payments_profile_name} />
          {data.is_prepaid ? (
            <>
              <Stat
                label="Saldo disponível"
                value={data.balance_amount != null ? formatMetricValue(data.balance_amount, 'currency', currency) : '—'}
                className={status === 'urgente' ? 'text-red-600' : status === 'atencao' ? 'text-orange-600' : undefined}
              />
              <Stat
                label="Dias restantes de saldo"
                value={data.days_of_balance != null ? `${data.days_of_balance.toFixed(1)} dias` : BALANCE_STATUS_LABEL.indisponivel}
                className={status === 'urgente' ? 'text-red-600' : status === 'atencao' ? 'text-orange-600' : undefined}
              />
            </>
          ) : (
            <>
              <Stat label="Saldo disponível" value="Não se aplica (pós-pago)" />
              <Stat label="Dias restantes de saldo" value="Não se aplica (pós-pago)" />
            </>
          )}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          {data.is_prepaid
            ? `Saldo calculado a partir do orçamento aprovado da conta (account_budget) — checado em ${data.balance_checked_at ? new Date(data.balance_checked_at).toLocaleString('pt-BR') : 'data desconhecida'}. Método de pagamento (PIX, boleto, cartão) não é exposto pela API — confirmado na auditoria.`
            : 'Esta conta não tem um limite de orçamento definido (cobrança pós-paga, sem teto) — o conceito de "saldo" não se aplica a ela.'}
        </p>
      </div>

      <div>
        <h3 className="mb-3 text-sm font-semibold text-muted-foreground">Orçamento e ritmo de gasto</h3>
        <div className="mb-3 flex items-center gap-2 text-sm">
          <span className="text-muted-foreground">Orçamento mensal:</span>
          <BudgetInput
            accountId={accountId}
            value={data.monthly_budget}
            currency={currency}
            onSave={updateGoogleMonthlyBudget}
            invalidateKeys={[['google-accounts-financial'], ['google-account-financial', accountId]]}
          />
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

function Stat({ label, value, className }: { label: string; value: string | null | undefined; className?: string }) {
  return (
    <div>
      <div className={`text-sm font-semibold ${className ?? ''}`}>{value ?? '—'}</div>
      <div className="text-xs text-muted-foreground">{label}</div>
    </div>
  )
}
