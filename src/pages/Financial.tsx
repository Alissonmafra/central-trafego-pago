import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { AppShell } from '@/components/layout/AppShell'
import { getAccountsFinancial, getGoogleAccountsFinancial, updateGoogleMonthlyBudget } from '@/lib/api'
import { formatMetricValue } from '@/lib/metrics'
import { balanceStatus, computeBudgetPacing, BALANCE_STATUS_LABEL, type BalanceStatus } from '@/lib/financial'
import { BudgetInput } from '@/components/BudgetInput'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { AccountFinancial, GoogleAdsAccountFinancial } from '@/types'

const STATUS_STYLE: Record<BalanceStatus, string> = {
  saudavel: 'text-emerald-600',
  observar: 'text-amber-600',
  atencao: 'text-orange-600',
  urgente: 'text-red-600 font-semibold',
  indisponivel: 'text-muted-foreground',
}

export default function Financial() {
  const [platform, setPlatform] = useState<'meta' | 'google'>('meta')

  return (
    <AppShell title="Financeiro" subtitle="Saldo, orçamento e ritmo de gasto de todas as contas">
      <div className="mb-4 flex gap-1.5">
        <Button size="sm" variant={platform === 'meta' ? 'default' : 'outline'} onClick={() => setPlatform('meta')}>
          Meta Ads
        </Button>
        <Button size="sm" variant={platform === 'google' ? 'default' : 'outline'} onClick={() => setPlatform('google')}>
          Google Ads
        </Button>
      </div>

      {platform === 'meta' ? <MetaFinancial /> : <GoogleFinancial />}
    </AppShell>
  )
}

function MetaFinancial() {
  const navigate = useNavigate()
  const { data, isLoading } = useQuery({ queryKey: ['accounts-financial'], queryFn: getAccountsFinancial })
  const [onlyPrepaid, setOnlyPrepaid] = useState(false)
  const [onlyDelivering, setOnlyDelivering] = useState(false)

  const deliveringCount = (data ?? []).filter((r) => r.is_delivering).length

  const rows = useMemo(() => {
    let list = data ?? []
    if (onlyPrepaid) list = list.filter((r) => r.is_prepaid)
    if (onlyDelivering) list = list.filter((r) => r.is_delivering)
    return [...list].sort((a, b) => {
      const oa = a.days_of_balance ?? Infinity
      const ob = b.days_of_balance ?? Infinity
      return oa - ob
    })
  }, [data, onlyPrepaid, onlyDelivering])

  const critical = (data ?? []).filter((r) => balanceStatus(r.days_of_balance) === 'urgente').length
  const attention = (data ?? []).filter((r) => balanceStatus(r.days_of_balance) === 'atencao').length
  const prepaidCount = (data ?? []).filter((r) => r.is_prepaid).length

  return (
    <>
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-5">
        <Card className="gap-1 py-4">
          <CardContent className="px-4">
            <div className="text-xs font-medium text-muted-foreground">Contas pré-pagas</div>
            <div className="mt-1 text-2xl font-semibold">{isLoading ? <Skeleton className="h-8 w-10" /> : prepaidCount}</div>
          </CardContent>
        </Card>
        <Card className="gap-1 py-4">
          <CardContent className="px-4">
            <div className="text-xs font-medium text-red-600">Saldo crítico (&lt;2 dias)</div>
            <div className="mt-1 text-2xl font-semibold text-red-600">{isLoading ? <Skeleton className="h-8 w-10" /> : critical}</div>
          </CardContent>
        </Card>
        <Card className="gap-1 py-4">
          <CardContent className="px-4">
            <div className="text-xs font-medium text-orange-600">Atenção (2-4 dias)</div>
            <div className="mt-1 text-2xl font-semibold text-orange-600">{isLoading ? <Skeleton className="h-8 w-10" /> : attention}</div>
          </CardContent>
        </Card>
        <button
          type="button"
          onClick={() => setOnlyPrepaid((v) => !v)}
          className={cn(
            'rounded-xl border p-4 text-left text-xs font-medium transition',
            onlyPrepaid ? 'border-primary bg-primary/5' : 'border-border bg-card hover:bg-muted/50',
          )}
        >
          {onlyPrepaid ? '✓ Mostrando só pré-pagas' : 'Mostrar só contas pré-pagas'}
        </button>
        <button
          type="button"
          onClick={() => setOnlyDelivering((v) => !v)}
          className={cn(
            'rounded-xl border p-4 text-left text-xs font-medium transition',
            onlyDelivering ? 'border-primary bg-primary/5' : 'border-border bg-card hover:bg-muted/50',
          )}
        >
          {onlyDelivering ? `✓ Só contas com anúncios ativos (${deliveringCount})` : 'Mostrar só contas com anúncios ativos'}
        </button>
      </div>

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Conta</TableHead>
              <TableHead>Tipo de cobrança</TableHead>
              <TableHead className="text-right">Saldo</TableHead>
              <TableHead className="text-right">Dias restantes</TableHead>
              <TableHead className="text-right">Gasto (7d)</TableHead>
              <TableHead className="text-right">Gasto no mês</TableHead>
              <TableHead className="text-right">Orçamento mensal</TableHead>
              <TableHead className="text-right">% utilizado</TableHead>
              <TableHead className="text-right">Projeção fim do mês</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading &&
              Array.from({ length: 8 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell colSpan={10}>
                    <Skeleton className="h-6 w-full" />
                  </TableCell>
                </TableRow>
              ))}
            {!isLoading && rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={10} className="py-10 text-center text-sm text-muted-foreground">
                  Nenhuma conta encontrada.
                </TableCell>
              </TableRow>
            )}
            {rows.map((r: AccountFinancial) => {
              const status = balanceStatus(r.days_of_balance)
              const pacing = computeBudgetPacing(r)
              const tipo = r.is_prepaid ? 'Pré-paga' : r.funding_type != null ? 'Cartão / pós-paga' : 'Não configurado'
              return (
                <TableRow key={r.ad_account_id} className="cursor-pointer" onClick={() => navigate(`/clientes/${r.ad_account_id}`)}>
                  <TableCell className="font-medium">{r.account_name}</TableCell>
                  <TableCell className="text-muted-foreground">{tipo}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {r.is_prepaid ? formatMetricValue(r.balance_amount, 'currency', r.currency ?? undefined) : 'Não disponível'}
                  </TableCell>
                  <TableCell className={cn('text-right tabular-nums', STATUS_STYLE[status])}>
                    {r.days_of_balance !== null ? r.days_of_balance.toFixed(1) : '—'}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatMetricValue(r.spend_7d, 'currency', r.currency ?? undefined)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatMetricValue(r.spend_month, 'currency', r.currency ?? undefined)}
                  </TableCell>
                  <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                    <BudgetInput accountId={r.ad_account_id} value={r.monthly_budget} currency={r.currency ?? undefined} />
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{pacing ? pacing.pctUsed?.toFixed(0) + '%' : '—'}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {pacing?.projectedMonthEnd != null ? formatMetricValue(pacing.projectedMonthEnd, 'currency', r.currency ?? undefined) : '—'}
                  </TableCell>
                  <TableCell className={cn('text-xs', STATUS_STYLE[status])}>{BALANCE_STATUS_LABEL[status]}</TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </div>
    </>
  )
}

function GoogleFinancial() {
  const navigate = useNavigate()
  const { data, isLoading } = useQuery({ queryKey: ['google-accounts-financial'], queryFn: getGoogleAccountsFinancial })
  const [onlyPrepaid, setOnlyPrepaid] = useState(false)
  const [onlyDelivering, setOnlyDelivering] = useState(false)

  const deliveringCount = (data ?? []).filter((r) => r.is_delivering).length
  const configuredCount = (data ?? []).filter((r) => r.monthly_budget != null).length
  const prepaidCount = (data ?? []).filter((r) => r.is_prepaid).length
  const critical = (data ?? []).filter((r) => r.is_prepaid && balanceStatus(r.days_of_balance) === 'urgente').length
  const attention = (data ?? []).filter((r) => r.is_prepaid && balanceStatus(r.days_of_balance) === 'atencao').length

  const rows = useMemo(() => {
    let list = data ?? []
    if (onlyPrepaid) list = list.filter((r) => r.is_prepaid)
    if (onlyDelivering) list = list.filter((r) => r.is_delivering)
    return [...list].sort((a, b) => {
      if (a.is_prepaid && b.is_prepaid) return (a.days_of_balance ?? Infinity) - (b.days_of_balance ?? Infinity)
      if (a.is_prepaid !== b.is_prepaid) return a.is_prepaid ? -1 : 1
      return a.account_name.localeCompare(b.account_name)
    })
  }, [data, onlyPrepaid, onlyDelivering])

  return (
    <>
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-5">
        <Card className="gap-1 py-4">
          <CardContent className="px-4">
            <div className="text-xs font-medium text-muted-foreground">Contas pré-pagas</div>
            <div className="mt-1 text-2xl font-semibold">{isLoading ? <Skeleton className="h-8 w-10" /> : prepaidCount}</div>
          </CardContent>
        </Card>
        <Card className="gap-1 py-4">
          <CardContent className="px-4">
            <div className="text-xs font-medium text-red-600">Saldo crítico (&lt;2 dias)</div>
            <div className="mt-1 text-2xl font-semibold text-red-600">{isLoading ? <Skeleton className="h-8 w-10" /> : critical}</div>
          </CardContent>
        </Card>
        <Card className="gap-1 py-4">
          <CardContent className="px-4">
            <div className="text-xs font-medium text-orange-600">Atenção (2-4 dias)</div>
            <div className="mt-1 text-2xl font-semibold text-orange-600">{isLoading ? <Skeleton className="h-8 w-10" /> : attention}</div>
          </CardContent>
        </Card>
        <button
          type="button"
          onClick={() => setOnlyPrepaid((v) => !v)}
          className={cn(
            'rounded-xl border p-4 text-left text-xs font-medium transition',
            onlyPrepaid ? 'border-primary bg-primary/5' : 'border-border bg-card hover:bg-muted/50',
          )}
        >
          {onlyPrepaid ? '✓ Mostrando só pré-pagas' : 'Mostrar só contas pré-pagas'}
        </button>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <p className="text-xs text-muted-foreground max-w-md">
          Saldo real de contas pré-pagas, via account_budget da Google Ads API. Contas pós-pagas (sem limite de orçamento) não têm esse
          conceito — o acompanhamento delas é só por orçamento mensal interno vs. ritmo de gasto real.
        </p>
        <button
          type="button"
          onClick={() => setOnlyDelivering((v) => !v)}
          className={cn(
            'ml-auto shrink-0 rounded-xl border px-4 py-2 text-left text-xs font-medium transition',
            onlyDelivering ? 'border-primary bg-primary/5' : 'border-border bg-card hover:bg-muted/50',
          )}
        >
          {onlyDelivering ? `✓ Só contas com anúncios ativos (${deliveringCount})` : 'Mostrar só contas com anúncios ativos'}
        </button>
      </div>

      <p className="mb-3 text-xs text-muted-foreground">{configuredCount} de {(data ?? []).length} conta(s) com orçamento mensal configurado.</p>

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Conta</TableHead>
              <TableHead>Tipo</TableHead>
              <TableHead className="text-right">Saldo</TableHead>
              <TableHead className="text-right">Dias de fôlego</TableHead>
              <TableHead className="text-right">Gasto (7d)</TableHead>
              <TableHead className="text-right">Gasto no mês</TableHead>
              <TableHead className="text-right">Orçamento mensal</TableHead>
              <TableHead className="text-right">% utilizado</TableHead>
              <TableHead className="text-right">Projeção fim do mês</TableHead>
              <TableHead>Ritmo</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading &&
              Array.from({ length: 8 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell colSpan={10}>
                    <Skeleton className="h-6 w-full" />
                  </TableCell>
                </TableRow>
              ))}
            {!isLoading && rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={10} className="py-10 text-center text-sm text-muted-foreground">
                  Nenhuma conta encontrada.
                </TableCell>
              </TableRow>
            )}
            {rows.map((r: GoogleAdsAccountFinancial) => {
              const pacing = computeBudgetPacing(r)
              const status = balanceStatus(r.days_of_balance)
              const tipo = r.is_prepaid ? 'Pré-paga' : 'Pós-paga (sem limite)'
              return (
                <TableRow
                  key={r.google_ads_account_id}
                  className="cursor-pointer"
                  onClick={() => navigate(`/google-ads/${r.google_ads_account_id}`)}
                >
                  <TableCell className="font-medium">{r.account_name}</TableCell>
                  <TableCell className="text-muted-foreground">{tipo}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {r.is_prepaid ? formatMetricValue(r.balance_amount, 'currency', r.currency ?? undefined) : 'Não se aplica'}
                  </TableCell>
                  <TableCell className={cn('text-right tabular-nums', r.is_prepaid ? STATUS_STYLE[status] : '')}>
                    {r.is_prepaid && r.days_of_balance != null ? r.days_of_balance.toFixed(1) : '—'}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatMetricValue(r.spend_7d, 'currency', r.currency ?? undefined)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatMetricValue(r.spend_month, 'currency', r.currency ?? undefined)}
                  </TableCell>
                  <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                    <BudgetInput
                      accountId={r.google_ads_account_id}
                      value={r.monthly_budget}
                      currency={r.currency ?? undefined}
                      onSave={updateGoogleMonthlyBudget}
                      invalidateKeys={[['google-accounts-financial'], ['google-account-financial', r.google_ads_account_id]]}
                    />
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{pacing ? pacing.pctUsed?.toFixed(0) + '%' : '—'}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {pacing?.projectedMonthEnd != null ? formatMetricValue(pacing.projectedMonthEnd, 'currency', r.currency ?? undefined) : '—'}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">{pacing?.pacingLabel ?? 'Sem orçamento configurado'}</TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </div>
    </>
  )
}
