import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getGbpSearchKeywords } from '@/lib/api'
import type { GbpSearchKeywordRow } from '@/types'
import { keywordsOverview, type KeywordRow } from '@/lib/relatorio/palavras'
import { parseImpressions } from '@/lib/relatorio/formulas'

const TREND_LABEL: Record<string, string> = { crescimento: 'Em crescimento', declinio: 'Em declínio', estavel: 'Estável' }
const fmt = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1).replace('.', ',')}K` : String(n))
const monthLabel = (m: string) => `${m.slice(5, 7)}/${m.slice(0, 4)}`

export function PalavrasModulo({ locationId, data }: { locationId: number; data?: GbpSearchKeywordRow[] }) {
  const q = useQuery({ queryKey: ['gbp-search-keywords', locationId], queryFn: () => getGbpSearchKeywords(locationId), enabled: !data && locationId > 0 })
  const source = data ?? q.data
  const rows: KeywordRow[] = useMemo(
    () => (source ?? []).map((r) => ({ keyword: r.keyword, month: r.month, impressions: parseImpressions(String(r.impressions ?? 0)).value })),
    [source],
  )
  const o = useMemo(() => keywordsOverview(rows), [rows])
  const maxTop = Math.max(1, ...o.top10.map((k) => k.total))
  const maxMonth = Math.max(1, ...o.perMonth.map((m) => m.searches))

  if (q.isLoading) return <p className="text-sm text-muted-foreground">Carregando palavras-chave…</p>
  if (rows.length === 0) return (
    <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
      O Google ainda não devolveu palavras-chave para este local. Isso acontece com perfis de pouco volume de buscas. Quando houver dados, este módulo é preenchido automaticamente.
    </p>
  )

  return (
    <div className="space-y-6">
      <p className="text-xs text-muted-foreground">
        Impressões mensais por palavra-chave, do Google. Valores como "&lt;15" aparecem como faixa abaixo desse limite.
      </p>
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border bg-card p-3"><div className="text-lg font-semibold tabular-nums">{o.uniqueKeywords}</div><div className="text-xs text-muted-foreground">Total de palavras-chave</div></div>
        <div className="rounded-lg border bg-card p-3"><div className="text-lg font-semibold tabular-nums">{fmt(o.totalSearches)}</div><div className="text-xs text-muted-foreground">Total de buscas</div></div>
        <div className="rounded-lg border bg-card p-3"><div className="text-lg font-semibold tabular-nums">{o.averagePerKeyword.toString().replace('.', ',')}</div><div className="text-xs text-muted-foreground">Média de buscas por palavra</div></div>
        <div className="rounded-lg border bg-card p-3"><div className="text-lg font-semibold tabular-nums">{o.peakMonth ? monthLabel(o.peakMonth.month) : '—'}</div><div className="text-xs text-muted-foreground">Mês de pico ({o.peakMonth?.keywords ?? 0} palavras)</div></div>
      </section>

      <section className="space-y-2 rounded-lg border bg-card p-4">
        <h3 className="text-sm font-semibold">Top 10 palavras-chave</h3>
        {o.top10.map((k, i) => (
          <div key={k.keyword} className="grid grid-cols-[2rem_1fr_6rem] items-center gap-3 text-sm">
            <span className="text-xs text-muted-foreground">#{i + 1}</span>
            <div>
              <div className="flex flex-wrap items-center gap-2"><span className="font-medium">{k.keyword}</span>{k.trend && <span className="text-[11px] text-muted-foreground">{TREND_LABEL[k.trend]}</span>}{k.isNew && <span className="rounded bg-emerald-100 px-1.5 text-[11px] text-emerald-800">Nova</span>}</div>
              <div className="h-2 rounded bg-muted"><div className="h-2 rounded bg-emerald-500" style={{ width: `${Math.round((k.total / maxTop) * 100)}%` }} /></div>
              <div className="text-[11px] text-muted-foreground">{k.activeMonths} meses ativos · pico {fmt(k.peak.value)} em {monthLabel(k.peak.month)} · {monthLabel(k.first)} → {monthLabel(k.last)}</div>
            </div>
            <span className="text-right tabular-nums text-muted-foreground">{fmt(k.total)}</span>
          </div>
        ))}
      </section>

      <section className="space-y-2 rounded-lg border bg-card p-4">
        <h3 className="text-sm font-semibold">Evolução mensal de buscas</h3>
        <div className="flex h-32 items-end gap-1 pt-4">
          {o.perMonth.map((m) => (
            <div key={m.month} className="flex min-w-0 flex-1 flex-col items-center gap-1">
              <span className="text-[10px] tabular-nums text-muted-foreground">{fmt(m.searches)}</span>
              <div className="flex h-20 w-6 items-end"><div className="w-full rounded-t bg-emerald-500" style={{ height: `${Math.max(2, Math.round((m.searches / maxMonth) * 80))}px` }} /></div>
              <span className="text-[10px] text-muted-foreground">{monthLabel(m.month)}</span>
              <span className="text-[10px] text-muted-foreground">{m.keywords} palavras</span>
            </div>
          ))}
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <div className="rounded-lg border bg-card p-4">
          <h3 className="text-sm font-semibold">Palavras emergentes</h3>
          <p className="text-xs text-muted-foreground">Aparecem só nos últimos 3 meses.</p>
          <ul className="mt-2 space-y-1 text-sm">{o.emerging.length ? o.emerging.map((k) => <li key={k}>{k}</li>) : <li className="text-muted-foreground">Nenhuma</li>}</ul>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <h3 className="text-sm font-semibold">Palavras que desapareceram</h3>
          <p className="text-xs text-muted-foreground">Apareciam antes e não aparecem nos últimos 3 meses.</p>
          <ul className="mt-2 space-y-1 text-sm">{o.disappeared.length ? o.disappeared.map((k) => <li key={k}>{k}</li>) : <li className="text-muted-foreground">Nenhuma</li>}</ul>
        </div>
      </section>

      <section className="rounded-lg border bg-card p-4 text-sm">
        <h3 className="text-sm font-semibold">Índice de volatilidade</h3>
        <p className="mt-1">{o.volatility.toString().replace('.', ',')}%</p>
        <p className="text-xs text-muted-foreground">(palavras emergentes + desaparecidas) ÷ total de palavras × 100.</p>
      </section>
    </div>
  )
}
