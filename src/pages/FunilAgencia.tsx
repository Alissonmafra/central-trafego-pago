import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowDown, ArrowUp, RotateCcw, Search, Trash2 } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { FunilDashboard, FunilVendas } from '@/components/FunilDashboard'
import { PeriodPicker } from '@/components/PeriodPicker'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  getFunnelAgenciaLeads,
  getFunnelAgenciaReport,
  setFunnelExcluded,
  setFunnelMql,
  setFunnelStage,
  type FunnelManualStage,
  type FunnelLeadRow,
  type FunnelLevel,
  type FunnelReportRow,
} from '@/lib/api'
import { formatMetricValue } from '@/lib/metrics'
import { ACCOUNT_TIMEZONE, resolvePreset, type DateRange, type PeriodPreset } from '@/lib/period'

// ---------------------------------------------------------------- métricas derivadas

interface Row extends FunnelReportRow {
  cpl: number | null
  cpmql: number | null
  cpm: number | null
  ctr: number | null
  convRate: number | null
  costAgend: number | null
  costRealiz: number | null
  costVenda: number | null
  hookRate: number | null
  holdRate: number | null
  roas: number | null
}

const div = (a: number, b: number) => (b > 0 ? a / b : null)

function derive(r: FunnelReportRow): Row {
  const n = (v: unknown) => Number(v ?? 0)
  const x: FunnelReportRow = {
    ...r,
    spend: n(r.spend),
    impressions: n(r.impressions),
    link_clicks: n(r.link_clicks),
    video_plays: n(r.video_plays),
    video_thruplay: n(r.video_thruplay),
    video_p100: n(r.video_p100),
    leads: n(r.leads),
    mql: n(r.mql),
    agendadas: n(r.agendadas),
    realizadas: n(r.realizadas),
    vendas: n(r.vendas),
    faturamento: n(r.faturamento),
    mql_agendadas: n(r.mql_agendadas),
  }
  const pct = (a: number, b: number) => (b > 0 ? (a / b) * 100 : null)
  return {
    ...x,
    cpl: div(x.spend, x.leads),
    cpmql: div(x.spend, x.mql),
    cpm: x.impressions > 0 ? (x.spend / x.impressions) * 1000 : null,
    ctr: pct(x.link_clicks, x.impressions),
    convRate: pct(x.leads, x.link_clicks),
    costAgend: div(x.spend, x.agendadas),
    costRealiz: div(x.spend, x.realizadas),
    costVenda: div(x.spend, x.vendas),
    // Hook Rate (definição da Sua Agência): quem assistiu 100% ÷ quem passou dos 3s
    hookRate: pct(x.video_p100, x.video_plays),
    holdRate: pct(x.video_thruplay, x.video_plays),
    roas: div(x.faturamento, x.spend),
  }
}

function totals(rows: Row[]): Row {
  const sum = (k: keyof FunnelReportRow) => rows.reduce((s, r) => s + Number(r[k] ?? 0), 0)
  return derive({
    entity_id: null,
    name: 'Total',
    campaign_name: null,
    adset_name: null,
    status: null,
    spend: sum('spend'),
    impressions: sum('impressions'),
    link_clicks: sum('link_clicks'),
    video_plays: sum('video_plays'),
    video_thruplay: sum('video_thruplay'),
    video_p100: sum('video_p100'),
    leads: sum('leads'),
    mql: sum('mql'),
    agendadas: sum('agendadas'),
    realizadas: sum('realizadas'),
    vendas: sum('vendas'),
    faturamento: sum('faturamento'),
    mql_agendadas: sum('mql_agendadas'),
  })
}

// ---------------------------------------------------------------- diagnóstico (gestor de tráfego)

type Verdict = { tone: 'good' | 'bad' | 'warn' | 'neutral'; text: string }

/**
 * Regras simples, comparando cada linha com a média do próprio funil no período.
 * O que importa é o custo por reunião agendada; CPL só desempata quando ainda não há reuniões.
 */
function diagnose(r: Row, avg: Row, level: FunnelLevel): Verdict {
  if (r.entity_id === null) return { tone: 'neutral', text: 'Leads sem anúncio na UTM — revisar rastreamento' }
  const avgCpl = avg.cpl ?? 0
  const avgAgend = avg.costAgend
  if (r.vendas > 0 && r.roas !== null && r.roas >= 1) return { tone: 'good', text: 'Gerou venda com retorno — escalar' }
  if (r.agendadas > 0 && avgAgend !== null && r.costAgend !== null && r.costAgend <= avgAgend)
    return { tone: 'good', text: 'Agenda reunião abaixo da média — escalar' }
  if (r.leads === 0 && avgCpl > 0 && r.spend >= 2 * avgCpl) return { tone: 'bad', text: 'Gastou 2× o CPL médio sem lead — pausar' }
  if (r.leads >= 3 && r.mql === 0) return { tone: 'bad', text: 'Só lead desqualificado — revisar público/promessa' }
  if (r.leads >= 4 && r.agendadas === 0) return { tone: 'warn', text: 'Leads não viram reunião — checar qualidade e abordagem' }
  if (r.agendadas > 0 && avgAgend !== null && r.costAgend !== null && r.costAgend > 1.5 * avgAgend)
    return { tone: 'warn', text: 'Reunião cara (>1,5× a média) — otimizar' }
  if (level === 'ad' && r.hookRate !== null && avg.hookRate !== null && r.video_plays >= 300 && r.hookRate < avg.hookRate / 2)
    return { tone: 'warn', text: 'Poucos assistem até o fim (hook < metade da média) — revisar o vídeo' }
  if (r.impressions >= 1000 && r.ctr !== null && r.ctr < 0.7) return { tone: 'warn', text: 'CTR baixo — criativo não gera clique' }
  if (r.leads > 0 && avgCpl > 0 && r.cpl !== null && r.cpl <= avgCpl) return { tone: 'neutral', text: 'CPL bom, aguardando funil' }
  return { tone: 'neutral', text: 'Dados insuficientes' }
}

const TONE_CLASS: Record<Verdict['tone'], string> = {
  good: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
  bad: 'bg-red-500/10 text-red-700 dark:text-red-400',
  warn: 'bg-amber-500/10 text-amber-700 dark:text-amber-400',
  neutral: 'bg-muted text-muted-foreground',
}

// ---------------------------------------------------------------- colunas

type ColKey = keyof Row
type Fmt = 'currency' | 'integer' | 'percentage'
interface Col {
  key: ColKey
  label: string
  fmt: Fmt
  title?: string
  adOnly?: boolean
}

const COLS: Col[] = [
  { key: 'spend', label: 'Investimento', fmt: 'currency' },
  { key: 'leads', label: 'Leads', fmt: 'integer' },
  { key: 'cpl', label: 'CPL', fmt: 'currency' },
  { key: 'mql', label: 'MQL', fmt: 'integer', title: 'Dono/sócio e faturamento acima da faixa mais baixa do formulário' },
  { key: 'cpmql', label: 'CPMQL', fmt: 'currency' },
  { key: 'cpm', label: 'CPM', fmt: 'currency' },
  { key: 'ctr', label: 'CTR', fmt: 'percentage', title: 'Cliques no link ÷ impressões' },
  { key: 'link_clicks', label: 'Cliques', fmt: 'integer' },
  { key: 'convRate', label: 'Tx. Conversão', fmt: 'percentage', title: 'Leads ÷ cliques no link' },
  { key: 'agendadas', label: 'Reun. Agendadas', fmt: 'integer' },
  { key: 'costAgend', label: 'Custo p/ Agend.', fmt: 'currency' },
  { key: 'mql_agendadas', label: 'MQL c/ Reunião', fmt: 'integer', title: 'Leads MQL que agendaram reunião' },
  { key: 'realizadas', label: 'Reun. Realizadas', fmt: 'integer' },
  { key: 'costRealiz', label: 'Custo p/ Realiz.', fmt: 'currency' },
  { key: 'vendas', label: 'Vendas', fmt: 'integer' },
  { key: 'costVenda', label: 'Custo p/ Venda', fmt: 'currency' },
  { key: 'faturamento', label: 'Faturamento', fmt: 'currency' },
  { key: 'hookRate', label: 'Hook Rate', fmt: 'percentage', title: 'Reproduções de 100% ÷ reproduções de 3s', adOnly: true },
  { key: 'holdRate', label: 'Hold Rate', fmt: 'percentage', title: 'ThruPlays ÷ reproduções de 3s', adOnly: true },
]

const LEVEL_LABEL: Record<FunnelLevel, string> = { campaign: 'Campanha', adset: 'Conjunto', ad: 'Anúncio' }

function fmt(v: unknown, f: Fmt) {
  return formatMetricValue(v === null || v === undefined ? null : Number(v), f)
}

// ---------------------------------------------------------------- tabela

/**
 * Altura da tabela = do ponto onde ela começa até o fim da tela, para o rodapé (linha Total
 * e barra de rolagem lateral) já aparecer sem precisar descer a página.
 */
function useFitToViewport<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [maxHeight, setMaxHeight] = useState<number>()
  useLayoutEffect(() => {
    const fit = () => {
      const el = ref.current
      if (!el) return
      const bottomGap = 24 // padding inferior do <main>
      setMaxHeight(Math.max(320, Math.floor(window.innerHeight - el.getBoundingClientRect().top - bottomGap)))
    }
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [])
  return { ref, style: maxHeight ? { maxHeight } : undefined }
}

function FunnelTable({ level, rows, isLoading }: { level: FunnelLevel; rows: Row[]; isLoading: boolean }) {
  const fit = useFitToViewport<HTMLDivElement>()
  const [sort, setSort] = useState<{ key: ColKey; dir: 'asc' | 'desc' }>({ key: 'spend', dir: 'desc' })
  const cols = COLS.filter((c) => !c.adOnly || level === 'ad')
  const total = useMemo(() => totals(rows), [rows])
  const sorted = useMemo(() => {
    const val = (r: Row) => {
      const v = r[sort.key]
      return v === null || v === undefined ? null : Number(v)
    }
    return [...rows].sort((a, b) => {
      const va = val(a)
      const vb = val(b)
      if (va === null && vb === null) return 0
      if (va === null) return 1 // vazios sempre no fim
      if (vb === null) return -1
      return sort.dir === 'desc' ? vb - va : va - vb
    })
  }, [rows, sort])

  const toggle = (key: ColKey) =>
    setSort((s) => (s.key === key ? { key, dir: s.dir === 'desc' ? 'asc' : 'desc' } : { key, dir: 'desc' }))

  // A tabela tem altura própria (cabe na tela) para a barra horizontal ficar sempre à vista;
  // cabeçalho fixo no topo e primeira coluna fixa à esquerda, com fundo opaco e z-index
  // acima das demais (evita o texto das colunas roladas aparecer por baixo do nome).
  const stickyHead = 'sticky left-0 top-0 z-30 bg-muted'
  const stickyCell = 'sticky left-0 z-10 bg-card group-hover:bg-muted'

  return (
    <div ref={fit.ref} style={fit.style} className="table-scroll overflow-x-auto overflow-y-auto rounded-lg border bg-card">
      <table className="w-max min-w-full border-separate border-spacing-0 text-sm">
        <thead>
          <tr className="text-xs text-muted-foreground">
            <th className={`${stickyHead} w-72 min-w-72 border-b border-r px-3 py-2 text-left font-medium`}>{LEVEL_LABEL[level]}</th>
            {cols.map((c) => (
              <th
                key={c.key}
                title={c.title}
                onClick={() => toggle(c.key)}
                className={`sticky top-0 z-20 cursor-pointer select-none whitespace-nowrap border-b bg-muted px-3 py-2 text-right font-medium ${
                  sort.key === c.key ? 'text-primary' : ''
                }`}
              >
                <span className="inline-flex items-center gap-1">
                  {c.label}
                  {sort.key === c.key && (sort.dir === 'desc' ? <ArrowDown className="size-3" /> : <ArrowUp className="size-3" />)}
                </span>
              </th>
            ))}
            <th className="sticky top-0 z-20 whitespace-nowrap border-b bg-muted px-3 py-2 text-left font-medium">Diagnóstico</th>
          </tr>
        </thead>
        <tbody>
          {isLoading &&
            Array.from({ length: 5 }).map((_, i) => (
              <tr key={i}>
                <td colSpan={cols.length + 2} className="px-3 py-2">
                  <Skeleton className="h-6 w-full" />
                </td>
              </tr>
            ))}
          {!isLoading && rows.length === 0 && (
            <tr>
              <td colSpan={cols.length + 2} className="py-10 text-center text-sm italic text-muted-foreground">
                Nenhum dado no período
              </td>
            </tr>
          )}
          {sorted.map((r) => {
            const v = diagnose(r, total, level)
            return (
              <tr key={r.entity_id ?? 'none'} className="group hover:bg-muted">
                <td className={`${stickyCell} w-72 min-w-72 max-w-72 border-b border-r px-3 py-2`}>
                  <div className="truncate font-medium" title={r.name}>
                    {r.name}
                  </div>
                  {(r.adset_name || (level !== 'campaign' && r.campaign_name)) && (
                    <div className="truncate text-xs text-muted-foreground" title={r.adset_name ?? r.campaign_name ?? ''}>
                      {r.adset_name ?? r.campaign_name}
                    </div>
                  )}
                </td>
                {cols.map((c) => (
                  <td key={c.key} className="whitespace-nowrap border-b px-3 py-2 text-right tabular-nums">
                    {fmt(r[c.key], c.fmt)}
                  </td>
                ))}
                <td className="whitespace-nowrap border-b px-3 py-2">
                  <span className={`rounded px-2 py-0.5 text-xs ${TONE_CLASS[v.tone]}`}>{v.text}</span>
                </td>
              </tr>
            )
          })}
          {!isLoading && rows.length > 0 && (
            <tr className="font-semibold">
              <td className="sticky bottom-0 left-0 z-30 border-r border-t bg-muted px-3 py-2">Total</td>
              {cols.map((c) => (
                <td key={c.key} className="sticky bottom-0 z-20 whitespace-nowrap border-t bg-muted px-3 py-2 text-right tabular-nums">
                  {fmt(total[c.key], c.fmt)}
                </td>
              ))}
              <td className="sticky bottom-0 z-20 border-t bg-muted" />
            </tr>
          )}
        </tbody>
      </table>
    </div>
  )
}

// ---------------------------------------------------------------- leads

// created_at vem com hora (timestamptz): mostra dd/mm/aaaa no fuso de Brasília
const leadDateFmt = new Intl.DateTimeFormat('pt-BR', { timeZone: ACCOUNT_TIMEZONE, day: '2-digit', month: '2-digit', year: 'numeric' })

type LeadFilters = { q: string; source: string; mql: string; campaign: string; stage: string; show: 'ativos' | 'excluidos' }
const NO_FILTERS: LeadFilters = { q: '', source: 'all', mql: 'all', campaign: 'all', stage: 'all', show: 'ativos' }
const selectCls = 'h-8 rounded-md border bg-background px-2 text-sm'

function matchesStage(l: FunnelLeadRow, stage: string) {
  switch (stage) {
    case 'agendada':
      return l.agendada
    case 'realizada':
      return l.realizada
    case 'venda':
      return l.venda
    case 'sem_crm':
      return !l.has_crm
    default:
      return true
  }
}

function MqlCell({ lead }: { lead: FunnelLeadRow }) {
  const queryClient = useQueryClient()
  const save = useMutation({
    mutationFn: (v: boolean | null) => setFunnelMql(lead.identity, v),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['funnel-agencia'] })
      queryClient.invalidateQueries({ queryKey: ['funnel-agencia-leads'] })
    },
  })
  const value = lead.is_mql === null ? '' : lead.is_mql ? 'sim' : 'nao'
  return (
    <div className="flex items-center gap-1">
      <select
        value={value}
        disabled={save.isPending}
        onChange={(e) => save.mutate(e.target.value === 'auto' ? null : e.target.value === 'sim')}
        className={`${selectCls} h-7 ${lead.is_mql === null ? 'border-amber-500 bg-amber-500/10' : ''}`}
        title={lead.mql_manual ? 'Classificado manualmente' : 'Classificado pela regra automática (faturamento/dono)'}
      >
        {lead.is_mql === null && <option value="">Classificar…</option>}
        <option value="sim">Sim</option>
        <option value="nao">Não</option>
        {lead.mql_manual && <option value="auto">Voltar ao automático</option>}
      </select>
      {lead.mql_manual && <span className="text-[10px] uppercase text-muted-foreground">manual</span>}
      {save.isError && <span className="text-xs text-red-600">erro ao salvar</span>}
    </div>
  )
}

const STAGE_FROM_LABEL: Record<string, FunnelManualStage> = {
  'Reunião agendada': 'agendada',
  'Reunião realizada': 'realizada',
  Venda: 'venda',
}

/** Etapa do lead: com negócio no CRM é só leitura (o CRM manda); sem CRM dá para marcar à mão. */
function StageCell({ lead }: { lead: FunnelLeadRow }) {
  const queryClient = useQueryClient()
  const current = lead.manual_stage ? STAGE_FROM_LABEL[lead.manual_stage] : undefined
  const [valor, setValor] = useState(lead.manual_valor != null ? String(lead.manual_valor).replace('.', ',') : '')
  const save = useMutation({
    mutationFn: ({ stage, v }: { stage: FunnelManualStage | null; v: number | null }) => setFunnelStage(lead.identity, stage, v),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['funnel-agencia'] })
      queryClient.invalidateQueries({ queryKey: ['funnel-agencia-leads'] })
    },
  })
  const parseValor = (txt: string) => {
    const n = Number(txt.replace(/[^\d,]/g, '').replace(',', '.'))
    return txt.trim() && Number.isFinite(n) ? n : null
  }

  if (lead.has_crm) {
    return <span title="Vem do CRM e acompanha a movimentação nos funis">{lead.crm_stage_label}</span>
  }
  return (
    <div className="flex items-center gap-1.5">
      <select
        value={current ?? ''}
        disabled={save.isPending}
        onChange={(e) =>
          save.mutate({
            stage: e.target.value === '' ? null : (e.target.value as FunnelManualStage),
            v: e.target.value === 'venda' ? parseValor(valor) : null,
          })
        }
        className={`${selectCls} h-7`}
        title="Sem negócio no CRM: marque à mão. Quando o lead for lançado no CRM, a etapa passa a vir de lá."
      >
        <option value="">{lead.manual_stage ? 'Remover marcação' : 'Sem negócio no CRM'}</option>
        <option value="agendada">Agendou reunião</option>
        <option value="realizada">Reunião realizada</option>
        <option value="venda">Venda (contrato fechado)</option>
      </select>
      {current === 'venda' && (
        <Input
          className="h-7 w-28"
          placeholder="Valor R$"
          value={valor}
          disabled={save.isPending}
          onChange={(e) => setValor(e.target.value)}
          onBlur={() => save.mutate({ stage: 'venda', v: parseValor(valor) })}
          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
        />
      )}
      {lead.manual_stage && (
        <span className="text-[10px] uppercase text-muted-foreground">{lead.manual_from_page ? 'manual' : 'planilha'}</span>
      )}
      {save.isError && <span className="text-xs text-red-600">erro ao salvar</span>}
    </div>
  )
}

function ExcludeButton({ lead }: { lead: FunnelLeadRow }) {
  const queryClient = useQueryClient()
  const save = useMutation({
    mutationFn: (excluded: boolean) => setFunnelExcluded(lead.identity, excluded),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['funnel-agencia'] })
      queryClient.invalidateQueries({ queryKey: ['funnel-agencia-leads'] })
    },
  })
  if (lead.excluded) {
    return (
      <button type="button" disabled={save.isPending} onClick={() => save.mutate(false)}
        className="inline-flex items-center gap-1 text-xs text-primary hover:underline" title="Voltar a contar este lead">
        <RotateCcw className="size-3.5" /> Restaurar
      </button>
    )
  }
  return (
    <button type="button" disabled={save.isPending}
      onClick={() => window.confirm(`Excluir "${lead.name ?? 'lead'}" do funil? Ele deixa de contar nos números (dá para restaurar depois).`) && save.mutate(true)}
      className="rounded p-1 text-muted-foreground hover:bg-red-500/10 hover:text-red-600" title="Excluir lead do funil">
      <Trash2 className="size-4" />
    </button>
  )
}

function LeadsTable({ leads, isLoading }: { leads: FunnelLeadRow[]; isLoading: boolean }) {
  const [f, setF] = useState<LeadFilters>(NO_FILTERS)
  const set = (patch: Partial<LeadFilters>) => setF((cur) => ({ ...cur, ...patch }))
  const campaigns = useMemo(
    () => [...new Set(leads.map((l) => l.campaign_name ?? ''))].sort((a, b) => a.localeCompare(b)),
    [leads],
  )
  const filtered = useMemo(() => {
    const q = f.q.trim().toLowerCase()
    return leads.filter(
      (l) =>
        l.excluded === (f.show === 'excluidos') &&
        (!q || (l.name ?? '').toLowerCase().includes(q)) &&
        (f.source === 'all' || l.source === f.source) &&
        (f.mql === 'all' ||
          (f.mql === 'sim' && l.is_mql === true) ||
          (f.mql === 'nao' && l.is_mql === false) ||
          (f.mql === 'sem' && l.is_mql === null)) &&
        (f.campaign === 'all' || (l.campaign_name ?? '') === f.campaign) &&
        matchesStage(l, f.stage),
    )
  }, [leads, f])
  const active = leads.filter((l) => !l.excluded)
  const unclassified = active.filter((l) => l.is_mql === null).length
  const excludedCount = leads.length - active.length
  const fit = useFitToViewport<HTMLDivElement>()

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="relative w-56">
          <Search className="absolute left-2.5 top-2 size-4 text-muted-foreground" />
          <Input placeholder="Buscar lead..." className="h-8 pl-8" value={f.q} onChange={(e) => set({ q: e.target.value })} />
        </div>
        <select className={selectCls} value={f.source} onChange={(e) => set({ source: e.target.value })}>
          <option value="all">Todas as origens</option>
          <option value="site">Site</option>
          <option value="form">Formulário</option>
        </select>
        <select className={selectCls} value={f.mql} onChange={(e) => set({ mql: e.target.value })}>
          <option value="all">MQL: todos</option>
          <option value="sim">MQL: sim</option>
          <option value="nao">MQL: não</option>
          <option value="sem">MQL: sem classificação ({unclassified})</option>
        </select>
        <select className={`${selectCls} max-w-72`} value={f.campaign} onChange={(e) => set({ campaign: e.target.value })}>
          <option value="all">Todas as campanhas</option>
          {campaigns.map((c) => (
            <option key={c} value={c}>
              {c || 'Sem campanha'}
            </option>
          ))}
        </select>
        <select className={selectCls} value={f.stage} onChange={(e) => set({ stage: e.target.value })}>
          <option value="all">Todas as etapas</option>
          <option value="agendada">Reunião agendada</option>
          <option value="realizada">Reunião realizada</option>
          <option value="venda">Venda</option>
          <option value="sem_crm">Sem negócio no CRM</option>
        </select>
        <select className={selectCls} value={f.show} onChange={(e) => set({ show: e.target.value as LeadFilters['show'] })}>
          <option value="ativos">Leads ativos</option>
          <option value="excluidos">Excluídos ({excludedCount})</option>
        </select>
        {f !== NO_FILTERS && (
          <button type="button" className="text-xs text-primary hover:underline" onClick={() => setF(NO_FILTERS)}>
            Limpar filtros
          </button>
        )}
        <span className="ml-auto text-xs text-muted-foreground">
          {filtered.length} de {f.show === 'excluidos' ? excludedCount : active.length} leads
        </span>
      </div>
      <div ref={fit.ref} style={fit.style} className="table-scroll overflow-x-auto overflow-y-auto rounded-lg border bg-card">
        <table className="w-max min-w-full text-sm">
          <thead>
            <tr className="bg-muted text-xs text-muted-foreground">
              {['Data', 'Lead', 'Origem', 'Faturamento', 'MQL', 'Campanha', 'Conjunto', 'Anúncio', 'Posicionamento', 'utm_source', 'Etapa', ''].map((h) => (
                <th key={h} className="sticky top-0 z-10 whitespace-nowrap bg-muted px-3 py-2 text-left font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {isLoading && (
              <tr>
                <td colSpan={12} className="px-3 py-2">
                  <Skeleton className="h-6 w-full" />
                </td>
              </tr>
            )}
            {!isLoading && filtered.length === 0 && (
              <tr>
                <td colSpan={12} className="py-10 text-center text-sm italic text-muted-foreground">
                  {leads.length === 0 ? 'Nenhum lead no período' : f.show === 'excluidos' ? 'Nenhum lead excluído' : 'Nenhum lead com esses filtros'}
                </td>
              </tr>
            )}
            {filtered.map((l) => (
              <tr key={l.id} className="border-t hover:bg-muted/50">
                <td className="whitespace-nowrap px-3 py-2 tabular-nums">{l.created_at ? leadDateFmt.format(new Date(l.created_at)) : '—'}</td>
                <td className="max-w-48 truncate px-3 py-2 font-medium" title={l.name ?? ''}>
                  {l.name ?? '—'}
                </td>
                <td className="px-3 py-2">{l.source === 'site' ? 'Site' : 'Formulário'}</td>
                <td className="whitespace-nowrap px-3 py-2">{l.faturamento ?? '—'}</td>
                <td className="px-3 py-1.5">
                  <MqlCell lead={l} />
                </td>
                <td className="max-w-56 truncate px-3 py-2" title={l.campaign_name ?? ''}>
                  {l.campaign_name ?? '—'}
                </td>
                <td className="max-w-56 truncate px-3 py-2" title={l.adset_name ?? ''}>
                  {l.adset_name ?? '—'}
                </td>
                <td className="max-w-64 truncate px-3 py-2" title={l.ad_name ?? ''}>
                  {l.ad_name ?? '—'}
                </td>
                <td className="whitespace-nowrap px-3 py-2">{l.utm_term && !/^\d+$/.test(l.utm_term) ? l.utm_term.replace(/_/g, ' ') : '—'}</td>
                <td className="whitespace-nowrap px-3 py-2">{l.utm_source ?? '—'}</td>
                <td className="whitespace-nowrap px-3 py-1.5">
                  <StageCell lead={l} />
                </td>
                <td className="px-2 py-1.5 text-right">
                  <ExcludeButton lead={l} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- página

/** Primeiro dia com gasto nas campanhas Cliente Exemplo. */
const FUNNEL_START = '2026-04-14'
/** Mesmo intervalo da sincronização (n8n): a página se atualiza sozinha. */
const REFRESH_MS = 5 * 60 * 1000

function Kpi({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-lg border bg-card p-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-1 text-lg font-semibold tabular-nums">{value}</div>
      {hint && <div className="mt-0.5 text-xs text-muted-foreground">{hint}</div>}
    </div>
  )
}

function FunnelStep({ label, value, rate }: { label: string; value: number; rate: number | null }) {
  return (
    <div className="flex-1 rounded-lg border bg-card p-3 text-center">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="text-xl font-semibold tabular-nums">{formatMetricValue(value, 'integer')}</div>
      <div className="text-xs text-muted-foreground">{rate === null ? '—' : `${formatMetricValue(rate, 'percentage')} da etapa anterior`}</div>
    </div>
  )
}

export default function FunilAgencia() {
  // Abre desde o início das campanhas Cliente Exemplo até hoje, para mostrar todo o histórico de anúncios
  const [preset, setPreset] = useState<PeriodPreset>('custom')
  const [customRange, setCustomRange] = useState<DateRange>(() => ({ start: FUNNEL_START, end: resolvePreset('today').end }))
  const period = resolvePreset(preset, customRange)

  const useLevel = (level: FunnelLevel) =>
    useQuery({
      queryKey: ['funnel-agencia', level, period.start, period.end],
      queryFn: () => getFunnelAgenciaReport(level, period.start, period.end),
      refetchInterval: REFRESH_MS,
      select: (data) => data.map(derive),
    })
  const campaigns = useLevel('campaign')
  const adsets = useLevel('adset')
  const ads = useLevel('ad')
  const leads = useQuery({
    queryKey: ['funnel-agencia-leads', period.start, period.end],
    queryFn: () => getFunnelAgenciaLeads(period.start, period.end),
    refetchInterval: REFRESH_MS,
  })

  const t = useMemo(() => totals(campaigns.data ?? []), [campaigns.data])
  const pct = (a: number, b: number) => (b > 0 ? (a / b) * 100 : null)

  return (
    <AppShell
      title="Funil de Vendas — Sua Agência"
      subtitle="Leads do formulário nativo e do site cruzados com o CRM e com o gasto de cada campanha, conjunto e anúncio (campanhas Cliente Exemplo)"
    >
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <PeriodPicker value={preset} onChange={setPreset} showCompare={false} customRange={customRange} onCustomRangeChange={setCustomRange} />
        <span className="text-xs text-muted-foreground">
          Leads contados pela data de entrada; reuniões e vendas são as que esses leads já atingiram no CRM. Atualiza a cada 5 min.
        </span>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-8">
        <Kpi label="Investimento" value={fmt(t.spend, 'currency')} />
        <Kpi label="Leads" value={fmt(t.leads, 'integer')} hint={`CPL ${fmt(t.cpl, 'currency')}`} />
        <Kpi label="MQL" value={fmt(t.mql, 'integer')} hint={`CPMQL ${fmt(t.cpmql, 'currency')}`} />
        <Kpi label="Reuniões agendadas" value={fmt(t.agendadas, 'integer')} hint={`${fmt(t.costAgend, 'currency')} cada`} />
        <Kpi label="Reuniões realizadas" value={fmt(t.realizadas, 'integer')} hint={`${fmt(t.costRealiz, 'currency')} cada`} />
        <Kpi label="Vendas" value={fmt(t.vendas, 'integer')} hint={`${fmt(t.costVenda, 'currency')} cada`} />
        <Kpi label="Faturamento" value={fmt(t.faturamento, 'currency')} />
        <Kpi label="ROAS" value={t.roas === null ? '—' : `${formatMetricValue(t.roas, 'decimal')}×`} />
      </div>

      <div className="mb-6 flex flex-col gap-2 md:flex-row">
        <FunnelStep label="Leads" value={t.leads} rate={null} />
        <FunnelStep label="MQL" value={t.mql} rate={pct(t.mql, t.leads)} />
        <FunnelStep label="Agendadas" value={t.agendadas} rate={pct(t.agendadas, t.mql)} />
        <FunnelStep label="Realizadas" value={t.realizadas} rate={pct(t.realizadas, t.agendadas)} />
        <FunnelStep label="Vendas" value={t.vendas} rate={pct(t.vendas, t.realizadas)} />
      </div>

      <Tabs defaultValue="dashboard">
        <TabsList>
          <TabsTrigger value="dashboard">Dashboard</TabsTrigger>
          <TabsTrigger value="vendas">Vendas</TabsTrigger>
          <TabsTrigger value="campaign">Campanhas</TabsTrigger>
          <TabsTrigger value="adset">Públicos (conjuntos)</TabsTrigger>
          <TabsTrigger value="ad">Anúncios</TabsTrigger>
          <TabsTrigger value="leads">Leads</TabsTrigger>
        </TabsList>
        <TabsContent value="dashboard" className="mt-3">
          {campaigns.isLoading || adsets.isLoading || ads.isLoading || leads.isLoading ? (
            <Skeleton className="h-96 w-full" />
          ) : (
            <FunilDashboard campaigns={campaigns.data ?? []} adsets={adsets.data ?? []} ads={ads.data ?? []} leads={leads.data ?? []} />
          )}
        </TabsContent>
        <TabsContent value="vendas" className="mt-3">
          {campaigns.isLoading || adsets.isLoading || ads.isLoading || leads.isLoading ? (
            <Skeleton className="h-96 w-full" />
          ) : (
            <FunilVendas campaigns={campaigns.data ?? []} adsets={adsets.data ?? []} ads={ads.data ?? []} leads={leads.data ?? []} />
          )}
        </TabsContent>
        <TabsContent value="campaign" className="mt-3">
          <FunnelTable level="campaign" rows={campaigns.data ?? []} isLoading={campaigns.isLoading} />
        </TabsContent>
        <TabsContent value="adset" className="mt-3">
          <FunnelTable level="adset" rows={adsets.data ?? []} isLoading={adsets.isLoading} />
        </TabsContent>
        <TabsContent value="ad" className="mt-3">
          <FunnelTable level="ad" rows={ads.data ?? []} isLoading={ads.isLoading} />
        </TabsContent>
        <TabsContent value="leads" className="mt-3">
          <LeadsTable leads={leads.data ?? []} isLoading={leads.isLoading} />
        </TabsContent>
      </Tabs>
    </AppShell>
  )
}
