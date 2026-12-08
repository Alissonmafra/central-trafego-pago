import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { AppShell } from '@/components/layout/AppShell'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { ArrowLeft, ChevronDown, ChevronUp, Download, Maximize2, Printer, Settings2 } from 'lucide-react'
import { getGbpChecklistLocations, getGbpSearchKeywords } from '@/lib/api'
import {
  applyKeywordFilters,
  buildKeywordTable,
  buildKeywordsCsv,
  changeVsPrevious,
  effectiveValue,
  rowTotalForMonths,
  type KeywordFilters,
  type KeywordRow,
} from '@/lib/gbp/keywords'
import { MultiLineChart } from '@/components/gbp-check/MultiLineChart'

const monthLabel = (m: string) => new Date(m + 'T00:00:00').toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' })
const monthLabelLong = (m: string) => new Date(m + 'T00:00:00').toLocaleDateString('pt-BR', { month: '2-digit', year: 'numeric' })
const PAGE_SIZES = [10, 25, 50, 100]
const LINE_COLORS = ['#00AA66', '#0099EE', '#FFB800', '#D33D44', '#7C3AED', '#F07917', '#357ABD', '#38A169', '#A11EEA', '#4A5568']

type SortKey = 'keyword' | 'total' | 'change' | string
type SortDir = 'asc' | 'desc'

export default function GbpMetricasPalavras() {
  const locations = useQuery({ queryKey: ['gbp-checklist-locations'], queryFn: getGbpChecklistLocations })
  const [clientId, setClientId] = useState<number | null>(null)
  const [filter, setFilter] = useState('')
  const [compare, setCompare] = useState<string[]>([])
  const [startMonth, setStartMonth] = useState<string | null>(null)
  const [endMonth, setEndMonth] = useState<string | null>(null)
  const [page, setPage] = useState(0)
  const [pageSize, setPageSize] = useState(10)
  const [sort, setSort] = useState<{ key: SortKey; dir: SortDir }>({ key: 'total', dir: 'desc' })
  const [optionsOpen, setOptionsOpen] = useState(false)
  const [maximized, setMaximized] = useState(false)
  const [filters, setFilters] = useState<KeywordFilters>({})
  const id = clientId ?? locations.data?.[0]?.id ?? null
  const keywords = useQuery({ queryKey: ['gbp-search-keywords', id], queryFn: () => getGbpSearchKeywords(id!), enabled: id !== null })

  const table = useMemo(() => buildKeywordTable(keywords.data ?? []), [keywords.data])
  const last12 = table.months.slice(0, 12) // do mais recente para o mais antigo
  const periodOptions = [...last12].reverse() // do mais antigo para o mais recente, pra selects naturais

  const rangeStart = startMonth && last12.includes(startMonth) ? startMonth : last12[Math.min(5, last12.length - 1)] ?? null
  const rangeEnd = endMonth && last12.includes(endMonth) ? endMonth : last12[0] ?? null
  const months = table.months.filter((m) => rangeStart && rangeEnd && m >= rangeStart && m <= rangeEnd)

  const todayMonth = new Date().toISOString().slice(0, 7) + '-01'
  const staleBanner = table.months[0] && table.months[0] < todayMonth
    ? `O Google ainda não disponibilizou as palavras-chave de ${monthLabelLong(todayMonth)}. Os dados vão até ${monthLabelLong(table.months[0])}.`
    : null

  const searched = table.rows.filter((r) => !filter.trim() || r.keyword.toLowerCase().includes(filter.trim().toLowerCase()))
  const filtered = useMemo(() => applyKeywordFilters(searched, months, filters), [searched, months, filters])

  const withTotals = useMemo(
    () => filtered.map((r) => ({ row: r, total: rowTotalForMonths(r, months), change: changeVsPrevious(r, months) })),
    [filtered, months],
  )
  const sorted = useMemo(() => {
    const list = [...withTotals]
    const dir = sort.dir === 'asc' ? 1 : -1
    list.sort((a, b) => {
      if (sort.key === 'keyword') return dir * a.row.keyword.localeCompare(b.row.keyword, 'pt-BR')
      if (sort.key === 'total') return dir * (a.total - b.total)
      if (sort.key === 'change') return dir * ((a.change ?? -Infinity) - (b.change ?? -Infinity))
      const av = effectiveValue(a.row.byMonth[sort.key]) ?? -Infinity
      const bv = effectiveValue(b.row.byMonth[sort.key]) ?? -Infinity
      return dir * (av - bv)
    })
    return list
  }, [withTotals, sort])

  const pageCount = Math.max(1, Math.ceil(sorted.length / pageSize))
  const pageRows = sorted.slice(page * pageSize, page * pageSize + pageSize)

  const toggle = (k: string) => setCompare((prev) => (prev.includes(k) ? prev.filter((x) => x !== k) : prev.length >= 10 ? prev : [...prev, k]))
  const compared: KeywordRow[] = table.rows.filter((r) => compare.includes(r.keyword))
  const chartSeries = compared.map((r, i) => ({
    key: r.keyword,
    label: r.keyword,
    color: LINE_COLORS[i % LINE_COLORS.length],
    values: months.map((m) => effectiveValue(r.byMonth[m])),
  }))

  const sortIcon = (key: SortKey) => (sort.key !== key ? null : sort.dir === 'asc' ? <ChevronUp className="inline size-3" aria-hidden /> : <ChevronDown className="inline size-3" aria-hidden />)
  const toggleSort = (key: SortKey) => setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'desc' }))

  const csvExport = () => {
    const csv = buildKeywordsCsv(filtered, months, monthLabel)
    const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = 'palavras-chave.csv'
    a.click()
    URL.revokeObjectURL(a.href)
  }

  return (
    <AppShell title="Palavras-chave" subtitle="Buscas que levaram ao perfil, por mês">
      <Link to="/gbp" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Google Meu Negócio
      </Link>

      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-end gap-3">
          <label className="space-y-1 text-sm">
            <span className="font-medium">Cliente</span>
            <select className="h-9 w-72 rounded-md border bg-background px-2" value={id ?? ''} onChange={(e) => { setClientId(Number(e.target.value)); setCompare([]); setPage(0) }}>
              {(locations.data ?? []).map((l) => <option key={l.id} value={l.id}>{l.title}</option>)}
            </select>
          </label>
          <label className="space-y-1 text-sm">
            <span className="font-medium">Buscar palavra-chave</span>
            <input className="h-9 w-56 rounded-md border bg-background px-2" value={filter} onChange={(e) => { setFilter(e.target.value); setPage(0) }} />
          </label>
        </div>
        {table.rows.length > 0 && (
          <div className="flex gap-2 print:hidden">
            <Button size="sm" variant="outline" onClick={() => window.print()}>
              <Printer className="size-3.5" aria-hidden /> Baixar PDF
            </Button>
            <Button size="sm" variant="outline" onClick={csvExport}>
              <Download className="size-3.5" aria-hidden /> Baixar CSV
            </Button>
          </div>
        )}
      </div>

      {keywords.isLoading && <Skeleton className="h-64 w-full" />}
      {!keywords.isLoading && table.rows.length === 0 && <p className="py-12 text-center text-sm text-muted-foreground">Ainda não há dados de palavras-chave para este cliente.</p>}

      {table.rows.length > 0 && (
        <>
          {staleBanner && (
            <div role="status" className="mb-4 rounded-md border border-pink-300 bg-pink-50 p-3 text-sm text-pink-900 dark:border-pink-800 dark:bg-pink-950/40 dark:text-pink-200">
              {staleBanner}
            </div>
          )}

          <section className="mb-6 space-y-3 rounded-lg border bg-card p-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="flex flex-wrap items-end gap-3">
                <label className="space-y-1 text-sm">
                  <span className="font-medium">Início</span>
                  <select className="h-9 rounded-md border bg-background px-2" value={rangeStart ?? ''} onChange={(e) => setStartMonth(e.target.value)}>
                    {periodOptions.map((m) => <option key={m} value={m} disabled={!!rangeEnd && m > rangeEnd}>{monthLabel(m)}</option>)}
                  </select>
                </label>
                <label className="space-y-1 text-sm">
                  <span className="font-medium">Fim</span>
                  <select className="h-9 rounded-md border bg-background px-2" value={rangeEnd ?? ''} onChange={(e) => setEndMonth(e.target.value)}>
                    {periodOptions.map((m) => <option key={m} value={m} disabled={!!rangeStart && m < rangeStart}>{monthLabel(m)}</option>)}
                  </select>
                </label>
              </div>
              <div className="flex gap-2 print:hidden">
                <Button size="sm" variant="outline" onClick={() => setMaximized(true)} disabled={chartSeries.length === 0}>
                  <Maximize2 className="size-3.5" aria-hidden /> Maximizar
                </Button>
                <Button size="sm" variant="outline" onClick={() => setOptionsOpen(true)}>
                  <Settings2 className="size-3.5" aria-hidden /> Opções <ChevronDown className="size-3.5" aria-hidden />
                </Button>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">Selecione entre 2 e 10 palavras-chave na tabela abaixo para comparar.</p>
            <MultiLineChart labels={months.map(monthLabel)} series={chartSeries} />
          </section>

          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">{sorted.length} palavra(s)-chave</p>
            <label className="text-xs text-muted-foreground">
              Exibir{' '}
              <select className="h-7 rounded border bg-background px-1" value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(0) }}>
                {PAGE_SIZES.map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
          </div>

          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-left text-xs text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 font-medium">Comparar</th>
                  <th className="cursor-pointer px-3 py-2 font-medium" onClick={() => toggleSort('keyword')}>Palavra {sortIcon('keyword')}</th>
                  {months.map((m) => (
                    <th key={m} className="cursor-pointer px-3 py-2 text-right font-medium" onClick={() => toggleSort(m)}>{monthLabel(m)} {sortIcon(m)}</th>
                  ))}
                  <th className="cursor-pointer px-3 py-2 text-right font-medium" onClick={() => toggleSort('total')}>Total {sortIcon('total')}</th>
                  <th className="cursor-pointer px-3 py-2 text-right font-medium" onClick={() => toggleSort('change')}>Variação {sortIcon('change')}</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map(({ row: r, total, change }) => (
                  <tr key={r.keyword} className="border-t">
                    <td className="px-3 py-2"><input type="checkbox" checked={compare.includes(r.keyword)} onChange={() => toggle(r.keyword)} aria-label={`Comparar ${r.keyword}`} /></td>
                    <td className="px-3 py-2">{r.keyword}</td>
                    {months.map((m) => {
                      const cell = r.byMonth[m]
                      return <td key={m} className="px-3 py-2 text-right tabular-nums">{cell == null ? '-' : cell.below ? '<15' : cell.value}</td>
                    })}
                    <td className="px-3 py-2 text-right font-medium tabular-nums">{total}</td>
                    <td
                      className="px-3 py-2 text-right tabular-nums"
                      style={change == null ? undefined : { background: change >= 0 ? 'rgba(0,170,102,.12)' : 'rgba(211,61,68,.12)' }}
                    >
                      <span className={change == null ? 'text-muted-foreground' : change >= 0 ? 'text-emerald-700' : 'text-red-600'}>
                        {change == null ? '—' : `${change > 0 ? '+' : ''}${change.toString().replace('.', ',')}%`}
                      </span>
                    </td>
                  </tr>
                ))}
                {pageRows.length === 0 && (
                  <tr><td colSpan={months.length + 4} className="px-3 py-6 text-center text-muted-foreground">Nenhuma palavra-chave com os filtros atuais.</td></tr>
                )}
              </tbody>
            </table>
          </div>
          {pageCount > 1 && (
            <div className="mt-2 flex items-center justify-end gap-2 text-sm">
              <Button size="sm" variant="outline" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>Anterior</Button>
              <span className="tabular-nums text-muted-foreground">{page + 1} de {pageCount}</span>
              <Button size="sm" variant="outline" disabled={page + 1 >= pageCount} onClick={() => setPage((p) => p + 1)}>Próxima</Button>
            </div>
          )}
        </>
      )}

      <Dialog open={maximized} onOpenChange={setMaximized}>
        <DialogContent className="max-w-4xl">
          <DialogHeader><DialogTitle>Comparação de palavras-chave</DialogTitle></DialogHeader>
          <MultiLineChart labels={months.map(monthLabel)} series={chartSeries} />
        </DialogContent>
      </Dialog>

      <Dialog open={optionsOpen} onOpenChange={setOptionsOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Opções</DialogTitle></DialogHeader>
          <div className="space-y-4 text-sm">
            <label className="flex items-center justify-between gap-3">
              <span>Ignorar palavras com dados insuficientes (só "&lt;15")</span>
              <input type="checkbox" checked={!!filters.ignoreInsufficient} onChange={(e) => setFilters((f) => ({ ...f, ignoreInsufficient: e.target.checked }))} />
            </label>
            {([
              ['newMonths', 'Palavras novas, nos últimos'] as const,
              ['lostMonths', 'Palavras perdidas, há'] as const,
              ['growthMonths', 'Crescimento consecutivo nos últimos'] as const,
              ['declineMonths', 'Queda consecutiva nos últimos'] as const,
            ]).map(([key, label]) => (
              <label key={key} className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2">
                  <input type="checkbox" checked={filters[key] != null} onChange={(e) => setFilters((f) => ({ ...f, [key]: e.target.checked ? 3 : null }))} />
                  {label}
                </span>
                <span className="flex items-center gap-1 text-muted-foreground">
                  <input
                    type="number"
                    min={1}
                    max={12}
                    className="h-8 w-14 rounded border bg-background px-1 text-right"
                    value={filters[key] ?? 3}
                    disabled={filters[key] == null}
                    onChange={(e) => setFilters((f) => ({ ...f, [key]: Number(e.target.value) || 3 }))}
                  />
                  meses
                </span>
              </label>
            ))}
            <Button size="sm" variant="ghost" onClick={() => setFilters({})}>Limpar opções</Button>
          </div>
        </DialogContent>
      </Dialog>
    </AppShell>
  )
}
