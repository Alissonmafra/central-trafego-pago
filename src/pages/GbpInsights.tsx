import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AppShell } from '@/components/layout/AppShell'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { ArrowLeft, ChevronDown, Download, RefreshCw, Scale, Trash2 } from 'lucide-react'
import { PeriodComparisonModal } from '@/components/gbp/PeriodComparisonModal'
import { InsightsBody } from '@/components/gbp/InsightsBody'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import {
  createGbpInsightNote,
  deleteGbpInsightNote,
  downloadGbpInsightsPdf,
  getGbpChecklistLocations,
  getGbpDailyMetrics,
  getGbpInsightNotes,
  getGbpMetricsAvailablePeriod,
  syncGbpMetrics,
} from '@/lib/api'
import { buildInsightsCsv, type MetricAggregation } from '@/lib/gbp/insights'

const SHORTCUTS = [7, 30, 90, 180, 365]
const iso = (d: Date) => d.toISOString().slice(0, 10)
const addDays = (dateIso: string, n: number) => iso(new Date(new Date(dateIso + 'T00:00:00').getTime() + n * 86_400_000))
const fmtBr = (d: string) => new Date(d + 'T00:00:00').toLocaleDateString('pt-BR')

const AGG_OPTIONS: { value: MetricAggregation; label: string }[] = [
  { value: 'day', label: 'Diário' },
  { value: 'week', label: 'Semanal' },
  { value: 'month', label: 'Mensal' },
]

export default function GbpInsights() {
  const queryClient = useQueryClient()
  const locations = useQuery({ queryKey: ['gbp-checklist-locations'], queryFn: getGbpChecklistLocations })
  const [clientId, setClientId] = useState<number | null>(null)
  const [agg, setAgg] = useState<MetricAggregation>('day')
  const [compareOpen, setCompareOpen] = useState(false)
  const [range, setRange] = useState<{ start: string; end: string } | null>(null)
  const [noteText, setNoteText] = useState('')
  const id = clientId ?? locations.data?.[0]?.id ?? null

  const period = useQuery({
    queryKey: ['gbp-metrics-period', id],
    queryFn: () => getGbpMetricsAvailablePeriod(id!),
    enabled: id !== null,
  })

  // período padrão: últimos 90 dias até o último dia disponível
  useEffect(() => {
    if (!period.data?.max_date) return
    const end = period.data.max_date
    const start = period.data.min_date && period.data.min_date > addDays(end, -89) ? period.data.min_date : addDays(end, -89)
    setRange({ start, end })
  }, [period.data?.max_date, period.data?.min_date])

  const metrics = useQuery({
    queryKey: ['gbp-daily-metrics', id, range?.start, range?.end],
    queryFn: () => getGbpDailyMetrics(id!, range!.start, range!.end),
    enabled: id !== null && range !== null,
  })
  const notes = useQuery({ queryKey: ['gbp-insight-notes', id], queryFn: () => getGbpInsightNotes(id!), enabled: id !== null })

  const sync = useMutation({
    mutationFn: () => syncGbpMetrics(id!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['gbp-metrics-period', id] })
      queryClient.invalidateQueries({ queryKey: ['gbp-daily-metrics', id] })
    },
  })

  const rows = useMemo(() => metrics.data ?? [], [metrics.data])
  const selectedTitle = locations.data?.find((l) => l.id === id)?.title ?? 'gbp'

  const fileBase = `insights-${selectedTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`
  const csvExport = () => {
    const csv = buildInsightsCsv(rows, agg)
    const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `${fileBase}.csv`
    a.click()
    URL.revokeObjectURL(a.href)
  }
  const pdfExport = useMutation({
    mutationFn: (withComments: boolean) => downloadGbpInsightsPdf(id!, range!.start, range!.end, withComments, `${fileBase}${withComments ? '-com-comentarios' : ''}.pdf`),
  })

  const addNote = useMutation({
    mutationFn: () => createGbpInsightNote(id!, range!.start, range!.end, noteText.trim()),
    onSuccess: () => {
      setNoteText('')
      queryClient.invalidateQueries({ queryKey: ['gbp-insight-notes', id] })
    },
  })
  const removeNote = useMutation({
    mutationFn: (noteId: number) => deleteGbpInsightNote(noteId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['gbp-insight-notes', id] }),
  })

  return (
    <AppShell title="Insights do perfil" subtitle="Como as pessoas encontraram e interagiram com o perfil">
      <Link to="/gbp" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Google Meu Negócio
      </Link>

      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <label className="space-y-1 text-sm">
          <span className="font-medium">Cliente</span>
          <select className="h-9 w-72 rounded-md border bg-background px-2" value={id ?? ''} onChange={(e) => setClientId(Number(e.target.value))}>
            {(locations.data ?? []).map((l) => <option key={l.id} value={l.id}>{l.title}</option>)}
          </select>
        </label>
        <div className="flex gap-2 print:hidden">
          {rows.length > 0 && (
            <DropdownMenu>
              <DropdownMenuTrigger render={
                <Button variant="outline" disabled={pdfExport.isPending}>
                  <Download className="size-4" aria-hidden /> {pdfExport.isPending ? 'Gerando…' : 'Ações'} <ChevronDown className="size-3.5" aria-hidden />
                </Button>
              } />
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => pdfExport.mutate(false)}>Baixar PDF</DropdownMenuItem>
                <DropdownMenuItem onClick={() => pdfExport.mutate(true)}>Baixar PDF com comentários</DropdownMenuItem>
                <DropdownMenuItem onClick={csvExport}>Baixar CSV</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          <Button onClick={() => sync.mutate()} disabled={id === null || sync.isPending}>
            <RefreshCw className={`size-4 ${sync.isPending ? 'animate-spin' : ''}`} aria-hidden /> {sync.isPending ? 'Atualizando…' : 'Atualizar'}
          </Button>
        </div>
      </div>
      {pdfExport.isError && <p className="mb-3 text-sm text-red-700">Não foi possível gerar o PDF. Tente novamente.</p>}

      {id === null && <p className="py-12 text-center text-sm text-muted-foreground">Selecione um local que você gerencia e clique em Atualizar.</p>}

      {id !== null && (
        <>
          {range && (
            <section className="mb-4 flex flex-wrap items-end justify-center gap-4 rounded-lg border bg-card p-4">
              <label className="space-y-1 text-sm">
                <span className="font-medium">📅 Período</span>
                <span className="flex items-center gap-2">
                  <input type="date" className="h-9 rounded-md border bg-background px-2 text-sm" value={range.start}
                    min={period.data?.min_date ?? undefined} max={range.end}
                    onChange={(e) => setRange((r) => (r ? { ...r, start: e.target.value } : r))} />
                  <span className="text-muted-foreground">a</span>
                  <input type="date" className="h-9 rounded-md border bg-background px-2 text-sm" value={range.end}
                    min={range.start} max={period.data?.max_date ?? undefined}
                    onChange={(e) => setRange((r) => (r ? { ...r, end: e.target.value } : r))} />
                </span>
              </label>
              <div className="flex gap-1">
                {SHORTCUTS.map((n) => (
                  <button key={n} type="button" className="rounded-md border px-2 py-1.5 text-xs font-medium text-muted-foreground hover:bg-muted"
                    onClick={() => { if (!period.data?.max_date) return; const end = period.data.max_date; const start = period.data.min_date && period.data.min_date > addDays(end, -(n - 1)) ? period.data.min_date : addDays(end, -(n - 1)); setRange({ start, end }) }}>
                    {n}d
                  </button>
                ))}
              </div>
              <label className="space-y-1 text-sm">
                <span className="font-medium">📊 Agregado</span>
                <span role="radiogroup" aria-label="Agregado" className="flex overflow-hidden rounded-md border text-xs">
                  {AGG_OPTIONS.map((o) => (
                    <button key={o.value} type="button" role="radio" aria-checked={agg === o.value} onClick={() => setAgg(o.value)}
                      className={`px-3 py-1.5 font-medium ${agg === o.value ? 'bg-foreground text-background' : 'text-muted-foreground hover:bg-muted'}`}>
                      {o.label}
                    </button>
                  ))}
                </span>
              </label>
              <Button className="bg-emerald-600 text-white hover:bg-emerald-700" onClick={() => setCompareOpen(true)}>
                <Scale className="size-4" aria-hidden /> Comparativo de períodos
              </Button>
            </section>
          )}

          {metrics.isLoading && <Skeleton className="h-64 w-full" />}
          {!metrics.isLoading && rows.length === 0 && <p className="py-12 text-center text-sm text-muted-foreground">Sem métricas para este período. Clique em Atualizar para coletar.</p>}

          {rows.length > 0 && (
            <div className="space-y-6">
              <InsightsBody rows={rows} agg={agg} aiLocationId={id} />

              <section aria-labelledby="notes-title" className="space-y-3 rounded-lg border bg-card p-4">
                <h2 id="notes-title" className="text-sm font-semibold">Comentários</h2>
                <p className="text-xs text-muted-foreground">Adicione suas observações e insights sobre os dados</p>
                <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); if (noteText.trim()) addNote.mutate() }}>
                  <textarea className="min-h-20 w-full rounded-md border bg-background p-2 text-sm" value={noteText} onChange={(e) => setNoteText(e.target.value)} placeholder="Observação sobre este período (aparece no relatório)" aria-label="Novo comentário" />
                  <Button type="submit" size="sm" disabled={addNote.isPending || !noteText.trim()}>Salvar comentário</Button>
                </form>
                <ul className="space-y-2 text-sm">
                  {(notes.data ?? []).map((n) => (
                    <li key={n.id} className="flex items-start justify-between gap-3 rounded-md border p-3">
                      <div>
                        <div className="text-xs text-muted-foreground">{new Date(n.period_start + 'T00:00:00').toLocaleDateString('pt-BR')} a {new Date(n.period_end + 'T00:00:00').toLocaleDateString('pt-BR')}</div>
                        <p>{n.note}</p>
                      </div>
                      <button type="button" className="p-1 text-muted-foreground hover:text-red-600" onClick={() => removeNote.mutate(n.id)} aria-label="Apagar comentário"><Trash2 className="size-3.5" aria-hidden /></button>
                    </li>
                  ))}
                </ul>
              </section>

              {period.data?.min_date && period.data?.max_date && (
                <p className="text-center text-xs text-muted-foreground">Período disponível: {fmtBr(period.data.min_date)} a {fmtBr(period.data.max_date)}</p>
              )}
            </div>
          )}
          {id !== null && (
            <PeriodComparisonModal key={`${id}-${period.data?.max_date ?? ''}`} open={compareOpen} onOpenChange={setCompareOpen} locationId={id} minDate={period.data?.min_date ?? null} maxDate={period.data?.max_date ?? null} />
          )}
        </>
      )}
    </AppShell>
  )
}
