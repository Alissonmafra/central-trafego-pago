import { useMemo, useState } from 'react'
import { useQueries, useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { ArrowLeft, Printer } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { Skeleton } from '@/components/ui/skeleton'
import {
  getGbpCheckLocations,
  getGbpDailyMetrics,
  getGbpMediaCounts,
  getGbpPortfolio,
  getGbpPostsSince,
  getGbpReviewSummaries,
  getGbpSearchKeywords,
} from '@/lib/api'
import { BAND_LABEL, bandFromScore } from '@/components/gbp-check/bands'
import { formatMetricValue } from '@/lib/metrics'
import type { GbpDailyMetricRow } from '@/types'

type Module = 'saude' | 'avaliacoes' | 'metricas' | 'engajamento' | 'palavras' | 'postagens' | 'midia'
const MODULES: { key: Module; label: string }[] = [
  { key: 'saude', label: 'Análise de saúde' },
  { key: 'avaliacoes', label: 'Avaliações' },
  { key: 'metricas', label: 'Métricas (impressões e ações)' },
  { key: 'engajamento', label: 'Engajamento' },
  { key: 'palavras', label: 'Palavras-chave' },
  { key: 'postagens', label: 'Postagens' },
  { key: 'midia', label: 'Mídia' },
]
const PERIODS = [
  { days: 30, label: 'Últimos 30 dias' },
  { days: 90, label: 'Últimos 90 dias' },
  { days: 180, label: 'Últimos 180 dias' },
  { days: 365, label: 'Últimos 12 meses' },
]

const isoDay = (d: Date) => d.toISOString().slice(0, 10)
const sumMetrics = (rows: GbpDailyMetricRow[]) => ({
  views: rows.reduce((a, r) => a + r.impressions_desktop_maps + r.impressions_desktop_search + r.impressions_mobile_maps + r.impressions_mobile_search, 0),
  search: rows.reduce((a, r) => a + r.impressions_desktop_search + r.impressions_mobile_search, 0),
  maps: rows.reduce((a, r) => a + r.impressions_desktop_maps + r.impressions_mobile_maps, 0),
  calls: rows.reduce((a, r) => a + r.call_clicks, 0),
  directions: rows.reduce((a, r) => a + r.direction_requests, 0),
  website: rows.reduce((a, r) => a + r.website_clicks, 0),
  conversations: rows.reduce((a, r) => a + r.conversations, 0),
})
type Totals = ReturnType<typeof sumMetrics>
const ZERO: Totals = { views: 0, search: 0, maps: 0, calls: 0, directions: 0, website: 0, conversations: 0 }

interface LocationBundle {
  current: Totals
  previous: Totals
  postsCurrent: number
  keywords: { keyword: string; impressions: number | null; below_threshold: boolean }[]
  media: { total: number; videos: number; photos: number }
}

function delta(curr: number, prev: number) {
  if (prev === 0) return curr > 0 ? 'novo' : '—'
  const p = Math.round(((curr - prev) / prev) * 100)
  return `${p > 0 ? '+' : ''}${p}%`
}

export default function GbpAdvancedReport() {
  const locations = useQuery({ queryKey: ['gbp-check-locations'], queryFn: getGbpCheckLocations })
  const portfolio = useQuery({ queryKey: ['gbp-portfolio'], queryFn: getGbpPortfolio })
  const summaries = useQuery({ queryKey: ['gbp-review-summaries'], queryFn: getGbpReviewSummaries })

  const [picked, setPicked] = useState<number[] | null>(null)
  const [days, setDays] = useState(30)
  const [mode, setMode] = useState<'desempenho' | 'comparativo'>('desempenho')
  const [modules, setModules] = useState<Set<Module>>(new Set(MODULES.map((m) => m.key)))
  const [referenceNow] = useState(() => new Date())

  const selectedIds = picked ?? (locations.data?.[0] ? [locations.data[0].id] : [])

  const periods = useMemo(() => {
    const end = new Date(referenceNow)
    const startCurrent = new Date(referenceNow)
    startCurrent.setDate(end.getDate() - days + 1)
    const endPrevious = new Date(startCurrent)
    endPrevious.setDate(startCurrent.getDate() - 1)
    const startPrevious = new Date(endPrevious)
    startPrevious.setDate(endPrevious.getDate() - days + 1)
    return { current: [isoDay(startCurrent), isoDay(end)], previous: [isoDay(startPrevious), isoDay(endPrevious)], sinceIso: startCurrent.toISOString() }
  }, [days, referenceNow])

  const bundles = useQueries({
    queries: selectedIds.map((id) => ({
      queryKey: ['gbp-report-bundle', id, days],
      queryFn: async (): Promise<LocationBundle> => {
        const [cur, prev, posts, kw, media] = await Promise.all([
          getGbpDailyMetrics(id, periods.current[0], periods.current[1]),
          getGbpDailyMetrics(id, periods.previous[0], periods.previous[1]),
          getGbpPostsSince(id, periods.sinceIso),
          getGbpSearchKeywords(id),
          getGbpMediaCounts(id),
        ])
        const latestMonth = kw.reduce<string | undefined>((max, k) => (!max || k.month > max ? k.month : max), undefined)
        return {
          current: sumMetrics(cur),
          previous: sumMetrics(prev),
          postsCurrent: posts.length,
          keywords: kw.filter((k) => k.month === latestMonth).slice(0, 10),
          media: {
            total: media.length,
            videos: media.filter((m) => m.media_format === 'VIDEO').length,
            photos: media.filter((m) => m.media_format === 'PHOTO').length,
          },
        }
      },
      enabled: id > 0,
    })),
  })

  const names = new Map((locations.data ?? []).map((l) => [l.id, l.title]))
  const group = useMemo(() => {
    const t = { ...ZERO }
    const p = { ...ZERO }
    for (const b of bundles) {
      if (!b.data) continue
      for (const k of Object.keys(ZERO) as (keyof Totals)[]) {
        t[k] += b.data.current[k]
        p[k] += b.data.previous[k]
      }
    }
    return { current: t, previous: p }
  }, [bundles])

  const toggle = (m: Module) => setModules((prev) => { const n = new Set(prev); if (n.has(m)) n.delete(m); else n.add(m); return n })
  const toggleLocation = (id: number) => setPicked((prev) => {
    const base = prev ?? selectedIds
    return base.includes(id) ? base.filter((x) => x !== id) : [...base, id]
  })

  const loading = locations.isLoading || bundles.some((b) => b.isLoading)

  return (
    <AppShell title="Relatório de desempenho" subtitle="Desempenho dos locais, individual ou do grupo, pronto para imprimir">
      <Link to="/gbp" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground print:hidden">
        <ArrowLeft className="size-4" aria-hidden /> Google Meu Negócio
      </Link>

      <div className="mb-4 flex flex-wrap items-center gap-2 print:hidden">
        <select className="h-9 rounded-md border bg-background px-2 text-sm" aria-label="Período" value={days} onChange={(e) => setDays(Number(e.target.value))}>
          {PERIODS.map((p) => <option key={p.days} value={p.days}>{p.label}</option>)}
        </select>
        <div role="radiogroup" aria-label="Tipo de relatório" className="inline-flex overflow-hidden rounded-md border text-xs">
          {(['desempenho', 'comparativo'] as const).map((m) => (
            <button key={m} type="button" role="radio" aria-checked={mode === m} onClick={() => setMode(m)}
              className={`px-3 py-1.5 font-medium ${mode === m ? 'bg-foreground text-background' : 'text-muted-foreground hover:bg-muted'}`}>
              {m === 'desempenho' ? 'Desempenho' : 'Comparativo com o período anterior'}
            </button>
          ))}
        </div>
        <PrintButton />
      </div>

      <div className="mb-4 flex flex-wrap gap-1.5 print:hidden" role="group" aria-label="Módulos do relatório">
        {MODULES.map((m) => (
          <button key={m.key} type="button" aria-pressed={modules.has(m.key)} onClick={() => toggle(m.key)}
            className={`rounded-full border px-3 py-1 text-xs ${modules.has(m.key) ? 'border-primary bg-primary/10 text-primary' : 'text-muted-foreground'}`}>
            {m.label}
          </button>
        ))}
        <span className="rounded-full border px-3 py-1 text-xs text-muted-foreground" title="Requer análise de texto das avaliações, ainda não disponível nesta versão">
          Reputação (IA): em breve
        </span>
      </div>

      <div className="mb-4 flex flex-wrap gap-1.5 print:hidden" role="group" aria-label="Locais do relatório">
        {(locations.data ?? []).map((l) => (
          <label key={l.id} className={`cursor-pointer rounded-md border px-2 py-1 text-xs ${selectedIds.includes(l.id) ? 'border-primary' : 'text-muted-foreground'}`}>
            <input type="checkbox" className="mr-1" checked={selectedIds.includes(l.id)} onChange={() => toggleLocation(l.id)} />
            {l.title}
          </label>
        ))}
      </div>

      {loading && <Skeleton className="h-72 w-full rounded-lg" />}
      {!loading && selectedIds.length === 0 && <p className="py-16 text-center text-sm text-muted-foreground">Escolha pelo menos um local.</p>}

      {!loading && selectedIds.length > 0 && (
        <>
          <section className="mb-6 rounded-lg border bg-card p-4" aria-labelledby="group-title">
            <h2 id="group-title" className="mb-3 text-base font-semibold">{selectedIds.length > 1 ? 'Total do grupo' : names.get(selectedIds[0]) ?? 'Resumo'}</h2>
            {modules.has('metricas') && (
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                <Kpi label="Visualizações" value={formatMetricValue(group.current.views, 'integer')} delta={mode === 'comparativo' ? delta(group.current.views, group.previous.views) : undefined} />
                <Kpi label="Pesquisa Google" value={formatMetricValue(group.current.search, 'integer')} delta={mode === 'comparativo' ? delta(group.current.search, group.previous.search) : undefined} />
                <Kpi label="Google Maps" value={formatMetricValue(group.current.maps, 'integer')} delta={mode === 'comparativo' ? delta(group.current.maps, group.previous.maps) : undefined} />
                <Kpi label="Conversas" value={formatMetricValue(group.current.conversations, 'integer')} delta={mode === 'comparativo' ? delta(group.current.conversations, group.previous.conversations) : undefined} />
              </div>
            )}
            {modules.has('engajamento') && (
              <div className="mt-3 grid grid-cols-3 gap-3">
                <Kpi label="Ligações" value={formatMetricValue(group.current.calls, 'integer')} delta={mode === 'comparativo' ? delta(group.current.calls, group.previous.calls) : undefined} />
                <Kpi label="Rotas pedidas" value={formatMetricValue(group.current.directions, 'integer')} delta={mode === 'comparativo' ? delta(group.current.directions, group.previous.directions) : undefined} />
                <Kpi label="Cliques no site" value={formatMetricValue(group.current.website, 'integer')} delta={mode === 'comparativo' ? delta(group.current.website, group.previous.website) : undefined} />
              </div>
            )}
          </section>

          <div className="space-y-6">
            {selectedIds.map((id, idx) => {
              const b = bundles[idx]?.data
              const row = portfolio.data?.find((r) => r.gmb_location_id === id)
              const sum = summaries.data?.find((s) => s.gmb_location_id === id)
              if (!b) return null
              return (
                <article key={id} className="space-y-4 rounded-lg border bg-card p-4 sm:p-5" aria-label={names.get(id)}>
                  <h3 className="text-base font-semibold">{names.get(id)}</h3>

                  {modules.has('saude') && (
                    <div className="text-sm">
                      <span className="font-medium">Saúde do perfil: </span>
                      {row?.score != null ? `${Math.round(row.score)} (${BAND_LABEL[bandFromScore(row.score)]})` : 'sem análise ainda'}
                    </div>
                  )}

                  {modules.has('avaliacoes') && (
                    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                      <Kpi label="Avaliações" value={String(sum?.total_reviews ?? 0)} />
                      <Kpi label="Nota média" value={sum?.avg_rating != null ? sum.avg_rating.toFixed(2).replace('.', ',') : '—'} />
                      <Kpi label="Taxa de resposta" value={sum?.response_rate != null ? `${sum.response_rate.toString().replace('.', ',')}%` : '—'} />
                      <Kpi label="Sem resposta" value={String(sum?.unanswered ?? 0)} />
                    </div>
                  )}

                  {modules.has('metricas') && (
                    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                      <Kpi label="Visualizações" value={formatMetricValue(b.current.views, 'integer')} delta={mode === 'comparativo' ? delta(b.current.views, b.previous.views) : undefined} />
                      <Kpi label="Pesquisa Google" value={formatMetricValue(b.current.search, 'integer')} delta={mode === 'comparativo' ? delta(b.current.search, b.previous.search) : undefined} />
                      <Kpi label="Google Maps" value={formatMetricValue(b.current.maps, 'integer')} delta={mode === 'comparativo' ? delta(b.current.maps, b.previous.maps) : undefined} />
                      <Kpi label="Conversas" value={formatMetricValue(b.current.conversations, 'integer')} delta={mode === 'comparativo' ? delta(b.current.conversations, b.previous.conversations) : undefined} />
                    </div>
                  )}

                  {modules.has('engajamento') && (
                    <div className="grid grid-cols-3 gap-3">
                      <Kpi label="Ligações" value={formatMetricValue(b.current.calls, 'integer')} delta={mode === 'comparativo' ? delta(b.current.calls, b.previous.calls) : undefined} />
                      <Kpi label="Rotas pedidas" value={formatMetricValue(b.current.directions, 'integer')} delta={mode === 'comparativo' ? delta(b.current.directions, b.previous.directions) : undefined} />
                      <Kpi label="Cliques no site" value={formatMetricValue(b.current.website, 'integer')} delta={mode === 'comparativo' ? delta(b.current.website, b.previous.website) : undefined} />
                    </div>
                  )}

                  {modules.has('palavras') && (
                    <div>
                      <h4 className="mb-1 text-xs font-semibold uppercase text-muted-foreground">Palavras-chave mais buscadas</h4>
                      {b.keywords.length === 0 ? <p className="text-xs text-muted-foreground">Sem dados.</p> : (
                        <ul className="grid gap-1 text-sm md:grid-cols-2">
                          {b.keywords.map((k) => (
                            <li key={k.keyword} className="flex justify-between gap-2 border-b py-1">
                              <span>{k.keyword}</span>
                              <span className="tabular-nums text-muted-foreground">{k.below_threshold ? '< 15' : formatMetricValue(k.impressions, 'integer')}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}

                  {modules.has('postagens') && (
                    <div className="text-sm">
                      <span className="font-medium">Postagens no período: </span>{b.postsCurrent}
                      <span className="ml-2 text-xs text-muted-foreground">({(b.postsCurrent / days * 7).toFixed(1).replace('.', ',')} por semana)</span>
                    </div>
                  )}

                  {modules.has('midia') && (
                    <div className="text-sm">
                      <span className="font-medium">Mídia no perfil: </span>
                      {b.media.total} ({b.media.photos} fotos, {b.media.videos} vídeos)
                    </div>
                  )}
                </article>
              )
            })}
          </div>
        </>
      )}
    </AppShell>
  )
}

function PrintButton() {
  return (
    <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium">
      <Printer className="size-3.5" aria-hidden /> Imprimir / salvar PDF
    </button>
  )
}

function Kpi({ label, value, delta: d }: { label: string; value: string; delta?: string }) {
  return (
    <div className="rounded-md border p-3">
      <div className="text-lg font-semibold tabular-nums">{value}</div>
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>{label}</span>
        {d && <span className={d.startsWith('-') ? 'text-red-600' : d === '—' ? '' : 'text-emerald-600'}>{d}</span>}
      </div>
    </div>
  )
}
