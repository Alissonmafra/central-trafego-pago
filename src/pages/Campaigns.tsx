import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { Search } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { getAccountsHealth, getCampaignsPeriodSummary, updateCampaignTag } from '@/lib/api'
import { ActiveCounts } from '@/components/ActiveCounts'
import { AdSituationBadge } from '@/components/AdSituationBadge'
import { AD_SITUATION, costUnit, type AdSituation } from '@/lib/adSituation'
import { compareNote } from '@/lib/compare'
import { formatMetricValue } from '@/lib/metrics'
import { previousPeriod, resolvePreset, type DateRange, type PeriodPreset } from '@/lib/period'
import { CompareDelta } from '@/components/CompareDelta'
import { PeriodPicker } from '@/components/PeriodPicker'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'
import { CAMPAIGN_TAG_CLASS, CAMPAIGN_TAG_LABEL, CAMPAIGN_TAGS } from '@/lib/campaignTags'
import type { CampaignPeriodSummary, CampaignTag } from '@/types'

type SortKey = 'account' | 'spend' | 'results' | 'cost_per_result'

const BUDGET_DATE = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'America/Sao_Paulo' })

/** Explica de onde vem o orçamento (campanha ou soma dos conjuntos ativos). */
function budgetTitle(c: CampaignPeriodSummary): string | undefined {
  if (c.budget_level === 'campanha') return 'Orçamento definido na campanha'
  if (c.budget_level === 'conjuntos') return 'Soma do orçamento dos conjuntos ativos desta campanha'
  return 'Sem orçamento ativo'
}

const SORT_LABELS: Record<SortKey, string> = {
  account: 'Ordenar por conta',
  spend: 'Ordenar por investimento',
  results: 'Ordenar por resultados',
  cost_per_result: 'Ordenar por custo por resultado',
}

export default function Campaigns() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [preset, setPreset] = useState<PeriodPreset>('last7')
  const [customRange, setCustomRange] = useState<DateRange>()
  const period = resolvePreset(preset, customRange)
  const [compare, setCompare] = useState(true)
  const prev = previousPeriod(period)
  const prevQuery = useQuery({
    queryKey: ['campaigns-period-summary', prev.start, prev.end],
    queryFn: () => getCampaignsPeriodSummary(prev.start, prev.end),
    enabled: compare,
  })
  const before = useMemo(() => new Map((prevQuery.data ?? []).map((x) => [x.campaign_id, x])), [prevQuery.data])

  const { data, isLoading } = useQuery({
    queryKey: ['campaigns-period-summary', period.start, period.end],
    queryFn: () => getCampaignsPeriodSummary(period.start, period.end),
  })
  const setTag = useMutation({
    mutationFn: ({ campaignId, tag }: { campaignId: number; tag: CampaignTag }) => updateCampaignTag(campaignId, tag),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['campaigns-period-summary'] }),
  })
  const [search, setSearch] = useState('')
  const [accountFilter, setAccountFilter] = useState('all')
  const [tagFilter, setTagFilter] = useState<string>('all')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [sortKey, setSortKey] = useState<SortKey>('account')

  const accounts = useMemo(() => {
    const map = new Map<number, string>()
    for (const c of data ?? []) map.set(c.ad_account_id, c.account_name)
    return [...map.entries()].sort((a, b) => a[1].localeCompare(b[1]))
  }, [data])

  // totais da carteira em gestão (ou da conta escolhida), independentes do período
  const healthQuery = useQuery({ queryKey: ['accounts-health'], queryFn: getAccountsHealth })
  const health = (healthQuery.data ?? []).filter((h) => (accountFilter === 'all' ? h.is_managed : String(h.ad_account_id) === accountFilter))
  const totals = [
    { label: 'Campanhas ativas', active: health.reduce((t, h) => t + Number(h.campanhas_ativas), 0), running: health.reduce((t, h) => t + Number(h.campanhas_rodando), 0) },
    { label: 'Conjuntos ativos', active: health.reduce((t, h) => t + Number(h.conjuntos_ativos), 0), running: health.reduce((t, h) => t + Number(h.conjuntos_rodando), 0) },
    { label: 'Anúncios ativos', active: health.reduce((t, h) => t + Number(h.anuncios_ativos), 0), running: health.reduce((t, h) => t + Number(h.anuncios_rodando), 0) },
  ]
  const statuses = useMemo(() => {
    const set = new Set((data ?? []).flatMap((c) => (c.situacao ? [c.situacao] : [])))
    return [...set].sort((a, b) => AD_SITUATION[a].order - AD_SITUATION[b].order)
  }, [data])

  const rows = useMemo(() => {
    let list = data ?? []
    if (search.trim()) {
      const q = search.trim().toLowerCase()
      list = list.filter((c) => c.campaign_name.toLowerCase().includes(q) || c.account_name.toLowerCase().includes(q))
    }
    if (accountFilter !== 'all') {
      list = list.filter((c) => String(c.ad_account_id) === accountFilter)
    }
    if (tagFilter !== 'all') {
      list = list.filter((c) => (tagFilter === 'none' ? !c.tag : c.tag === tagFilter))
    }
    if (statusFilter !== 'all') list = list.filter((c) => c.situacao === statusFilter)
    return [...list].sort((a, b) => {
      switch (sortKey) {
        case 'account':
          return a.account_name.localeCompare(b.account_name) || (b.spend ?? 0) - (a.spend ?? 0)
        case 'spend':
          return (b.spend ?? 0) - (a.spend ?? 0)
        case 'results':
          return (b.results ?? 0) - (a.results ?? 0)
        case 'cost_per_result':
          return (a.cost_per_result ?? Infinity) - (b.cost_per_result ?? Infinity)
      }
    })
  }, [data, search, accountFilter, tagFilter, statusFilter, sortKey])


  return (
    <AppShell title="Campanhas" subtitle={`Todas as campanhas com atividade no período selecionado, de todas as contas`}>
      <div className="mb-4">
        <ActiveCounts loading={healthQuery.isLoading} items={totals} />
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative w-64">
          <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
          <Input placeholder="Buscar campanha ou conta..." className="pl-8" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={accountFilter} onValueChange={(v) => setAccountFilter(v ?? 'all')}>
          <SelectTrigger className="w-56">
            <SelectValue>
              {(v: string) => (v === 'all' ? 'Todas as contas' : accounts.find(([id]) => String(id) === v)?.[1])}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas as contas</SelectItem>
            {accounts.map(([id, name]) => (
              <SelectItem key={id} value={String(id)}>
                {name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v ?? 'all')}>
          <SelectTrigger className="w-48">
            <SelectValue>{(v: string) => (v === 'all' ? 'Todos os status' : AD_SITUATION[v as AdSituation].label)}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os status</SelectItem>
            {statuses.map((s) => (
              <SelectItem key={s} value={s}>
                {AD_SITUATION[s].label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={tagFilter} onValueChange={(v) => setTagFilter(v ?? 'all')}>
          <SelectTrigger className="w-56">
            <SelectValue>{(v: string) => (v === 'all' ? 'Todas as tags' : v === 'none' ? 'Sem tag' : CAMPAIGN_TAG_LABEL[v as NonNullable<CampaignTag>])}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas as tags</SelectItem>
            <SelectItem value="none">Sem tag</SelectItem>
            {CAMPAIGN_TAGS.map((t) => (
              <SelectItem key={t} value={t}>
                {CAMPAIGN_TAG_LABEL[t]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={sortKey} onValueChange={(v) => setSortKey(v as SortKey)}>
          <SelectTrigger className="w-56">
            <SelectValue>{(v: SortKey) => SORT_LABELS[v]}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="account">Ordenar por conta</SelectItem>
            <SelectItem value="spend">Ordenar por investimento</SelectItem>
            <SelectItem value="results">Ordenar por resultados</SelectItem>
            <SelectItem value="cost_per_result">Ordenar por custo por resultado</SelectItem>
          </SelectContent>
        </Select>
        <PeriodPicker
          value={preset}
          onChange={setPreset}
          compare={compare} onCompareChange={setCompare}
          customRange={customRange}
          onCustomRangeChange={setCustomRange}
        />
        <span className="ml-auto text-xs text-muted-foreground">{rows.length} campanha(s)</span>
      </div>

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Campanha</TableHead>
              <TableHead>Conta</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right" title="Ativos de todos">Conjuntos</TableHead>
              <TableHead className="text-right" title="Anúncios ativos">Anúncios</TableHead>
              <TableHead>Tag</TableHead>
              <TableHead className="text-right" title="Orçamento configurado: por dia ou total (do início ao fim da campanha)">Orçamento</TableHead>
              <TableHead className="text-right">Investimento</TableHead>
              <TableHead className="text-right">Resultados</TableHead>
              <TableHead className="text-right">Custo/resultado</TableHead>
              <TableHead className="text-right">Impressões</TableHead>
              <TableHead className="text-right">Cliques</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading &&
              Array.from({ length: 8 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell colSpan={12}>
                    <Skeleton className="h-6 w-full" />
                  </TableCell>
                </TableRow>
              ))}
            {!isLoading && rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={12} className="py-10 text-center text-sm text-muted-foreground">
                  Nenhuma campanha encontrada nesse período.
                </TableCell>
              </TableRow>
            )}
            {rows.map((c) => {
              const b = before.get(c.campaign_id)
              const same = b && b.result_label === c.result_label ? b : undefined
              return (
              <TableRow key={c.campaign_id} className="cursor-pointer" onClick={() => navigate(`/clientes/${c.ad_account_id}`)}>
                <TableCell className="max-w-64 truncate font-medium" title={c.campaign_name}>{c.campaign_name}</TableCell>
                <TableCell className="max-w-36 truncate text-muted-foreground" title={c.account_name}>{c.account_name}</TableCell>
                <TableCell><AdSituationBadge situation={c.situacao} /></TableCell>
                <TableCell className="text-right tabular-nums" title={`${c.conjuntos_ativos} ativo(s) de ${c.conjuntos_total}`}>{c.conjuntos_ativos}<span className="text-muted-foreground">/{c.conjuntos_total}</span></TableCell>
                <TableCell className="text-right tabular-nums">{c.anuncios_ativos}</TableCell>
                <TableCell onClick={(e) => e.stopPropagation()}>
                  <Select
                    value={c.tag ?? 'none'}
                    onValueChange={(v) => setTag.mutate({ campaignId: c.campaign_id, tag: v === 'none' ? null : (v as CampaignTag) })}
                  >
                    <SelectTrigger className={`h-7 w-36 text-xs ${c.tag ? CAMPAIGN_TAG_CLASS[c.tag] : ''}`}>
                      <SelectValue>{(v: string) => (v === 'none' ? 'Sem tag' : CAMPAIGN_TAG_LABEL[v as NonNullable<CampaignTag>])}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Sem tag</SelectItem>
                      {CAMPAIGN_TAGS.map((t) => (
                        <SelectItem key={t} value={t}>
                          {CAMPAIGN_TAG_LABEL[t]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </TableCell>
                <TableCell className="text-right tabular-nums" title={budgetTitle(c)}>
                  {c.daily_budget || c.lifetime_budget ? (
                    <>
                      {c.daily_budget ? (
                        <div>{formatMetricValue(c.daily_budget, 'currency', c.currency ?? undefined)}<span className="block text-[11px] text-muted-foreground">por dia</span></div>
                      ) : null}
                      {c.lifetime_budget ? (
                        <div>{formatMetricValue(c.lifetime_budget, 'currency', c.currency ?? undefined)}<span className="block text-[11px] text-muted-foreground">total{c.budget_end ? ` até ${BUDGET_DATE.format(new Date(c.budget_end))}` : ''}</span></div>
                      ) : null}
                    </>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </TableCell>
                <TableCell className="text-right tabular-nums">{formatMetricValue(c.spend, 'currency', c.currency ?? undefined)}<CompareDelta show={compare} current={c.spend} previous={b?.spend} direction="neutral" format="currency" currency={c.currency ?? undefined} /></TableCell>
                <TableCell className="text-right tabular-nums">
                  <div className="font-medium">{formatMetricValue(c.results, 'integer')}</div>
                  <div
                    className="text-[11px] text-muted-foreground"
                    title={c.result_source === 'estimado' ? 'A Meta não devolveu o resultado oficial desta campanha; valor calculado pelo sistema.' : undefined}
                  >
                    {c.result_label}
                    {c.result_source === 'estimado' && ' *'}
                  </div>
                  <CompareDelta show={compare} current={c.results} previous={same?.results} direction="higherIsBetter" format="integer" />
                  {(c.other_results ?? []).map((o) => (
                    <div key={o.label} className="mt-0.5 text-[11px] text-muted-foreground">
                      + {formatMetricValue(o.results, 'integer')} {o.label}
                    </div>
                  ))}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  <div className="font-medium">{formatMetricValue(c.cost_per_result, 'currency', c.currency ?? undefined)}</div>
                  {c.result_label && c.cost_per_result != null && (
                    <div className="text-[11px] text-muted-foreground">por {costUnit(c.result_label)}</div>
                  )}
                  <CompareDelta show={compare} current={c.cost_per_result} previous={same?.cost_per_result} direction="lowerIsBetter" format="currency" currency={c.currency ?? undefined} />
                  {(c.other_results ?? []).map((o) => (
                    <div key={o.label} className="mt-0.5 text-[11px] text-muted-foreground">
                      {formatMetricValue(o.cost, 'currency', c.currency ?? undefined)}
                    </div>
                  ))}
                </TableCell>
                <TableCell className="text-right tabular-nums">{formatMetricValue(c.impressions, 'integer')}<CompareDelta show={compare} current={c.impressions} previous={b?.impressions} direction="neutral" format="integer" /></TableCell>
                <TableCell className="text-right tabular-nums">{formatMetricValue(c.clicks, 'integer')}<CompareDelta show={compare} current={c.clicks} previous={b?.clicks} direction="higherIsBetter" format="integer" /></TableCell>
              </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        {compare && `${compareNote(period, resolvePreset('today').end)} `}
        O resultado segue o objetivo de cada campanha, igual ao Gerenciador de Anúncios.
        {rows.some((r) => r.result_source === 'estimado') && ' * Valor calculado pelo sistema, porque a Meta não devolveu o resultado oficial.'}
      </p>
    </AppShell>
  )
}
