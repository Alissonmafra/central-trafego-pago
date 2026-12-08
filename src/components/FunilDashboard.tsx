import { useMemo } from 'react'
import { Bar, BarChart, CartesianGrid, Cell as CellFill, LabelList, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { FunnelLeadRow, FunnelReportRow } from '@/lib/api'
import { formatMetricValue } from '@/lib/metrics'
import { ACCOUNT_TIMEZONE } from '@/lib/period'

// Cores por papel (definidas em index.css, com versão própria no tema escuro):
// azul = campanha de Site, laranja = Formulário nativo, cinza = leads que não são MQL.
const C_SITE = 'var(--viz-site)'
const C_FORM = 'var(--viz-form)'
const C_REST = 'var(--viz-rest)'
const C_MQL_AG = 'var(--viz-mql-ag)' // reunião agendada por lead MQL
const AXIS = { fontSize: 11, fill: 'var(--muted-foreground)' }
const GRID = 'var(--border)'

type Kind = 'site' | 'form'
const kindOf = (r: Pick<FunnelReportRow, 'name' | 'campaign_name'>): Kind =>
  /site/i.test(r.campaign_name ?? r.name) ? 'site' : 'form'
const KIND_LABEL: Record<Kind, string> = { site: 'Site', form: 'Formulário' }
const KIND_COLOR: Record<Kind, string> = { site: C_SITE, form: C_FORM }

const brl = (v: number | null | undefined) => formatMetricValue(v ?? null, 'currency')
const int = (v: number) => formatMetricValue(v, 'integer')
const pct = (a: number, b: number) => (b > 0 ? (a / b) * 100 : null)
const short = (s: string, n = 34) => (s.length > n ? s.slice(0, n - 1) + '…' : s)

interface Item {
  key: string
  label: string
  full: string
  sub?: string
  kind: Kind
  spend: number
  leads: number
  mql: number
  agendadas: number
  mqlAg: number // MQL que agendaram reunião
  rate: number | null
  cpmql: number | null
  cpMqlAg: number | null // custo por MQL com reunião
  agRate: number | null // % dos MQL que agendaram
  vendas: number
  faturamento: number
}

function toItems(rows: FunnelReportRow[], level: 'campaign' | 'adset' | 'ad'): Item[] {
  return rows
    .filter((r) => r.entity_id !== null)
    .map((r) => {
      const spend = Number(r.spend)
      const leads = Number(r.leads)
      const mql = Number(r.mql)
      const mqlAg = Number(r.mql_agendadas ?? 0)
      const kind = kindOf(r)
      const sub = level === 'campaign' ? undefined : level === 'ad' ? (r.adset_name ?? undefined) : (r.campaign_name ?? undefined)
      return {
        key: String(r.entity_id),
        label: short(r.name),
        full: r.name,
        sub,
        kind,
        spend,
        leads,
        mql,
        agendadas: Number(r.agendadas),
        mqlAg,
        rate: pct(mql, leads),
        cpmql: mql > 0 ? spend / mql : null,
        cpMqlAg: mqlAg > 0 ? spend / mqlAg : null,
        agRate: pct(mqlAg, mql),
        vendas: Number(r.vendas),
        faturamento: Number(r.faturamento),
      }
    })
}

/** Soma cada criativo (código ADxx) em todos os conjuntos/campanhas onde rodou. */
function byCreative(ads: FunnelReportRow[]): Item[] {
  const map = new Map<string, Item>()
  const spendByKind = new Map<string, Record<Kind, number>>()
  for (const r of ads) {
    if (r.entity_id === null) continue
    const code = r.name.match(/^(AD\d+)/i)?.[1]?.toUpperCase() ?? r.name
    const cur = map.get(code) ?? {
      key: code, label: code, full: r.name, kind: kindOf(r), spend: 0, leads: 0, mql: 0, agendadas: 0, mqlAg: 0,
      rate: null, cpmql: null, cpMqlAg: null, agRate: null, vendas: 0, faturamento: 0,
    }
    cur.spend += Number(r.spend)
    cur.leads += Number(r.leads)
    cur.mql += Number(r.mql)
    cur.agendadas += Number(r.agendadas)
    cur.mqlAg += Number(r.mql_agendadas ?? 0)
    cur.vendas += Number(r.vendas)
    cur.faturamento += Number(r.faturamento)
    map.set(code, cur)
    const sk = spendByKind.get(code) ?? { site: 0, form: 0 }
    sk[kindOf(r)] += Number(r.spend)
    spendByKind.set(code, sk)
  }
  return [...map.values()].map((i) => {
    const sk = spendByKind.get(i.key) ?? { site: 0, form: 0 }
    return {
      ...i,
      kind: sk.site >= sk.form ? 'site' : 'form',
      rate: pct(i.mql, i.leads),
      cpmql: i.mql > 0 ? i.spend / i.mql : null,
      cpMqlAg: i.mqlAg > 0 ? i.spend / i.mqlAg : null,
      agRate: pct(i.mqlAg, i.mql),
    }
  })
}

// ---------------------------------------------------------------- peças visuais

function Card({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border bg-card p-4">
      <h3 className="text-sm font-semibold">{title}</h3>
      {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
      <div className="mt-3">{children}</div>
    </section>
  )
}

function Tile({ label, value, hint, swatch }: { label: string; value: string; hint?: string; swatch?: string }) {
  return (
    <div className="rounded-lg border bg-card p-3">
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
        {swatch && <span className="inline-block size-2.5 rounded-sm" style={{ background: swatch }} />}
        {label}
      </div>
      <div className="mt-1 text-lg font-semibold tabular-nums">{value}</div>
      {hint && <div className="mt-0.5 text-xs text-muted-foreground">{hint}</div>}
    </div>
  )
}

function KindLegend() {
  return (
    <div className="mb-2 flex gap-4 text-xs text-muted-foreground">
      {(['site', 'form'] as Kind[]).map((k) => (
        <span key={k} className="inline-flex items-center gap-1.5">
          <span className="inline-block size-2.5 rounded-sm" style={{ background: KIND_COLOR[k] }} />
          {KIND_LABEL[k]}
        </span>
      ))}
    </div>
  )
}

function ItemTooltip({ active, payload }: { active?: boolean; payload?: { payload: Item }[] }) {
  if (!active || !payload?.length) return null
  const i = payload[0].payload
  return (
    <div className="max-w-80 rounded-md border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-md">
      <div className="font-medium">{i.full}</div>
      {i.sub && <div className="text-muted-foreground">{i.sub}</div>}
      <div className="mt-1 grid grid-cols-2 gap-x-4 gap-y-0.5 tabular-nums">
        <span className="text-muted-foreground">Campanha</span><span>{KIND_LABEL[i.kind]}</span>
        <span className="text-muted-foreground">Investido</span><span>{brl(i.spend)}</span>
        <span className="text-muted-foreground">Leads</span><span>{int(i.leads)}</span>
        <span className="text-muted-foreground">MQL</span><span>{int(i.mql)}{i.rate !== null && ` (${formatMetricValue(i.rate, 'percentage')})`}</span>
        <span className="text-muted-foreground">Custo por MQL</span><span>{brl(i.cpmql)}</span>
        <span className="text-muted-foreground">Reuniões</span><span>{int(i.agendadas)}</span>
        <span className="text-muted-foreground">MQL com reunião</span><span>{int(i.mqlAg)}{i.agRate !== null && ` (${formatMetricValue(i.agRate, 'percentage')} dos MQL)`}</span>
        <span className="text-muted-foreground">Custo por MQL c/ reunião</span><span>{brl(i.cpMqlAg)}</span>
        <span className="text-muted-foreground">Vendas</span><span>{int(i.vendas)}</span>
        <span className="text-muted-foreground">Faturamento</span><span>{brl(i.faturamento)}</span>
      </div>
    </div>
  )
}

/** Barras horizontais de um valor por item, cor pelo tipo de campanha, valor escrito na ponta. */
function HBar({ items, value, format }: { items: Item[]; value: (i: Item) => number | null; format: (v: number) => string }) {
  const data = items.map((i) => ({ ...i, v: value(i) ?? 0 }))
  if (data.length === 0) return <p className="py-8 text-center text-sm text-muted-foreground">Sem dados no período</p>
  return (
    <ResponsiveContainer width="100%" height={Math.max(120, data.length * 30 + 20)}>
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: 72, bottom: 0, left: 0 }} barCategoryGap={8}>
        <CartesianGrid horizontal={false} stroke={GRID} strokeDasharray="3 3" />
        <XAxis type="number" hide />
        <YAxis type="category" dataKey="label" width={230} tick={AXIS} tickLine={false} axisLine={false} interval={0} />
        <Tooltip content={<ItemTooltip />} cursor={{ fill: 'var(--muted)', opacity: 0.5 }} />
        <Bar dataKey="v" barSize={16} radius={[0, 4, 4, 0]} isAnimationActive={false}>
          {data.map((d) => (
            <CellFill key={d.key} fill={KIND_COLOR[d.kind]} />
          ))}
          <LabelList dataKey="v" position="right" formatter={(v: number) => format(v)} style={{ fontSize: 11, fill: 'var(--foreground)' }} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

// ---------------------------------------------------------------- dashboard

export function FunilDashboard({
  campaigns,
  adsets,
  ads,
  leads,
}: {
  campaigns: FunnelReportRow[]
  adsets: FunnelReportRow[]
  ads: FunnelReportRow[]
  leads: FunnelLeadRow[]
}) {
  const camp = useMemo(() => toItems(campaigns, 'campaign'), [campaigns])
  const sets = useMemo(() => toItems(adsets, 'adset'), [adsets])
  const adItems = useMemo(() => toItems(ads, 'ad'), [ads])
  const creatives = useMemo(() => byCreative(ads), [ads])

  const totals = useMemo(() => {
    const sum = (k: Kind | null) => {
      const xs = camp.filter((c) => k === null || c.kind === k)
      const spend = xs.reduce((s, c) => s + c.spend, 0)
      const leadsN = xs.reduce((s, c) => s + c.leads, 0)
      const mql = xs.reduce((s, c) => s + c.mql, 0)
      const ag = xs.reduce((s, c) => s + c.agendadas, 0)
      const mqlAg = xs.reduce((s, c) => s + c.mqlAg, 0)
      return {
        spend, leads: leadsN, mql, ag, mqlAg,
        rate: pct(mql, leadsN), cpmql: mql > 0 ? spend / mql : null,
        agRate: pct(mqlAg, mql), cpMqlAg: mqlAg > 0 ? spend / mqlAg : null,
      }
    }
    return { all: sum(null), site: sum('site'), form: sum('form') }
  }, [camp])

  // MQL por mês (pela data de entrada do lead), separado por origem
  const monthly = useMemo(() => {
    const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: ACCOUNT_TIMEZONE, year: 'numeric', month: '2-digit' })
    const label = new Intl.DateTimeFormat('pt-BR', { timeZone: ACCOUNT_TIMEZONE, month: 'short', year: '2-digit' })
    const map = new Map<string, { key: string; mes: string; site: number; form: number; resto: number }>()
    for (const l of leads) {
      if (l.excluded || !l.created_at) continue
      const d = new Date(l.created_at)
      const key = fmt.format(d)
      const row = map.get(key) ?? { key, mes: label.format(d).replace('. de ', '/').replace('.', ''), site: 0, form: 0, resto: 0 }
      if (l.is_mql) row[l.source === 'site' ? 'site' : 'form'] += 1
      else row.resto += 1
      map.set(key, row)
    }
    return [...map.values()].sort((a, b) => a.key.localeCompare(b.key))
  }, [leads])

  // Reuniões agendadas por mês: de leads MQL x de leads não MQL
  const meetingsMonthly = useMemo(() => {
    const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: ACCOUNT_TIMEZONE, year: 'numeric', month: '2-digit' })
    const label = new Intl.DateTimeFormat('pt-BR', { timeZone: ACCOUNT_TIMEZONE, month: 'short', year: '2-digit' })
    const map = new Map<string, { key: string; mes: string; mql: number; naoMql: number }>()
    for (const l of leads) {
      if (l.excluded || !l.created_at || !l.agendada) continue
      const d = new Date(l.created_at)
      const key = fmt.format(d)
      const row = map.get(key) ?? { key, mes: label.format(d).replace('. de ', '/').replace('.', ''), mql: 0, naoMql: 0 }
      if (l.is_mql) row.mql += 1
      else row.naoMql += 1
      map.set(key, row)
    }
    return [...map.values()].sort((a, b) => a.key.localeCompare(b.key))
  }, [leads])

  const MIN_LEADS = 3
  const topAds = [...adItems].filter((i) => i.mql > 0).sort((a, b) => b.mql - a.mql || (a.cpmql ?? 1e9) - (b.cpmql ?? 1e9)).slice(0, 10)
  const cheapAds = [...adItems].filter((i) => i.cpmql !== null && i.leads >= MIN_LEADS).sort((a, b) => (a.cpmql ?? 0) - (b.cpmql ?? 0)).slice(0, 10)
  const topSets = [...sets].filter((i) => i.leads >= MIN_LEADS).sort((a, b) => b.mql - a.mql || (b.rate ?? 0) - (a.rate ?? 0)).slice(0, 10)
  const rateSets = [...sets].filter((i) => i.leads >= MIN_LEADS).sort((a, b) => (b.rate ?? 0) - (a.rate ?? 0)).slice(0, 10)
  const topCreatives = [...creatives].filter((i) => i.leads > 0).sort((a, b) => b.mql - a.mql || (a.cpmql ?? 1e9) - (b.cpmql ?? 1e9)).slice(0, 10)
  const campByMql = [...camp].filter((i) => i.leads > 0).sort((a, b) => b.mql - a.mql)
  const byMqlAg = (xs: Item[]) => [...xs].filter((i) => i.mqlAg > 0).sort((a, b) => b.mqlAg - a.mqlAg || (a.cpMqlAg ?? 1e9) - (b.cpMqlAg ?? 1e9)).slice(0, 10)
  const campMqlAg = byMqlAg(camp)
  const setsMqlAg = byMqlAg(sets)
  const adsMqlAg = byMqlAg(adItems)
  const cheapMqlAg = [...adItems].filter((i) => i.cpMqlAg !== null).sort((a, b) => (a.cpMqlAg ?? 0) - (b.cpMqlAg ?? 0)).slice(0, 10)

  // Leitura automática — mesmas regras de uma análise de gestor, recalculadas para o período
  const insights = useMemo(() => {
    const out: string[] = []
    const avgRate = totals.all.rate ?? 0
    const best = <T,>(xs: T[], score: (x: T) => number) => xs.reduce<T | undefined>((b, x) => (b === undefined || score(x) > score(b) ? x : b), undefined)
    const c1 = best(camp.filter((c) => c.mql > 0), (c) => c.mql)
    if (c1) out.push(`A campanha que mais traz MQL é ${c1.full} (${c1.mql} MQL, ${brl(c1.cpmql)} cada).`)
    const c2 = best(camp.filter((c) => c.cpmql !== null && c.leads >= MIN_LEADS), (c) => -(c.cpmql ?? 0))
    if (c2 && c2 !== c1) out.push(`O MQL mais barato por campanha está em ${c2.full}: ${brl(c2.cpmql)} cada.`)
    const s1 = best(sets.filter((s) => s.leads >= 5), (s) => s.rate ?? 0)
    if (s1) out.push(`Conjunto que mais qualifica: ${s1.full} — ${formatMetricValue(s1.rate, 'percentage')} dos leads viram MQL.`)
    const a1 = topAds[0]
    if (a1) out.push(`Anúncio com mais MQL: ${a1.full} (${a1.mql} MQL, ${a1.agendadas} reunião(ões)).`)
    const a2 = cheapAds[0]
    if (a2 && a2 !== a1) out.push(`Menor custo por MQL entre anúncios com ${MIN_LEADS}+ leads: ${a2.full} — ${brl(a2.cpmql)}.`)
    const waste = [...adItems]
      .filter((a) => a.leads >= 5 && (a.rate ?? 0) < avgRate / 2)
      .sort((a, b) => b.spend - a.spend)[0]
    if (waste)
      out.push(`Atenção: ${waste.full} gastou ${brl(waste.spend)} e só ${formatMetricValue(waste.rate, 'percentage')} dos ${waste.leads} leads viraram MQL (média ${formatMetricValue(avgRate, 'percentage')}).`)
    const t = totals.all
    if (t.ag > 0)
      out.push(`Das ${t.ag} reuniões agendadas, ${t.mqlAg} foram de leads MQL (${formatMetricValue(pct(t.mqlAg, t.ag), 'percentage')}); ${formatMetricValue(t.agRate, 'percentage')} dos MQL agendaram reunião.`)
    const ag1 = adsMqlAg[0]
    if (ag1) out.push(`Anúncio com mais MQL que agendaram reunião: ${ag1.full} (${ag1.mqlAg}, ${brl(ag1.cpMqlAg)} cada).`)
    const m = best(monthly, (x) => x.site + x.form)
    if (m && m.site + m.form > 0) out.push(`Mês com mais MQL: ${m.mes} (${m.site + m.form}).`)
    return out
  }, [camp, sets, adItems, topAds, cheapAds, monthly, totals, adsMqlAg])

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile label="MQL no período" value={int(totals.all.mql)}
          hint={`${formatMetricValue(totals.all.rate, 'percentage')} dos ${int(totals.all.leads)} leads · ${brl(totals.all.cpmql)} cada`} />
        <Tile label="MQL do Site" swatch={C_SITE} value={int(totals.site.mql)}
          hint={`${formatMetricValue(totals.site.rate, 'percentage')} dos leads · ${brl(totals.site.cpmql)} cada`} />
        <Tile label="MQL do Formulário" swatch={C_FORM} value={int(totals.form.mql)}
          hint={`${formatMetricValue(totals.form.rate, 'percentage')} dos leads · ${brl(totals.form.cpmql)} cada`} />
        <Tile label="Anúncio com MQL mais barato" value={cheapAds[0] ? brl(cheapAds[0].cpmql) : '—'}
          hint={cheapAds[0] ? short(cheapAds[0].full, 48) : `nenhum com ${MIN_LEADS}+ leads e MQL`} />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile label="MQL que agendaram reunião" swatch={C_MQL_AG} value={int(totals.all.mqlAg)}
          hint={`${formatMetricValue(totals.all.agRate, 'percentage')} dos ${int(totals.all.mql)} MQL`} />
        <Tile label="Custo por MQL com reunião" value={brl(totals.all.cpMqlAg)}
          hint={`Site ${brl(totals.site.cpMqlAg)} · Formulário ${brl(totals.form.cpMqlAg)}`} />
        <Tile label="Reuniões de leads MQL" value={`${int(totals.all.mqlAg)} de ${int(totals.all.ag)}`}
          hint={`${formatMetricValue(pct(totals.all.mqlAg, totals.all.ag), 'percentage')} das reuniões agendadas`} />
        <Tile label="Reuniões de leads não MQL" swatch={C_REST} value={int(totals.all.ag - totals.all.mqlAg)}
          hint="agendaram mesmo sem o perfil de MQL" />
      </div>

      {insights.length > 0 && (
        <Card title="Leitura automática" hint="Recalculada para o período selecionado">
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {insights.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </Card>
      )}

      <Card title="Leads e MQL por mês" hint="Pela data de entrada do lead">
        {monthly.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">Sem leads no período</p>
        ) : (
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={monthly} margin={{ top: 8, right: 8, bottom: 0, left: -16 }} barCategoryGap="30%">
              <CartesianGrid vertical={false} stroke={GRID} strokeDasharray="3 3" />
              <XAxis dataKey="mes" tick={AXIS} tickLine={false} axisLine={{ stroke: GRID }} />
              <YAxis allowDecimals={false} tick={AXIS} tickLine={false} axisLine={false} />
              <Tooltip
                cursor={{ fill: 'var(--muted)', opacity: 0.5 }}
                contentStyle={{ fontSize: 12, borderRadius: 6, background: 'var(--popover)', borderColor: 'var(--border)', color: 'var(--popover-foreground)' }}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="site" name="MQL Site" stackId="m" fill={C_SITE} isAnimationActive={false} />
              <Bar dataKey="form" name="MQL Formulário" stackId="m" fill={C_FORM} isAnimationActive={false} />
              <Bar dataKey="resto" name="Leads não MQL" stackId="m" fill={C_REST} radius={[4, 4, 0, 0]} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </Card>

      <Card title="Reuniões agendadas por mês" hint="Pela data de entrada do lead · de leads MQL x de leads não MQL">
        {meetingsMonthly.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">Nenhuma reunião no período</p>
        ) : (
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={meetingsMonthly} margin={{ top: 8, right: 8, bottom: 0, left: -16 }} barCategoryGap="30%">
              <CartesianGrid vertical={false} stroke={GRID} strokeDasharray="3 3" />
              <XAxis dataKey="mes" tick={AXIS} tickLine={false} axisLine={{ stroke: GRID }} />
              <YAxis allowDecimals={false} tick={AXIS} tickLine={false} axisLine={false} />
              <Tooltip
                cursor={{ fill: 'var(--muted)', opacity: 0.5 }}
                contentStyle={{ fontSize: 12, borderRadius: 6, background: 'var(--popover)', borderColor: 'var(--border)', color: 'var(--popover-foreground)' }}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="mql" name="De leads MQL" stackId="r" fill={C_MQL_AG} isAnimationActive={false}>
                <LabelList dataKey="mql" position="center" formatter={(v: number) => (v > 0 ? v : '')} style={{ fontSize: 11, fill: 'var(--foreground)' }} />
              </Bar>
              <Bar dataKey="naoMql" name="De leads não MQL" stackId="r" fill={C_REST} radius={[4, 4, 0, 0]} isAnimationActive={false}>
                <LabelList dataKey="naoMql" position="center" formatter={(v: number) => (v > 0 ? v : '')} style={{ fontSize: 11, fill: 'var(--foreground)' }} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </Card>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card title="MQL que agendaram reunião por campanha">
          <KindLegend />
          <HBar items={campMqlAg} value={(i) => i.mqlAg} format={(v) => `${int(v)} MQL c/ reunião`} />
        </Card>
        <Card title="MQL que agendaram reunião por conjunto">
          <KindLegend />
          <HBar items={setsMqlAg} value={(i) => i.mqlAg} format={(v) => `${int(v)} MQL c/ reunião`} />
        </Card>
        <Card title="Anúncios com mais MQL que agendaram reunião" hint="Cada versão no seu conjunto">
          <KindLegend />
          <HBar items={adsMqlAg} value={(i) => i.mqlAg} format={(v) => `${int(v)} MQL c/ reunião`} />
        </Card>
        <Card title="Custo por MQL com reunião, por anúncio" hint="Investimento ÷ MQL que agendaram · quanto menor, melhor">
          <KindLegend />
          <HBar items={cheapMqlAg} value={(i) => i.cpMqlAg} format={brl} />
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card title="MQL por campanha">
          <KindLegend />
          <HBar items={campByMql} value={(i) => i.mql} format={(v) => `${int(v)} MQL`} />
        </Card>
        <Card title="Custo por MQL por campanha" hint="Quanto menor, melhor">
          <KindLegend />
          <HBar items={[...campByMql].filter((i) => i.cpmql !== null).sort((a, b) => (a.cpmql ?? 0) - (b.cpmql ?? 0))} value={(i) => i.cpmql} format={brl} />
        </Card>
        <Card title="Conjuntos que mais trazem MQL" hint={`Conjuntos com ${MIN_LEADS}+ leads`}>
          <KindLegend />
          <HBar items={topSets} value={(i) => i.mql} format={(v) => `${int(v)} MQL`} />
        </Card>
        <Card title="Taxa de MQL por conjunto" hint={`% dos leads que viram MQL · conjuntos com ${MIN_LEADS}+ leads`}>
          <KindLegend />
          <HBar items={rateSets} value={(i) => i.rate} format={(v) => formatMetricValue(v, 'percentage')} />
        </Card>
        <Card title="Anúncios que mais trazem MQL" hint="Cada versão no seu conjunto">
          <KindLegend />
          <HBar items={topAds} value={(i) => i.mql} format={(v) => `${int(v)} MQL`} />
        </Card>
        <Card title="Custo por MQL por anúncio" hint={`Anúncios com ${MIN_LEADS}+ leads · quanto menor, melhor`}>
          <KindLegend />
          <HBar items={cheapAds} value={(i) => i.cpmql} format={brl} />
        </Card>
      </div>

      <Card title="Criativos — somando todos os conjuntos e campanhas" hint="Agrupado pelo código do anúncio (AD01, AD03…); cor = campanha onde mais rodou">
        <HBar items={topCreatives} value={(i) => i.mql} format={(v) => `${int(v)} MQL`} />
      </Card>
    </div>
  )
}

// ---------------------------------------------------------------- vendas

const dayFmt = new Intl.DateTimeFormat('pt-BR', { timeZone: ACCOUNT_TIMEZONE, day: '2-digit', month: '2-digit', year: 'numeric' })
const daysBetween = (a: string, b: string) => Math.max(0, Math.round((new Date(b).getTime() - new Date(a).getTime()) / 86400000))
const placement = (t: string | null) => (t && !/^\d+$/.test(t) ? t.replace(/_/g, ' ') : 'Não informado')

/** Análise das vendas: de qual campanha, conjunto, anúncio, criativo e posicionamento vieram os leads que fecharam. */
export function FunilVendas({
  campaigns,
  adsets,
  ads,
  leads,
}: {
  campaigns: FunnelReportRow[]
  adsets: FunnelReportRow[]
  ads: FunnelReportRow[]
  leads: FunnelLeadRow[]
}) {
  const camp = useMemo(() => toItems(campaigns, 'campaign'), [campaigns])
  const sets = useMemo(() => toItems(adsets, 'adset'), [adsets])
  const adItems = useMemo(() => toItems(ads, 'ad'), [ads])
  const creatives = useMemo(() => byCreative(ads), [ads])
  const sold = useMemo(
    () => leads.filter((l) => l.venda && !l.excluded).sort((a, b) => (b.venda_at ?? '').localeCompare(a.venda_at ?? '')),
    [leads],
  )

  const spend = camp.reduce((s, c) => s + c.spend, 0)
  const fat = sold.reduce((s, l) => s + Number(l.venda_valor ?? 0), 0)
  const withValue = sold.filter((l) => l.venda_valor != null).length
  const soldMql = sold.filter((l) => l.is_mql).length
  const days = sold.filter((l) => l.created_at && l.venda_at).map((l) => daysBetween(l.created_at!, l.venda_at!))
  const avgDays = days.length ? days.reduce((a, b) => a + b, 0) / days.length : null
  const noAd = sold.filter((l) => !l.ad_name).length

  const top = (xs: Item[]) => [...xs].filter((i) => i.vendas > 0).sort((a, b) => b.faturamento - a.faturamento || b.vendas - a.vendas)
  const campSold = top(camp)
  const setsSold = top(sets)
  const adsSold = top(adItems)
  const creativesSold = top(creatives)

  const placements = useMemo(() => {
    const map = new Map<string, { nome: string; vendas: number; fat: number }>()
    for (const l of sold) {
      const k = placement(l.utm_term)
      const row = map.get(k) ?? { nome: k, vendas: 0, fat: 0 }
      row.vendas += 1
      row.fat += Number(l.venda_valor ?? 0)
      map.set(k, row)
    }
    return [...map.values()].sort((a, b) => b.vendas - a.vendas || b.fat - a.fat)
  }, [sold])

  const insights = useMemo(() => {
    const out: string[] = []
    if (sold.length === 0) return out
    const c = campSold[0]
    if (c) out.push(`${c.vendas} de ${sold.length} vendas vieram da campanha ${c.full} (${brl(c.faturamento)}).`)
    const cr = creativesSold[0]
    if (cr) out.push(`Criativo que mais vendeu: ${cr.label} — ${cr.vendas} venda(s), ${brl(cr.faturamento)} em ${brl(cr.spend)} investidos em todos os conjuntos.`)
    const a = adsSold[0]
    if (a) out.push(`Anúncio (versão) com mais vendas: ${a.full}${a.sub ? ` em ${a.sub}` : ''} — ${a.vendas} venda(s).`)
    const p = placements[0]
    if (p && p.nome !== 'Não informado') out.push(`Posicionamento que mais vendeu: ${p.nome} (${p.vendas} de ${sold.length}).`)
    out.push(`${soldMql} das ${sold.length} vendas eram de leads MQL; ${sold.length - soldMql} vieram de leads fora do perfil de MQL.`)
    if (avgDays !== null) out.push(`Do lead à venda leva em média ${formatMetricValue(avgDays, 'decimal')} dia(s).`)
    if (noAd > 0) out.push(`${noAd} venda(s) sem anúncio identificado (lead sem UTM) — não entram nos gráficos por anúncio.`)
    return out
  }, [sold, campSold, creativesSold, adsSold, placements, soldMql, avgDays, noAd])

  if (sold.length === 0) {
    return <p className="rounded-lg border bg-card py-10 text-center text-sm text-muted-foreground">Nenhuma venda de leads que entraram neste período.</p>
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
        <Tile label="Vendas" value={int(sold.length)} hint={`${soldMql} de leads MQL`} />
        <Tile label="Faturamento" value={brl(fat)} hint={withValue < sold.length ? `${sold.length - withValue} venda(s) sem valor` : undefined} />
        <Tile label="ROAS" value={spend > 0 ? `${formatMetricValue(fat / spend, 'decimal')}×` : '—'} hint={`sobre ${brl(spend)} investidos`} />
        <Tile label="Custo por venda" value={brl(sold.length ? spend / sold.length : null)} />
        <Tile label="Ticket médio" value={brl(withValue ? fat / withValue : null)} />
        <Tile label="Tempo até a venda" value={avgDays === null ? '—' : `${formatMetricValue(avgDays, 'decimal')} dias`} hint="média, da entrada do lead" />
      </div>

      <Card title="Leitura das vendas" hint="Recalculada para o período selecionado">
        <ul className="list-disc space-y-1 pl-5 text-sm">
          {insights.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </Card>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card title="Faturamento por campanha">
          <KindLegend />
          <HBar items={campSold} value={(i) => i.faturamento} format={brl} />
        </Card>
        <Card title="Vendas por conjunto de anúncios">
          <KindLegend />
          <HBar items={setsSold} value={(i) => i.vendas} format={(v) => `${int(v)} venda(s)`} />
        </Card>
        <Card title="Vendas por anúncio" hint="Cada versão no seu conjunto">
          <KindLegend />
          <HBar items={adsSold} value={(i) => i.vendas} format={(v) => `${int(v)} venda(s)`} />
        </Card>
        <Card title="Faturamento por criativo" hint="Código do anúncio somando todos os conjuntos e campanhas">
          <KindLegend />
          <HBar items={creativesSold} value={(i) => i.faturamento} format={brl} />
        </Card>
      </div>

      <Card title="Posicionamento das vendas" hint="Onde o lead viu o anúncio (utm_term)">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-xs text-muted-foreground">
              <th className="py-1 text-left font-medium">Posicionamento</th>
              <th className="py-1 text-right font-medium">Vendas</th>
              <th className="py-1 text-right font-medium">Faturamento</th>
            </tr>
          </thead>
          <tbody>
            {placements.map((p) => (
              <tr key={p.nome} className="border-t">
                <td className="py-1.5">{p.nome}</td>
                <td className="py-1.5 text-right tabular-nums">{int(p.vendas)}</td>
                <td className="py-1.5 text-right tabular-nums">{brl(p.fat)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Card title="Leads que fecharam venda">
        <div className="overflow-x-auto">
          <table className="w-max min-w-full text-sm">
            <thead>
              <tr className="text-xs text-muted-foreground">
                {['Lead', 'Entrou', 'Vendeu', 'Dias', 'Valor', 'Origem', 'MQL', 'Campanha', 'Conjunto', 'Anúncio', 'Posicionamento', 'Etapa'].map((h) => (
                  <th key={h} className="whitespace-nowrap px-2 py-1 text-left font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sold.map((l) => (
                <tr key={l.id} className="border-t">
                  <td className="max-w-48 truncate px-2 py-1.5 font-medium" title={l.name ?? ''}>{l.name ?? '—'}</td>
                  <td className="whitespace-nowrap px-2 py-1.5 tabular-nums">{l.created_at ? dayFmt.format(new Date(l.created_at)) : '—'}</td>
                  <td className="whitespace-nowrap px-2 py-1.5 tabular-nums">{l.venda_at ? dayFmt.format(new Date(l.venda_at)) : '—'}</td>
                  <td className="px-2 py-1.5 text-right tabular-nums">{l.created_at && l.venda_at ? daysBetween(l.created_at, l.venda_at) : '—'}</td>
                  <td className="whitespace-nowrap px-2 py-1.5 text-right tabular-nums">{brl(l.venda_valor)}</td>
                  <td className="px-2 py-1.5">{l.source === 'site' ? 'Site' : 'Formulário'}</td>
                  <td className="px-2 py-1.5">{l.is_mql === null ? '—' : l.is_mql ? 'Sim' : 'Não'}</td>
                  <td className="max-w-56 truncate px-2 py-1.5" title={l.campaign_name ?? ''}>{l.campaign_name ?? 'Sem anúncio identificado'}</td>
                  <td className="max-w-56 truncate px-2 py-1.5" title={l.adset_name ?? ''}>{l.adset_name ?? '—'}</td>
                  <td className="max-w-64 truncate px-2 py-1.5" title={l.ad_name ?? ''}>{l.ad_name ?? '—'}</td>
                  <td className="whitespace-nowrap px-2 py-1.5">{placement(l.utm_term)}</td>
                  <td className="whitespace-nowrap px-2 py-1.5">{l.crm_stage_label ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
