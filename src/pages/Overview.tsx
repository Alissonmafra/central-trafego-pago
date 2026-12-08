import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { AppShell } from '@/components/layout/AppShell'
import {
  getAccountsFinancial,
  getAccountsHealth,
  getAccountsPeriodMetrics,
  getAgencyPeriodMetrics,
  getAllAccountsLastActivity,
  getGoogleAdsAccountsHealth,
  getMetaTokenStatus,
} from '@/lib/api'
import { StatusBadge, StatusDot, StatusReasons } from '@/components/StatusBadge'
import { formatMetricValue } from '@/lib/metrics'
import { balanceStatus } from '@/lib/financial'
import { CHANNEL_INFO } from '@/lib/objective'
import { formatRelativeTime, PERIOD_LABELS, PERIOD_SHORT_LABELS, resolvePreset, type DateRange, type PeriodPreset } from '@/lib/period'
import { PeriodPicker } from '@/components/PeriodPicker'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { CircleAlert } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { AccountLastActivity, AccountStatus, GoogleAdsAccountHealth } from '@/types'

const STATUS_ORDER: AccountStatus[] = ['red', 'yellow', 'green', 'gray']

// Mesmos critérios de src/pages/GoogleAds.tsx — não há (ainda) um placar de saúde
// vermelho/amarelo/verde pro Google Ads, então a Visão Geral usa os mesmos dois sinais daquela
// página (sem dados recentes, saldo crítico) em vez de inventar um novo aqui.
function isGoogleBalanceCritical(account: GoogleAdsAccountHealth): boolean {
  if (!account.is_prepaid) return false
  if (account.balance_amount != null && account.balance_amount <= 0) return true
  return account.days_of_balance != null && account.days_of_balance < 2
}

export default function Overview() {
  const navigate = useNavigate()

  const accountsQuery = useQuery({ queryKey: ['accounts-health'], queryFn: getAccountsHealth })
  const lastActivityQuery = useQuery({ queryKey: ['all-accounts-last-activity'], queryFn: getAllAccountsLastActivity })
  const lastActivityByAccount = useMemo(() => {
    const map = new Map<number, AccountLastActivity>()
    for (const a of lastActivityQuery.data ?? []) map.set(a.ad_account_id, a)
    return map
  }, [lastActivityQuery.data])
  const tokenStatusQuery = useQuery({ queryKey: ['meta-token-status'], queryFn: getMetaTokenStatus })
  const tokenDaysLeft = tokenStatusQuery.data?.data_access_expires_at
    ? Math.floor((new Date(tokenStatusQuery.data.data_access_expires_at).getTime() - Date.now()) / 86_400_000)
    : null
  const [onlyDelivering, setOnlyDelivering] = useState(false)
  const [preset, setPreset] = useState<PeriodPreset>('last7')
  const [customRange, setCustomRange] = useState<DateRange>()

  const today = resolvePreset('today')
  const period = resolvePreset(preset, customRange)

  const todayFinanceQuery = useQuery({
    queryKey: ['agency-finance', today.start, today.end],
    queryFn: () => getAgencyPeriodMetrics(today.start, today.end),
  })

  const periodFinanceQuery = useQuery({
    queryKey: ['agency-finance', period.start, period.end],
    queryFn: () => getAgencyPeriodMetrics(period.start, period.end),
  })

  const accountsPeriodQuery = useQuery({
    queryKey: ['accounts-period-metrics', period.start, period.end],
    queryFn: () => getAccountsPeriodMetrics(period.start, period.end),
  })
  const periodByAccount = useMemo(() => {
    const map = new Map<number, { spend: number; results: number; cost_per_result: number | null }>()
    for (const row of accountsPeriodQuery.data ?? []) map.set(row.ad_account_id, row)
    return map
  }, [accountsPeriodQuery.data])

  const financialQuery = useQuery({ queryKey: ['accounts-financial'], queryFn: getAccountsFinancial })
  const criticalBalanceCount = (financialQuery.data ?? []).filter((f) => balanceStatus(f.days_of_balance) === 'urgente').length

  const googleAccountsQuery = useQuery({ queryKey: ['google-ads-accounts-health'], queryFn: getGoogleAdsAccountsHealth })
  const googleAccounts = (googleAccountsQuery.data ?? []).filter((a) => a.is_managed)
  const googleSpend7d = googleAccounts.reduce((sum, a) => sum + a.spend_7d, 0)
  const googleConversions7d = googleAccounts.reduce((sum, a) => sum + a.conversions_7d, 0)
  const googleCriticalBalanceCount = googleAccounts.filter(isGoogleBalanceCritical).length
  const googleSorted = [...googleAccounts].sort((a, b) => STATUS_ORDER.indexOf(a.health) - STATUS_ORDER.indexOf(b.health) || b.spend_7d - a.spend_7d)

  // Contas removidas da gestão (is_managed = false) não entram no panorama — continuam vinculadas
  // na BM, só saem daqui e da lista de Clientes por padrão; reative em /clientes pra trazer de volta.
  const accounts = (accountsQuery.data ?? []).filter((a) => a.is_managed)
  const counts: Record<AccountStatus, number> = { red: 0, yellow: 0, green: 0, gray: 0 }
  for (const a of accounts) counts[a.status]++

  const deliveringCount = accounts.filter((a) => a.is_delivering).length

  const sorted = [...accounts]
    .filter((a) => !onlyDelivering || a.is_delivering)
    .sort((a, b) => {
      const byStatus = STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status)
      if (byStatus !== 0) return byStatus
      return (periodByAccount.get(b.ad_account_id)?.spend ?? 0) - (periodByAccount.get(a.ad_account_id)?.spend ?? 0)
    })

  return (
    <AppShell title="Visão Geral" subtitle="Panorama de todas as contas de anúncios da agência">
      {tokenDaysLeft !== null && tokenDaysLeft < 21 && (
        <Alert variant={tokenDaysLeft < 7 ? 'destructive' : 'default'} className="mb-6">
          <CircleAlert />
          <AlertTitle>{tokenDaysLeft < 0 ? 'Acesso ao Meta expirado' : `Acesso ao Meta expira em ${tokenDaysLeft} dia${tokenDaysLeft === 1 ? '' : 's'}`}</AlertTitle>
          <AlertDescription className="flex items-center justify-between gap-4">
            <span>Sem renovar, a sincronização das contas vai parar de funcionar.</span>
            <Button size="sm" variant="outline" onClick={() => navigate('/configuracoes')}>
              Ver detalhes
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {accountsQuery.isError && (
        <Alert variant="destructive" className="mb-6">
          <CircleAlert />
          <AlertTitle>Não foi possível carregar as contas</AlertTitle>
          <AlertDescription className="flex items-center justify-between gap-4">
            <span>{(accountsQuery.error as Error).message}</span>
            <Button size="sm" variant="outline" onClick={() => accountsQuery.refetch()}>
              Tentar novamente
            </Button>
          </AlertDescription>
        </Alert>
      )}

      <section className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-5">
        <StatusCountCard status="red" count={counts.red} loading={accountsQuery.isLoading} />
        <StatusCountCard status="yellow" count={counts.yellow} loading={accountsQuery.isLoading} />
        <StatusCountCard status="green" count={counts.green} loading={accountsQuery.isLoading} />
        <StatusCountCard status="gray" count={counts.gray} loading={accountsQuery.isLoading} />
        <Card className="justify-center gap-1 py-4">
          <CardContent className="px-4">
            <div className="text-xs font-medium text-muted-foreground">Contas gerenciadas</div>
            <div className="mt-1 text-2xl font-semibold tracking-tight">
              {accountsQuery.isLoading ? <Skeleton className="h-8 w-12" /> : accounts.length}
            </div>
          </CardContent>
        </Card>
      </section>

      <section className="mb-8">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-muted-foreground">Resumo financeiro da agência</h2>
          <PeriodPicker
            value={preset}
            onChange={setPreset}
            showCompare={false}
            customRange={customRange}
            onCustomRangeChange={setCustomRange}
          />
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <FinanceCard label="Investimento hoje" value={todayFinanceQuery.data?.spend} loading={todayFinanceQuery.isLoading} />
          <FinanceCard
            label={`Investimento (${PERIOD_LABELS[preset].toLowerCase()})`}
            value={periodFinanceQuery.data?.spend}
            loading={periodFinanceQuery.isLoading}
          />
          <FinanceCard
            label={`Resultados (${PERIOD_LABELS[preset].toLowerCase()})`}
            value={periodFinanceQuery.data?.results}
            loading={periodFinanceQuery.isLoading}
            format="decimal"
          />
          <Card
            className="cursor-pointer gap-1 py-4 transition hover:-translate-y-0.5 hover:shadow-md"
            onClick={() => navigate('/financeiro')}
          >
            <CardContent className="px-4">
              <div className="text-xs font-medium text-red-600">Saldo crítico (&lt;2 dias)</div>
              <div className="mt-1 text-2xl font-semibold tracking-tight text-red-600">
                {financialQuery.isLoading ? <Skeleton className="h-8 w-10" /> : criticalBalanceCount}
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-muted-foreground">Contas</h2>
          <button
            type="button"
            onClick={() => setOnlyDelivering((v) => !v)}
            className={cn(
              'rounded-full border px-3 py-1 text-xs font-medium transition',
              onlyDelivering ? 'border-primary bg-primary/10 text-primary' : 'border-border text-muted-foreground hover:bg-muted/50',
            )}
          >
            {onlyDelivering ? '✓ ' : ''}Somente contas com anúncios ativos e rodando ({deliveringCount})
          </button>
        </div>
        {accountsQuery.isLoading ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-32 rounded-xl" />
            ))}
          </div>
        ) : sorted.length === 0 ? (
          <p className="py-12 text-center text-sm text-muted-foreground">Nenhuma conta encontrada.</p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {sorted.map((a) => {
              const m = periodByAccount.get(a.ad_account_id)
              const periodShort = PERIOD_SHORT_LABELS[preset]
              return (
                <Card
                  key={a.ad_account_id}
                  onClick={() => navigate(`/clientes/${a.ad_account_id}`)}
                  className={
                    'cursor-pointer gap-3 border-l-4 py-4 transition hover:-translate-y-0.5 hover:shadow-md ' +
                    {
                      red: 'border-l-red-500',
                      yellow: 'border-l-amber-500',
                      green: 'border-l-emerald-500',
                      gray: 'border-l-gray-300',
                    }[a.status]
                  }
                >
                  <CardContent className="px-4">
                    <div className="mb-2 flex items-start justify-between gap-2">
                      <span className="font-medium leading-tight">{a.account_name}</span>
                      <StatusDot status={a.status} className="mt-1 shrink-0" />
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <StatusBadge status={a.status} />
                      {a.dominant_channel && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-medium text-indigo-700">
                          {CHANNEL_INFO[a.dominant_channel].emoji} {CHANNEL_INFO[a.dominant_channel].label}
                        </span>
                      )}
                      {a.is_delivering && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700">
                          ▶ Anúncios rodando
                        </span>
                      )}
                    </div>
                    <StatusReasons reasons={a.status_reasons} />
                    <div className={cn('mt-3 grid grid-cols-3 gap-2 text-xs', accountsPeriodQuery.isLoading && 'opacity-50')}>
                      <div>
                        <div className="font-semibold text-foreground">
                          {formatMetricValue(m?.spend ?? 0, 'currency', a.currency ?? undefined)}
                        </div>
                        <div className="text-muted-foreground">gasto ({periodShort})</div>
                      </div>
                      <div>
                        <div className="font-semibold text-foreground">{formatMetricValue(m?.results ?? 0, 'decimal')}</div>
                        <div className="text-muted-foreground">
                          {a.dominant_channel ? CHANNEL_INFO[a.dominant_channel].resultLabel.toLowerCase() : 'resultados'}
                        </div>
                      </div>
                      <div>
                        <div className="font-semibold text-foreground">
                          {formatMetricValue(m?.cost_per_result ?? null, 'currency', a.currency ?? undefined)}
                        </div>
                        <div className="text-muted-foreground">custo/result.</div>
                      </div>
                    </div>
                    {a.high_anomalies_3d + a.medium_anomalies_3d > 0 && (
                      <div className="mt-3 text-xs text-muted-foreground">
                        ⚠ {a.high_anomalies_3d + a.medium_anomalies_3d} alerta(s) nos últimos 3 dias
                      </div>
                    )}
                    {(() => {
                      const last = lastActivityByAccount.get(a.ad_account_id)
                      return (
                        <div className="mt-3 truncate border-t pt-2 text-[11px] text-muted-foreground">
                          {last ? (
                            <>
                              ⚙️ {last.translated_event_type ?? 'Atualização'} · {last.actor_name} · {formatRelativeTime(last.event_time)}
                            </>
                          ) : (
                            '⚙️ Nenhuma otimização registrada ainda'
                          )}
                        </div>
                      )
                    })()}
                  </CardContent>
                </Card>
              )
            })}
          </div>
        )}
      </section>

      <section className="mt-8">
        <h2 className="mb-3 text-sm font-semibold text-muted-foreground">Contas Google Ads</h2>
        <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
          <Card className="gap-1 py-4">
            <CardContent className="px-4">
              <div className="text-xs font-medium text-muted-foreground">Contas gerenciadas</div>
              <div className="mt-1 text-2xl font-semibold tracking-tight">
                {googleAccountsQuery.isLoading ? <Skeleton className="h-8 w-12" /> : googleAccounts.length}
              </div>
            </CardContent>
          </Card>
          <FinanceCard label="Investimento Google (7d)" value={googleSpend7d} loading={googleAccountsQuery.isLoading} />
          <FinanceCard label="Conversões Google (7d)" value={googleConversions7d} loading={googleAccountsQuery.isLoading} format="decimal" />
          <Card className="gap-1 py-4">
            <CardContent className="px-4">
              <div className="text-xs font-medium text-red-600">Saldo crítico (&lt;2 dias)</div>
              <div className="mt-1 text-2xl font-semibold tracking-tight text-red-600">
                {googleAccountsQuery.isLoading ? <Skeleton className="h-8 w-10" /> : googleCriticalBalanceCount}
              </div>
            </CardContent>
          </Card>
        </div>

        {googleAccountsQuery.isLoading ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-28 rounded-xl" />
            ))}
          </div>
        ) : googleSorted.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">Nenhuma conta Google Ads encontrada.</p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {googleSorted.map((a) => (
              <Card
                key={a.google_ads_account_id}
                onClick={() => navigate(`/google-ads/${a.google_ads_account_id}`)}
                className="cursor-pointer gap-3 border-l-4 border-l-blue-500 py-4 transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <CardContent className="px-4">
                  <div className="mb-2 flex items-start justify-between gap-2">
                    <span className="font-medium leading-tight">{a.account_name}</span>
                    <StatusBadge status={a.health} />
                  </div>
                  <StatusReasons reasons={a.status_reasons} />
                  <div className="flex flex-wrap items-center gap-1.5">
                    {isGoogleBalanceCritical(a) && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-[10px] font-medium text-red-700">
                        saldo crítico
                      </span>
                    )}
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                    <div>
                      <div className="font-semibold text-foreground">{formatMetricValue(a.spend_7d, 'currency', a.currency ?? undefined)}</div>
                      <div className="text-muted-foreground">gasto (7d)</div>
                    </div>
                    <div>
                      <div className="font-semibold text-foreground">{formatMetricValue(a.clicks_7d, 'integer')}</div>
                      <div className="text-muted-foreground">cliques (7d)</div>
                    </div>
                    <div>
                      <div className="font-semibold text-foreground">{formatMetricValue(a.conversions_7d, 'decimal')}</div>
                      <div className="text-muted-foreground">conversões (7d)</div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>
    </AppShell>
  )
}

function StatusCountCard({ status, count, loading }: { status: AccountStatus; count: number; loading: boolean }) {
  const labels: Record<AccountStatus, string> = {
    red: 'Precisam de atenção',
    yellow: 'Para observar',
    green: 'Saudáveis',
    gray: 'Sem veiculação',
  }
  return (
    <Card className="gap-1 py-4">
      <CardContent className="px-4">
        <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <StatusDot status={status} />
          {labels[status]}
        </div>
        <div className="mt-1 text-2xl font-semibold tracking-tight">{loading ? <Skeleton className="h-8 w-10" /> : count}</div>
      </CardContent>
    </Card>
  )
}

function FinanceCard({
  label,
  value,
  loading,
  format = 'currency',
}: {
  label: string
  value: number | undefined
  loading: boolean
  format?: 'currency' | 'decimal'
}) {
  return (
    <Card className="gap-1 py-4">
      <CardContent className="px-4">
        <div className="text-xs font-medium text-muted-foreground">{label}</div>
        <div className="mt-1 text-2xl font-semibold tracking-tight">
          {loading ? <Skeleton className="h-8 w-24" /> : formatMetricValue(value ?? null, format)}
        </div>
      </CardContent>
    </Card>
  )
}
