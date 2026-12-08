import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { Search } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { ActiveCounts } from '@/components/ActiveCounts'
import { AdSituationBadge } from '@/components/AdSituationBadge'
import { CompareDelta } from '@/components/CompareDelta'
import { PeriodPicker } from '@/components/PeriodPicker'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { getAdsetsPeriodSummary } from '@/lib/api'
import { AD_SITUATION, costUnit, isRelevant, type AdSituation } from '@/lib/adSituation'
import { CAMPAIGN_TAG_LABEL, CAMPAIGN_TAGS } from '@/lib/campaignTags'
import { compareNote } from '@/lib/compare'
import { formatMetricValue } from '@/lib/metrics'
import { previousPeriod, resolvePreset, type DateRange, type PeriodPreset } from '@/lib/period'
import type { CampaignTag } from '@/types'

type SortKey = 'account' | 'status' | 'spend' | 'results' | 'cost_per_result'
const SORT_LABELS: Record<SortKey, string> = {
  account: 'Ordenar por conta',
  status: 'Ordenar por status',
  spend: 'Ordenar por investimento',
  results: 'Ordenar por resultados',
  cost_per_result: 'Ordenar por custo por resultado',
}
const STATUSES = (Object.keys(AD_SITUATION) as AdSituation[]).filter((s) => s !== 'sem_conjunto').sort((a, b) => AD_SITUATION[a].order - AD_SITUATION[b].order)
const ACTIVE: AdSituation[] = ['rodando', 'sem_gasto', 'com_problema', 'em_analise', 'conta_bloqueada']
const PAGE = 150
const DATE = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'America/Sao_Paulo' })

export default function Adsets() {
  const navigate = useNavigate()
  const [preset, setPreset] = useState<PeriodPreset>('last7')
  const [customRange, setCustomRange] = useState<DateRange>()
  const period = resolvePreset(preset, customRange)
  const [compare, setCompare] = useState(true)
  const prev = previousPeriod(period)
  const prevQuery = useQuery({
    queryKey: ['adsets-period-summary', prev.start, prev.end],
    queryFn: () => getAdsetsPeriodSummary(prev.start, prev.end),
    enabled: compare,
  })
  const before = useMemo(() => new Map((prevQuery.data ?? []).map((x) => [x.adset_id, x])), [prevQuery.data])
  const { data, isLoading, isError } = useQuery({
    queryKey: ['adsets-period-summary', period.start, period.end],
    queryFn: () => getAdsetsPeriodSummary(period.start, period.end),
  })
  const [search, setSearch] = useState('')
  const [account, setAccount] = useState('all')
  const [status, setStatus] = useState('relevant')
  const [tag, setTag] = useState('all')
  const [sortKey, setSortKey] = useState<SortKey>('account')
  const [limit, setLimit] = useState(PAGE)

  const all = useMemo(() => data ?? [], [data])
  const accounts = useMemo(() => [...new Map(all.map((r) => [r.ad_account_id, r.account_name])).entries()].sort((a, b) => a[1].localeCompare(b[1])), [all])
  const base = useMemo(() => {
    const q = search.trim().toLowerCase()
    return all.filter(
      (r) =>
        (account === 'all' || String(r.ad_account_id) === account) &&
        (tag === 'all' || (tag === 'none' ? !r.tag : r.tag === tag)) &&
        (!q || `${r.adset_name} ${r.campaign_name ?? ''} ${r.account_name}`.toLowerCase().includes(q)),
    )
  }, [all, account, tag, search])
  const rows = useMemo(() => {
    const list = base.filter((r) => status === 'all' || (status === 'relevant' ? isRelevant(r) : r.situacao === status))
    return list.sort((a, b) => {
      switch (sortKey) {
        case 'account':
          return a.account_name.localeCompare(b.account_name) || AD_SITUATION[a.situacao].order - AD_SITUATION[b.situacao].order || b.spend - a.spend
        case 'status':
          return AD_SITUATION[a.situacao].order - AD_SITUATION[b.situacao].order || b.spend - a.spend
        case 'spend':
          return b.spend - a.spend
        case 'results':
          return b.results - a.results
        case 'cost_per_result':
          return (a.cost_per_result ?? Infinity) - (b.cost_per_result ?? Infinity)
      }
    })
  }, [base, status, sortKey])
  const count = (s: AdSituation) => base.filter((r) => r.situacao === s).length
  const running = base.filter((r) => r.situacao === 'rodando')
  const active = base.filter((r) => ACTIVE.includes(r.situacao))
  const ads = (list: typeof base) => list.reduce((t, r) => t + Number(r.anuncios_ativos), 0)
  const totals = [
    { label: 'Campanhas ativas', active: new Set(active.map((r) => r.campaign_id)).size, running: new Set(running.map((r) => r.campaign_id)).size },
    { label: 'Conjuntos ativos', active: active.length, running: running.length },
    { label: 'Anúncios ativos', active: ads(active), running: ads(running) },
  ]
  const change = (fn: () => void) => { fn(); setLimit(PAGE) }

  return (
    <AppShell title="Conjuntos" subtitle="Conjuntos de anúncios de todos os clientes em gestão, com a situação real de cada um">
      <div className="mb-3">
        <ActiveCounts loading={isLoading} items={totals} />
      </div>
      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filtrar por status">
        {(['rodando', 'sem_gasto', 'com_problema', 'conta_bloqueada', 'encerrado'] as const).map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={status === s}
            title={AD_SITUATION[s].hint}
            onClick={() => change(() => setStatus(status === s ? 'relevant' : s))}
            className={`rounded-lg border px-3 py-2 text-left hover:bg-muted/50 ${status === s ? 'border-primary ring-1 ring-primary' : ''}`}
          >
            <span className="block text-xl font-semibold tabular-nums">{isLoading ? '…' : count(s)}</span>
            <span className="block text-xs text-muted-foreground">{AD_SITUATION[s].label}</span>
          </button>
        ))}
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative w-64">
          <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" aria-hidden />
          <Input className="pl-8" placeholder="Buscar conjunto, campanha ou conta..." value={search} onChange={(e) => change(() => setSearch(e.target.value))} />
        </div>
        <Select value={account} onValueChange={(v) => change(() => setAccount(v ?? 'all'))}>
          <SelectTrigger className="w-52"><SelectValue>{(v: string) => (v === 'all' ? 'Todas as contas' : accounts.find(([id]) => String(id) === v)?.[1])}</SelectValue></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas as contas</SelectItem>
            {accounts.map(([id, name]) => <SelectItem key={id} value={String(id)}>{name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={status} onValueChange={(v) => change(() => setStatus(v ?? 'relevant'))}>
          <SelectTrigger className="w-52"><SelectValue>{(v: string) => (v === 'relevant' ? 'Ligados ou com gasto' : v === 'all' ? 'Todos os status' : AD_SITUATION[v as AdSituation].label)}</SelectValue></SelectTrigger>
          <SelectContent>
            <SelectItem value="relevant">Ligados ou com gasto</SelectItem>
            <SelectItem value="all">Todos os status</SelectItem>
            {STATUSES.map((s) => <SelectItem key={s} value={s}>{AD_SITUATION[s].label}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={tag} onValueChange={(v) => change(() => setTag(v ?? 'all'))}>
          <SelectTrigger className="w-48"><SelectValue>{(v: string) => (v === 'all' ? 'Todas as tags' : v === 'none' ? 'Sem tag' : CAMPAIGN_TAG_LABEL[v as NonNullable<CampaignTag>])}</SelectValue></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas as tags</SelectItem>
            <SelectItem value="none">Sem tag</SelectItem>
            {CAMPAIGN_TAGS.map((t) => <SelectItem key={t} value={t}>{CAMPAIGN_TAG_LABEL[t]}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={sortKey} onValueChange={(v) => setSortKey((v ?? 'account') as SortKey)}>
          <SelectTrigger className="w-52"><SelectValue>{(v: SortKey) => SORT_LABELS[v]}</SelectValue></SelectTrigger>
          <SelectContent>{(Object.keys(SORT_LABELS) as SortKey[]).map((k) => <SelectItem key={k} value={k}>{SORT_LABELS[k]}</SelectItem>)}</SelectContent>
        </Select>
        <PeriodPicker value={preset} onChange={setPreset} compare={compare} onCompareChange={setCompare} customRange={customRange} onCustomRangeChange={setCustomRange} />
        <span className="ml-auto text-xs text-muted-foreground">{rows.length} conjunto(s)</span>
      </div>

      {isError && <p className="mb-3 text-sm text-red-600">Não foi possível carregar os conjuntos. Recarregue a página.</p>}
      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Conjunto</TableHead>
              <TableHead>Conta</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right" title="Anúncios ativos de todos os anúncios do conjunto">Anúncios</TableHead>
              <TableHead className="text-right">Orçamento</TableHead>
              <TableHead className="text-right">Investimento</TableHead>
              <TableHead className="text-right">Resultados</TableHead>
              <TableHead className="text-right">Custo/resultado</TableHead>
              <TableHead className="text-right">Impressões</TableHead>
              <TableHead className="text-right">Cliques no link</TableHead>
              <TableHead className="text-right">CTR</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading && Array.from({ length: 8 }).map((_, i) => <TableRow key={i}><TableCell colSpan={11}><Skeleton className="h-6 w-full" /></TableCell></TableRow>)}
            {!isLoading && rows.length === 0 && <TableRow><TableCell colSpan={11} className="py-10 text-center text-sm text-muted-foreground">Nenhum conjunto encontrado com esses filtros.</TableCell></TableRow>}
            {rows.slice(0, limit).map((r) => {
              const cur = r.currency ?? undefined
              const b = before.get(r.adset_id)
              const same = b && b.result_label === r.result_label ? b : undefined
              return (
                <TableRow key={r.adset_id} className="cursor-pointer" onClick={() => navigate(`/clientes/${r.ad_account_id}`)}>
                  <TableCell className="max-w-60">
                    <span className="block truncate font-medium" title={r.adset_name}>{r.adset_name}</span>
                    <span className="block truncate text-[11px] text-muted-foreground" title={r.campaign_name ?? undefined}>{r.campaign_name ?? '—'}</span>
                  </TableCell>
                  <TableCell className="max-w-36 truncate text-muted-foreground" title={r.account_name}>{r.account_name}</TableCell>
                  <TableCell>
                    <AdSituationBadge situation={r.situacao} />
                    {r.situacao === 'sem_gasto' && <span className="mt-0.5 block text-[11px] text-muted-foreground">{r.ultimo_gasto ? `desde ${DATE.format(new Date(`${r.ultimo_gasto}T12:00:00`))}` : 'sem gasto em 60 dias'}</span>}
                  </TableCell>
                  <TableCell className="text-right tabular-nums" title={`${r.anuncios_ativos} ativo(s) de ${r.anuncios_total}`}>
                    {r.anuncios_ativos}<span className="text-muted-foreground">/{r.anuncios_total}</span>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {r.lifetime_budget ? (
                      <>{formatMetricValue(r.lifetime_budget, 'currency', cur)}<span className="block text-[11px] text-muted-foreground">total{r.end_time ? ` até ${DATE.format(new Date(r.end_time))}` : ''}</span></>
                    ) : r.daily_budget ? (
                      <>{formatMetricValue(r.daily_budget, 'currency', cur)}<span className="block text-[11px] text-muted-foreground">por dia</span></>
                    ) : (
                      <span className="text-[11px] text-muted-foreground">na campanha</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{formatMetricValue(r.spend, 'currency', cur)}<CompareDelta show={compare} current={r.spend} previous={b?.spend} direction="neutral" format="currency" currency={cur} /></TableCell>
                  <TableCell className="text-right tabular-nums">
                    {r.spend > 0 || r.results > 0 ? (
                      <>
                        {formatMetricValue(r.results, 'integer')}
                        <span className="block text-[11px] text-muted-foreground">{r.result_label ?? 'Resultados'}{r.result_source === 'estimado' && ' *'}</span>
                        <CompareDelta show={compare} current={r.results} previous={same?.results} direction="higherIsBetter" format="integer" />
                        {(r.other_results ?? []).map((o) => <span key={o.label} className="block text-[11px] text-muted-foreground">+ {formatMetricValue(o.results, 'integer')} {o.label}</span>)}
                      </>
                    ) : '—'}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatMetricValue(r.cost_per_result, 'currency', cur)}
                    {r.cost_per_result !== null && r.result_label && <span className="block text-[11px] text-muted-foreground">por {costUnit(r.result_label)}</span>}
                    <CompareDelta show={compare} current={r.cost_per_result} previous={same?.cost_per_result} direction="lowerIsBetter" format="currency" currency={cur} />
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{formatMetricValue(r.impressions, 'integer')}<CompareDelta show={compare} current={r.impressions} previous={b?.impressions} direction="neutral" format="integer" /></TableCell>
                  <TableCell className="text-right tabular-nums">{formatMetricValue(r.link_clicks, 'integer')}<CompareDelta show={compare} current={r.link_clicks} previous={b?.link_clicks} direction="higherIsBetter" format="integer" /></TableCell>
                  <TableCell className="text-right tabular-nums">{r.ctr !== null ? `${Number(r.ctr).toFixed(2).replace('.', ',')}%` : '—'}</TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </div>
      {rows.length > limit && (
        <div className="mt-3 text-center"><Button variant="outline" onClick={() => setLimit((l) => l + PAGE)}>Mostrar mais ({rows.length - limit})</Button></div>
      )}
      <p className="mt-2 text-xs text-muted-foreground">
        {compare && `${compareNote(period, resolvePreset('today').end)} `}
        Só clientes em gestão. O resultado segue o objetivo de cada conjunto, igual ao Gerenciador de Anúncios.
        {rows.some((r) => r.spend > 0 && r.result_source === 'estimado') && ' * Valor calculado pelo sistema, porque a Meta não devolveu o resultado oficial.'}
      </p>
    </AppShell>
  )
}
