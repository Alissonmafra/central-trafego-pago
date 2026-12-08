import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { Search } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { ActiveCounts } from '@/components/ActiveCounts'
import { AdSituationBadge } from '@/components/AdSituationBadge'
import { GoogleResult } from '@/components/googleAds/GoogleResult'
import { getGoogleCampaignsPeriodSummary, updateGoogleCampaignTag } from '@/lib/api'
import { compareNote } from '@/lib/compare'
import { formatMetricValue } from '@/lib/metrics'
import { previousPeriod, resolvePreset, type DateRange, type PeriodPreset } from '@/lib/period'
import { CompareDelta } from '@/components/CompareDelta'
import { PeriodPicker } from '@/components/PeriodPicker'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'
import { GOOGLE_CAMPAIGN_TAG_CLASS, GOOGLE_CAMPAIGN_TAG_LABEL, GOOGLE_CAMPAIGN_TAGS } from '@/lib/googleAds/campaignTags'
import { campaignTypeLabel, classifyCampaignType } from '@/lib/googleAds/classifier'
import { GOOGLE_ACTIVE, GOOGLE_SITUATION, googleCostUnit } from '@/lib/googleAds/situation'
import type { AdSituation } from '@/lib/adSituation'
import type { GoogleCampaignTag } from '@/types'

type SortKey = 'account' | 'status' | 'spend' | 'conversions' | 'cost_per_conversion'

const SORT_LABELS: Record<SortKey, string> = {
  account: 'Ordenar por conta',
  status: 'Ordenar por status',
  spend: 'Ordenar por investimento',
  conversions: 'Ordenar por resultados',
  cost_per_conversion: 'Ordenar por custo por resultado',
}

const DATE = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'America/Sao_Paulo' })

// Atribuição real da tag da agência acontece aqui — igual à tela "Campanhas" do Meta.
// Na página de detalhe da conta o filtro de tag só troca colunas, nunca filtra linhas.
export default function GoogleCampaigns() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [preset, setPreset] = useState<PeriodPreset>('last7')
  const [customRange, setCustomRange] = useState<DateRange>()
  const period = resolvePreset(preset, customRange)
  const [compare, setCompare] = useState(true)
  const prev = previousPeriod(period)
  const prevQuery = useQuery({
    queryKey: ['google-campaigns-period-summary', prev.start, prev.end],
    queryFn: () => getGoogleCampaignsPeriodSummary(prev.start, prev.end),
    enabled: compare,
  })
  const before = useMemo(() => new Map((prevQuery.data ?? []).map((x) => [x.campaign_id, x])), [prevQuery.data])

  const { data, isLoading } = useQuery({
    queryKey: ['google-campaigns-period-summary', period.start, period.end],
    queryFn: () => getGoogleCampaignsPeriodSummary(period.start, period.end),
  })
  const setTag = useMutation({
    mutationFn: ({ campaignId, tag }: { campaignId: number; tag: GoogleCampaignTag }) => updateGoogleCampaignTag(campaignId, tag),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['google-campaigns-period-summary'] }),
  })
  const [search, setSearch] = useState('')
  const [accountFilter, setAccountFilter] = useState('all')
  const [tagFilter, setTagFilter] = useState<string>('all')
  const [statusFilter, setStatusFilter] = useState('relevant')
  const [sortKey, setSortKey] = useState<SortKey>('account')

  const accounts = useMemo(() => {
    const map = new Map<number, string>()
    for (const c of data ?? []) map.set(c.google_ads_account_id, c.account_name)
    return [...map.entries()].sort((a, b) => a[1].localeCompare(b[1]))
  }, [data])

  const base = useMemo(() => {
    let list = data ?? []
    if (search.trim()) {
      const q = search.trim().toLowerCase()
      list = list.filter((c) => c.campaign_name.toLowerCase().includes(q) || c.account_name.toLowerCase().includes(q))
    }
    if (accountFilter !== 'all') {
      list = list.filter((c) => String(c.google_ads_account_id) === accountFilter)
    }
    if (tagFilter !== 'all') {
      list = list.filter((c) => (tagFilter === 'none' ? !c.tag : c.tag === tagFilter))
    }
    return list
  }, [data, search, accountFilter, tagFilter])

  const rows = useMemo(() => {
    const list = base.filter((c) => statusFilter === 'all' || (statusFilter === 'relevant' ? c.spend > 0 || GOOGLE_ACTIVE.includes(c.situacao) || c.situacao === 'sem_conjunto' : c.situacao === statusFilter))
    return list.sort((a, b) => {
      switch (sortKey) {
        case 'status':
          return GOOGLE_SITUATION[a.situacao].order - GOOGLE_SITUATION[b.situacao].order || b.spend - a.spend
        case 'account':
          return a.account_name.localeCompare(b.account_name) || GOOGLE_SITUATION[a.situacao].order - GOOGLE_SITUATION[b.situacao].order || (b.spend ?? 0) - (a.spend ?? 0)
        case 'spend':
          return (b.spend ?? 0) - (a.spend ?? 0)
        case 'conversions':
          return b.results - a.results
        case 'cost_per_conversion':
          return (a.cost_per_result ?? Infinity) - (b.cost_per_result ?? Infinity)
      }
    })
  }, [base, statusFilter, sortKey])

  const managed = base.filter((c) => c.is_managed)
  const active = managed.filter((c) => GOOGLE_ACTIVE.includes(c.situacao))
  const running = managed.filter((c) => c.situacao === 'rodando')
  const add = (list: typeof base, k: 'grupos_ativos' | 'anuncios_ativos') => list.reduce((t, c) => t + Number(c[k]), 0)
  const totals = [
    { label: 'Campanhas ativas', active: active.length, running: running.length },
    { label: 'Grupos ativos', active: add(active, 'grupos_ativos'), running: add(running, 'grupos_ativos') },
    { label: 'Anúncios ativos', active: add(active, 'anuncios_ativos'), running: add(running, 'anuncios_ativos') },
  ]
  const statuses = (Object.keys(GOOGLE_SITUATION) as AdSituation[]).filter((x) => (data ?? []).some((c) => c.situacao === x)).sort((a, b) => GOOGLE_SITUATION[a].order - GOOGLE_SITUATION[b].order)

  return (
    <AppShell title="Campanhas — Google Ads" subtitle="Campanhas ligadas ou com gasto no período, com a situação real e o resultado de cada uma">
      <div className="mb-4">
        <ActiveCounts loading={isLoading} items={totals} />
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative w-64">
          <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
          <Input placeholder="Buscar campanha ou conta..." className="pl-8" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={accountFilter} onValueChange={(v) => setAccountFilter(v ?? 'all')}>
          <SelectTrigger className="w-56">
            <SelectValue>{(v: string) => (v === 'all' ? 'Todas as contas' : accounts.find(([id]) => String(id) === v)?.[1])}</SelectValue>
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
        <Select value={tagFilter} onValueChange={(v) => setTagFilter(v ?? 'all')}>
          <SelectTrigger className="w-56">
            <SelectValue>
              {(v: string) => (v === 'all' ? 'Todas as tags' : v === 'none' ? 'Sem tag' : GOOGLE_CAMPAIGN_TAG_LABEL[v as NonNullable<GoogleCampaignTag>])}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas as tags</SelectItem>
            <SelectItem value="none">Sem tag</SelectItem>
            {GOOGLE_CAMPAIGN_TAGS.map((t) => (
              <SelectItem key={t} value={t}>
                {GOOGLE_CAMPAIGN_TAG_LABEL[t]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v ?? 'relevant')}>
          <SelectTrigger className="w-52"><SelectValue>{(v: string) => (v === 'relevant' ? 'Ligadas ou com gasto' : v === 'all' ? 'Todos os status' : GOOGLE_SITUATION[v as AdSituation].label)}</SelectValue></SelectTrigger>
          <SelectContent>
            <SelectItem value="relevant">Ligadas ou com gasto</SelectItem>
            <SelectItem value="all">Todos os status</SelectItem>
            {statuses.map((x) => <SelectItem key={x} value={x}>{GOOGLE_SITUATION[x].label}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={sortKey} onValueChange={(v) => setSortKey(v as SortKey)}>
          <SelectTrigger className="w-56">
            <SelectValue>{(v: SortKey) => SORT_LABELS[v]}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="account">Ordenar por conta</SelectItem>
            <SelectItem value="status">Ordenar por status</SelectItem>
            <SelectItem value="spend">Ordenar por investimento</SelectItem>
            <SelectItem value="conversions">Ordenar por resultados</SelectItem>
            <SelectItem value="cost_per_conversion">Ordenar por custo por resultado</SelectItem>
          </SelectContent>
        </Select>
        <PeriodPicker value={preset} onChange={setPreset} compare={compare} onCompareChange={setCompare} customRange={customRange} onCustomRangeChange={setCustomRange} />
        <span className="ml-auto text-xs text-muted-foreground">{rows.length} campanha(s)</span>
      </div>

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Campanha</TableHead>
              <TableHead>Conta</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Tag</TableHead>
              <TableHead className="text-right" title="Grupos ativos de todos os grupos da campanha">Grupos</TableHead>
              <TableHead className="text-right" title="Anúncios ligados em grupos ativos">Anúncios</TableHead>
              <TableHead className="text-right">Orçamento</TableHead>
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
                  Nenhuma campanha encontrada com esses filtros.
                </TableCell>
              </TableRow>
            )}
            {rows.map((c) => {
              const b = before.get(c.campaign_id)
              const isConversion = (l: string | null) => l !== 'Impressões' && l !== 'Engajamentos'
              const same = b && (isConversion(b.result_label) && isConversion(c.result_label) || b.result_label === c.result_label) ? b : undefined
              return (
              <TableRow key={c.campaign_id} className="cursor-pointer" onClick={() => navigate(`/google-ads/${c.google_ads_account_id}`)}>
                <TableCell className="max-w-60">
                  <span className="block truncate font-medium" title={c.campaign_name}>{c.campaign_name}</span>
                  <span className="block text-[11px] text-muted-foreground">{campaignTypeLabel(classifyCampaignType(c.advertising_channel_type))}</span>
                </TableCell>
                <TableCell className="max-w-36 truncate text-muted-foreground" title={c.account_name}>{c.account_name}</TableCell>
                <TableCell>
                  <AdSituationBadge situation={c.situacao} labels={GOOGLE_SITUATION} />
                  {c.situacao === 'sem_gasto' && <span className="mt-0.5 block text-[11px] text-muted-foreground">{c.ultima_veiculacao ? `desde ${DATE.format(new Date(`${c.ultima_veiculacao}T12:00:00`))}` : 'sem veicular em 60 dias'}</span>}
                  {c.situacao_motivos.map((m) => <span key={m} className="mt-0.5 block text-[11px] text-muted-foreground">{m}</span>)}
                </TableCell>
                <TableCell onClick={(e) => e.stopPropagation()}>
                  <Select
                    value={c.tag ?? 'none'}
                    onValueChange={(v) => setTag.mutate({ campaignId: c.campaign_id, tag: v === 'none' ? null : (v as GoogleCampaignTag) })}
                  >
                    <SelectTrigger className={`h-7 w-32 text-xs ${c.tag ? GOOGLE_CAMPAIGN_TAG_CLASS[c.tag] : ''}`}>
                      <SelectValue>
                        {(v: string) => (v === 'none' ? 'Sem tag' : GOOGLE_CAMPAIGN_TAG_LABEL[v as NonNullable<GoogleCampaignTag>])}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Sem tag</SelectItem>
                      {GOOGLE_CAMPAIGN_TAGS.map((t) => (
                        <SelectItem key={t} value={t}>
                          {GOOGLE_CAMPAIGN_TAG_LABEL[t]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </TableCell>
                <TableCell className="text-right tabular-nums">{c.grupos_total > 0 ? <>{c.grupos_ativos}<span className="text-muted-foreground">/{c.grupos_total}</span></> : '—'}</TableCell>
                <TableCell className="text-right tabular-nums">{c.anuncios_ativos || '—'}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {c.total_budget ? (
                    <>{formatMetricValue(c.total_budget, 'currency', c.currency ?? undefined)}<span className="block text-[11px] text-muted-foreground">total{c.end_time ? ` até ${DATE.format(new Date(c.end_time))}` : ''}</span></>
                  ) : c.budget_amount ? (
                    <>{formatMetricValue(c.budget_amount, 'currency', c.currency ?? undefined)}<span className="block text-[11px] text-muted-foreground">por dia</span></>
                  ) : '—'}
                </TableCell>
                <TableCell className="text-right tabular-nums">{formatMetricValue(c.spend, 'currency', c.currency ?? undefined)}<CompareDelta show={compare} current={c.spend} previous={b?.spend} direction="neutral" format="currency" currency={c.currency ?? undefined} /></TableCell>
                <TableCell className="text-right tabular-nums"><GoogleResult value={c.results} label={c.result_label} breakdown={c.conversion_breakdown} hasData={c.spend > 0 || c.results > 0} /><CompareDelta show={compare} current={c.results} previous={same?.results} direction="higherIsBetter" format="integer" /></TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatMetricValue(c.cost_per_result, 'currency', c.currency ?? undefined)}
                  {c.cost_per_result !== null && <span className="block text-[11px] text-muted-foreground">por {googleCostUnit(c.result_label)}</span>}
                  <CompareDelta show={compare} current={c.cost_per_result} previous={same?.cost_per_result} direction="lowerIsBetter" format="currency" currency={c.currency ?? undefined} />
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
        O resultado segue o objetivo da campanha: conversões principais do Google Ads, separadas por tipo. Campanhas de vídeo e alcance sem conversão mostram engajamentos ou impressões. Os totais do topo contam só contas em gestão.
      </p>
    </AppShell>
  )
}
