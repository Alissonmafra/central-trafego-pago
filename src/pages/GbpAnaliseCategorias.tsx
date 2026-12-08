import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AppShell } from '@/components/layout/AppShell'
import { ProfileCard } from '@/components/gbp-check/ProfileCard'
import { ExternalProfileCard } from '@/components/gbp-check/ExternalProfileCard'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { AlertTriangle, ArrowLeft, Layers, List, MapPin, RefreshCw, Tag, Tags, Users } from 'lucide-react'
import { createGbpPreAnalysis, createGbpRankingJob, getGbpCategoryScan, getGbpExternalProfiles, getGbpChecklistLocations, getGbpClientGeo, getGbpPlaceRanking, getGbpPreAnalyses, requestGbpCategoryScan } from '@/lib/api'
import { CompetitorsMap } from '@/components/gbp-check/CompetitorsMap'
import { RankingMap } from '@/components/ranking/RankingMap'
import type { GbpCategoryScanRow } from '@/lib/api'
import { clientCategories } from '@/lib/gbp/categories'
import { cityFromAddress, segmentLabel } from '@/lib/gbp/segment'
import type { GbpPreAnalysis } from '@/types'

type Mode = 'client' | 'external'

function countBy(values: string[]) {
  const m = new Map<string, number>()
  for (const v of values) m.set(v, (m.get(v) ?? 0) + 1)
  return [...m.entries()].map(([category, count]) => ({ category, count })).sort((a, b) => b.count - a.count || a.category.localeCompare(b.category, 'pt-BR'))
}

function Bars({ rows, total }: { rows: { category: string; count: number }[]; total: number }) {
  const max = Math.max(1, ...rows.map((r) => r.count))
  if (rows.length === 0) return <p className="text-sm text-muted-foreground">Nenhuma categoria encontrada.</p>
  return (
    <ul className="space-y-2 text-sm">
      {rows.map((r) => (
        <li key={r.category} className="grid grid-cols-[minmax(0,140px)_1fr_auto] items-center gap-3">
          <span className="truncate">{r.category}</span>
          <div className="h-3 rounded bg-muted"><div className="h-3 rounded bg-emerald-500" style={{ width: `${Math.round((r.count / max) * 100)}%` }} /></div>
          <span className="tabular-nums text-muted-foreground">{r.count} de {total}</span>
        </li>
      ))}
    </ul>
  )
}

function Chips({ items, tone }: { items: string[]; tone: 'ok' | 'bad' }) {
  const cls = tone === 'ok' ? 'border-emerald-300 bg-emerald-50 text-emerald-800' : 'border-red-300 bg-red-50 text-red-800'
  if (items.length === 0) return <span className="text-sm text-muted-foreground">Nenhuma</span>
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((c) => (
        <span key={c} className={`rounded-full border px-3 py-1 text-xs ${cls}`}>{c}</span>
      ))}
    </div>
  )
}

function CategoryBadge({ category }: { category: string | null }) {
  if (!category) return <span className="text-sm text-muted-foreground">—</span>
  return <span className="inline-block rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800">{category}</span>
}

function IconCard({ icon: Icon, color, label, value, chips }: { icon: typeof Tag; color: string; label: string; value?: string; chips?: { items: string[]; tone: 'ok' | 'bad' } }) {
  return (
    <div className="flex items-start gap-3 rounded-lg border bg-card p-4">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg text-white" style={{ background: color }}>
        <Icon className="size-4.5" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <div className="text-xs text-muted-foreground">{label}</div>
        {value !== undefined && <div className="truncate text-lg font-semibold">{value}</div>}
        {chips && <div className="mt-1">{chips.items.length ? <Chips items={chips.items} tone={chips.tone} /> : <span className="text-sm text-muted-foreground">—</span>}</div>}
      </div>
    </div>
  )
}

export default function GbpAnaliseCategorias() {
  const queryClient = useQueryClient()
  const [mode, setMode] = useState<Mode>('client')
  const clientsInfo = useQuery({ queryKey: ['gbp-checklist-locations'], queryFn: getGbpChecklistLocations })
  const clientsGeo = useQuery({ queryKey: ['gbp-client-geo'], queryFn: getGbpClientGeo })
  const analyses = useQuery({ queryKey: ['gbp-pre-analyses'], queryFn: getGbpPreAnalyses })

  const done = useMemo(() => (analyses.data ?? []).filter((a: GbpPreAnalysis) => a.status === 'done' && a.result), [analyses.data])
  const searches = useMemo(() => done.filter((a) => (a.result?.candidates?.length ?? 0) > 0), [done])
  const profiles = useQuery({ queryKey: ['gbp-external-profiles'], queryFn: getGbpExternalProfiles })
  const businesses = useMemo(
    () => (profiles.data ?? []).map((p) => done.find((a) => a.query === p.business_query)).filter((a): a is GbpPreAnalysis => !!a),
    [profiles.data, done],
  )

  const [clientId, setClientId] = useState<number | null>(null)
  const [businessId, setBusinessId] = useState<number | null>(null)
  const [tableSearch, setTableSearch] = useState('')
  const [pageSize, setPageSize] = useState(10)
  const [page, setPage] = useState(0)
  const clientRow = (clientsInfo.data ?? []).find((l) => l.id === (clientId ?? clientsInfo.data?.[0]?.id))
  const clientGeo = (clientsGeo.data ?? []).find((l) => l.id === clientRow?.id)
  const business = businesses.find((b) => b.id === (businessId ?? businesses[0]?.id))

  const subjectPlaceId = mode === 'client' ? clientGeo?.place_id ?? null : business?.place_id ?? null
  const segmentQuery = business?.result ? `${segmentLabel(business.result.category)} ${cityFromAddress(business.result.address) ?? ''}`.trim() : null
  const clientPre = mode === 'client' && clientGeo
    ? (analyses.data ?? []).find((a) => a.status === 'done' && a.result?.lat != null && a.place_id === clientGeo.place_id)
    : undefined
  const clientCity = clientGeo?.locality ?? null
  const cityCompetitors = clientCity ? searches.filter((s) => s.query.endsWith(` ${clientCity}`) && (s.result?.candidates?.length ?? 0) >= 5) : []
  // Antes caía, na falta de busca com o próprio cliente como candidato, em "qualquer busca da
  // cidade com mais resultados" — sem checar a categoria. Mostrava concorrentes de outro segmento
  // (ex.: loja de roupa vendo "Churrascaria/Açougue" porque essa busca tinha mais resultados na
  // mesma cidade). Agora só usa uma busca cuja categoria bate com a do próprio cliente; sem isso,
  // fica sem busca de concorrentes (mensagem já existe pra esse caso) — pedido Admin 2026-10-29.
  const clientSegmentQuery = clientRow?.primary_category ? `${segmentLabel(clientRow.primary_category)} ${clientCity ?? ''}`.trim() : null
  const competitorSearch = mode === 'client'
    ? (searches.find((s) => (s.result?.candidates?.length ?? 0) >= 5 && s.result?.candidates?.some((c) => c.placeId === clientGeo?.place_id))
        ?? cityCompetitors.find((s) => s.query === clientSegmentQuery))
    : (() => {
        const city = cityFromAddress(business?.result?.address ?? null)
        const sameCity = searches.filter((s) => city && s.query.endsWith(` ${city}`) && (s.result?.candidates?.length ?? 0) >= 5)
        return sameCity.find((s) => s.query === segmentQuery) ?? sameCity.sort((x, y) => (y.result?.candidates?.length ?? 0) - (x.result?.candidates?.length ?? 0))[0]
      })()
  const center = mode === 'client'
    ? clientGeo && clientGeo.latitude != null && clientGeo.longitude != null
      ? { lat: clientGeo.latitude, lng: clientGeo.longitude }
      : clientPre?.result?.lat != null && clientPre?.result?.lng != null ? { lat: clientPre.result.lat, lng: clientPre.result.lng } : null
    : business?.result?.lat != null && business?.result?.lng != null ? { lat: business.result.lat, lng: business.result.lng } : null

  const competitorIds = (competitorSearch?.result?.candidates ?? []).map((c) => c.placeId).filter((id): id is string => !!id && id !== subjectPlaceId)
  const subjectSearchIds = mode === 'external' && business?.result?.candidates ? business.result.candidates.map((c) => c.placeId).filter((id): id is string => !!id) : []
  const scanIds = [...new Set([...competitorIds, ...subjectSearchIds, ...(subjectPlaceId ? [subjectPlaceId] : [])])]

  const scan = useQuery({ queryKey: ['gbp-category-scan', scanIds], queryFn: () => getGbpCategoryScan(scanIds), enabled: scanIds.length > 0 })
  const rowsAll: GbpCategoryScanRow[] = (scan.data ?? []).filter((r) => r.found)
  const subjectScan = subjectPlaceId ? rowsAll.find((r) => r.place_id === subjectPlaceId) : undefined
  const rows = rowsAll.filter((r) => competitorIds.includes(r.place_id) || r.place_id === subjectPlaceId)
  const scanned = rows.length

  const subjectTitle = mode === 'client' ? clientRow?.title ?? '' : business?.result?.name ?? ''
  const heat = useQuery({
    queryKey: ['gbp-place-ranking', subjectPlaceId],
    queryFn: () => getGbpPlaceRanking(subjectPlaceId!),
    enabled: !!subjectPlaceId,
  })
  const heatJob = useMutation({
    mutationFn: () => createGbpRankingJob({
      keyword: subjectPrimaryForHeat!,
      center_lat: center!.lat,
      center_lng: center!.lng,
      radius_km: 5,
      grid_size: 5,
      target_place_id: subjectPlaceId!,
      points_total: 25,
    }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['gbp-place-ranking', subjectPlaceId] }),
  })
  const mapPins = [
    ...(center && subjectPlaceId ? [{ lat: center.lat, lng: center.lng, label: subjectTitle, subject: true }] : []),
    ...rows.filter((r) => r.place_id !== subjectPlaceId && r.latitude != null && r.longitude != null).map((r) => ({ lat: r.latitude!, lng: r.longitude!, label: `${r.title ?? 'Concorrente'} · ${r.primary_category ?? ''}` })),
  ]

  const subjectCats = mode === 'client'
    ? (clientRow ? clientCategories(clientRow) : [])
    : subjectScan ? [subjectScan.primary_category, ...subjectScan.additional_categories].filter((c): c is string => !!c) : business?.result?.category ? [business.result.category] : []
  const subjectPrimary = mode === 'client' ? clientRow?.primary_category ?? null : subjectScan?.primary_category ?? business?.result?.category ?? null
  const subjectExtra = subjectCats.filter((c) => c !== subjectPrimary)
  const subjectPrimaryForHeat = subjectPrimary

  const primaries = countBy(rows.map((r) => r.primary_category ?? '').filter(Boolean))
  const additionals = countBy(rows.flatMap((r) => r.additional_categories))
  const allUsed = countBy(rows.flatMap((r) => [r.primary_category ?? '', ...r.additional_categories]).filter(Boolean))
  const notConfigured = allUsed.map((r) => r.category).filter((c) => !subjectCats.includes(c))
  const sameCategory = subjectPrimary ? rows.filter((r) => r.primary_category === subjectPrimary) : []
  const related = countBy(sameCategory.flatMap((r) => r.additional_categories))
  const buckets = [1, 2, 3, 4, 5, 6, 7].map((n) => ({
    n,
    label: n === 7 ? '7+ categorias' : `${n} ${n === 1 ? 'categoria' : 'categorias'}`,
    items: rows.filter((r) => (n === 7 ? 1 + r.additional_categories.length >= 7 : 1 + r.additional_categories.length === n)),
  }))
  const maxBucket = Math.max(1, ...buckets.map((b) => b.items.length))

  const filteredRows = rows.filter((r) => {
    const q = tableSearch.trim().toLowerCase()
    if (!q) return true
    return (r.title ?? '').toLowerCase().includes(q) || (r.primary_category ?? '').toLowerCase().includes(q) || r.additional_categories.some((c) => c.toLowerCase().includes(q))
  })
  const pageCount = Math.max(1, Math.ceil(filteredRows.length / pageSize))
  const pageRows = filteredRows.slice(page * pageSize, page * pageSize + pageSize)

  const prepareClient = useMutation({
    mutationFn: () => createGbpPreAnalysis(`${clientRow!.title} ${clientCity ?? ''}`.trim()),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['gbp-pre-analyses'] }),
  })

  const analyze = useMutation({
    mutationFn: async () => {
      if (!center) throw new Error('Sem coordenadas do perfil')
      if (mode === 'external' && business && subjectSearchIds.length) {
        await requestGbpCategoryScan({ searchPreAnalysisId: business.id, centerLat: center.lat, centerLng: center.lng })
      }
      if (competitorSearch) await requestGbpCategoryScan({ searchPreAnalysisId: competitorSearch.id, centerLat: center.lat, centerLng: center.lng })
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['gbp-category-scan'] }),
  })

  const loading = clientsInfo.isLoading || analyses.isLoading
  const canAnalyze = !!center && !!competitorSearch && !analyze.isPending
  const tabClass = (active: boolean) => `px-3 py-1.5 text-sm ${active ? 'rounded bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'}`

  return (
    <AppShell title="Análise de categorias" subtitle="Categorias de um cliente ou de um perfil que ainda não é cliente, comparadas com os concorrentes do segmento">
      <Link to="/gbp" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Google Meu Negócio
      </Link>

      <div className="mb-6 flex flex-wrap items-end gap-3">
        <div role="tablist" className="inline-flex rounded-md border p-0.5">
          <button type="button" role="tab" aria-selected={mode === 'client'} className={tabClass(mode === 'client')} onClick={() => setMode('client')}>Cliente</button>
          <button type="button" role="tab" aria-selected={mode === 'external'} className={tabClass(mode === 'external')} onClick={() => setMode('external')}>Perfil externo</button>
        </div>
        {mode === 'client' ? (
          <label className="space-y-1 text-sm">
            <span className="font-medium">Cliente</span>
            <select className="h-9 w-72 rounded-md border bg-background px-2" value={clientRow?.id ?? ''} onChange={(e) => setClientId(Number(e.target.value))}>
              {(clientsInfo.data ?? []).map((l) => <option key={l.id} value={l.id}>{l.title}</option>)}
            </select>
          </label>
        ) : (
          <label className="space-y-1 text-sm">
            <span className="font-medium">Perfil pesquisado</span>
            <select className="h-9 w-72 rounded-md border bg-background px-2" value={business?.id ?? ''} onChange={(e) => setBusinessId(Number(e.target.value))}>
              {businesses.map((b) => <option key={b.id} value={b.id}>{b.result?.name}</option>)}
            </select>
          </label>
        )}
        <Button size="sm" onClick={() => analyze.mutate()} disabled={!canAnalyze}>
          <RefreshCw className={`size-3.5 ${analyze.isPending ? 'animate-spin' : ''}`} aria-hidden />
          {analyze.isPending ? 'Analisando…' : 'Analisar categorias'}
        </Button>
      </div>
      {!loading && !competitorSearch && (
        <p className="mb-4 text-sm text-muted-foreground">
          {mode === 'client' ? 'Este cliente não aparece em nenhuma busca de concorrentes. Faça a busca do segmento dele em Pré-análise de perfil.' : 'Falta a busca do segmento deste perfil. Faça a pré-análise do segmento em Pré-análise de perfil.'}
        </p>
      )}
      {mode === 'client' && clientRow && !center && (
        <div className="mb-4 flex flex-wrap items-center gap-3 text-sm">
          <span className="text-muted-foreground">Este cliente ainda não tem localização no sistema.</span>
          <Button size="sm" variant="outline" onClick={() => prepareClient.mutate()} disabled={prepareClient.isPending}>
            {prepareClient.isPending ? 'Buscando localização…' : 'Buscar localização'}
          </Button>
          {prepareClient.isSuccess && <span className="text-xs text-muted-foreground">Pronto. Aguarde um minuto e atualize a página.</span>}
        </div>
      )}
      {analyze.isError && <p role="alert" className="mb-4 text-xs text-red-600">Não foi possível analisar agora. Tente de novo em instantes.</p>}

      {loading && <Skeleton className="h-48 w-full" />}
      {!loading && competitorSearch && (
        <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
          <div className="min-w-0 space-y-6">
            <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <IconCard icon={Tag} color="#10b981" label="Categoria principal" value={subjectPrimary ?? '—'} />
              <IconCard icon={Tags} color="#0ea5e9" label="Categorias adicionais" value={subjectExtra.length ? subjectExtra.join(', ') : '—'} />
              <IconCard icon={Users} color="#8b5cf6" label="Concorrentes analisados" value={`${scanned} de ${competitorIds.length}`} />
              <IconCard icon={List} color="#64748b" label="Todas as categorias em concorrentes" chips={{ items: allUsed.map((a) => a.category), tone: 'ok' }} />
              <IconCard icon={Layers} color="#f59e0b" label="Total de categorias em concorrentes" value={String(allUsed.length)} />
              <IconCard icon={AlertTriangle} color="#ef4444" label="Categorias não configuradas no perfil" chips={{ items: notConfigured, tone: 'bad' }} />
            </section>

            {scanned === 0 && (
              <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                {scan.isLoading ? 'Carregando…' : 'Ainda sem análise de categorias. Clique em "Analisar categorias".'}
              </p>
            )}

            {scanned > 0 && (
              <>
                <section className="space-y-3 rounded-lg border bg-card p-4">
                  <h2 className="text-sm font-semibold">Mapa de locais analisados</h2>
                  {mapPins.length > 1 ? <CompetitorsMap pins={mapPins} /> : <p className="text-sm text-muted-foreground">Sem coordenadas suficientes para o mapa.</p>}
                </section>

                <section className="space-y-3 rounded-lg border bg-card p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-sm font-semibold">Mapa de calor{subjectPrimary ? `: ${subjectPrimary}` : ''}</h2>
                    <Button size="sm" variant="outline" onClick={() => heatJob.mutate()} disabled={!subjectPrimary || !center || !subjectPlaceId || heatJob.isPending}>
                      {heatJob.isPending ? 'Pedindo…' : 'Gerar mapa de calor'}
                    </Button>
                  </div>
                  {heat.data ? (
                    <>
                      <p className="text-xs text-muted-foreground">Posição do perfil em cada ponto da região ({heat.data.radius_km} km). Verde: no topo. Vermelho: fora do ranking.</p>
                      <RankingMap center={{ lat: heat.data.center_lat, lng: heat.data.center_lng }} radiusKm={heat.data.radius_km} points={heat.data.points.map((p) => ({ lat: p.lat, lng: p.lng, rank: p.rank, top: p.top }))} />
                    </>
                  ) : (
                    <p className="text-sm text-muted-foreground">Ainda não há mapa de calor. Clique em "Gerar mapa de calor" (25 consultas no ranking).</p>
                  )}
                </section>

                <section className="grid gap-6 rounded-lg border bg-card p-4 md:grid-cols-2">
                  <div className="space-y-2"><div className="text-sm font-semibold">Categoria principal</div><div className="text-xs text-muted-foreground">dos concorrentes</div><Bars rows={primaries} total={scanned} /></div>
                  <div className="space-y-2"><div className="text-sm font-semibold">Categoria adicional</div><div className="text-xs text-muted-foreground">dos concorrentes</div><Bars rows={additionals} total={scanned} /></div>
                </section>

                <section className="space-y-3 rounded-lg border bg-card p-4">
                  <h2 className="text-sm font-semibold">Análise de categorias relacionadas</h2>
                  <div className="text-xs text-muted-foreground">
                    {subjectPrimary ? `Categorias adicionais dos ${sameCategory.length} concorrentes com a categoria principal "${subjectPrimary}"` : 'Sem categoria principal'}
                  </div>
                  <Bars rows={related} total={sameCategory.length || 1} />
                </section>

                <section className="space-y-3 rounded-lg border bg-card p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="text-sm font-semibold">Locais analisados</h2>
                    <Input
                      className="h-8 w-56"
                      placeholder="Pesquisar"
                      value={tableSearch}
                      onChange={(e) => { setTableSearch(e.target.value); setPage(0) }}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Exibir{' '}
                    <select className="h-7 rounded border bg-background px-1" value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(0) }}>
                      {[10, 25, 50].map((n) => <option key={n} value={n}>{n}</option>)}
                    </select>{' '}
                    resultados por página
                  </p>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="text-left text-xs text-muted-foreground">
                        <tr><th className="py-2 font-medium">Local</th><th className="py-2 font-medium">Categoria principal</th><th className="py-2 font-medium">Categorias adicionais</th></tr>
                      </thead>
                      <tbody>
                        {pageRows.map((r) => (
                          <tr key={r.place_id} className="border-t">
                            <td className="flex items-center gap-1.5 py-2"><MapPin className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />{r.title ?? '—'}</td>
                            <td className="py-2"><CategoryBadge category={r.primary_category} /></td>
                            <td className="py-2">
                              {r.additional_categories.length ? (
                                <div className="flex flex-wrap gap-1">{r.additional_categories.map((c) => <span key={c} className="rounded-full bg-sky-100 px-2 py-0.5 text-xs text-sky-800">{c}</span>)}</div>
                              ) : <span className="text-xs text-muted-foreground">—</span>}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {pageCount > 1 && (
                    <div className="flex items-center justify-end gap-2 text-sm">
                      <Button size="sm" variant="outline" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>Anterior</Button>
                      <span className="tabular-nums text-muted-foreground">{page + 1} de {pageCount}</span>
                      <Button size="sm" variant="outline" disabled={page + 1 >= pageCount} onClick={() => setPage((p) => p + 1)}>Próxima</Button>
                    </div>
                  )}
                </section>

                <section className="space-y-3 rounded-lg border bg-card p-4">
                  <h2 className="text-sm font-semibold">Distribuição por quantidade de categorias</h2>
                  <p className="text-xs text-muted-foreground">Análise de densidade de categorias por negócio</p>

                  {buckets[0].items.length > 0 && (
                    <div className="rounded-md border border-sky-200 bg-sky-50 p-2.5">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium text-sky-900">Somente Principal</span>
                        <span className="tabular-nums text-sky-900">{buckets[0].items.length}</span>
                      </div>
                      <div className="mt-1 h-2 rounded bg-sky-100"><div className="h-2 rounded bg-sky-500" style={{ width: `${Math.round((buckets[0].items.length / maxBucket) * 100)}%` }} /></div>
                    </div>
                  )}

                  <div className="space-y-2">
                    {buckets.map((b) => (
                      <details key={b.label} className="rounded-md border p-3" open={b.n === 1 && b.items.length > 0}>
                        <summary className="flex cursor-pointer items-center gap-3 text-sm font-medium">
                          <span className="min-w-28">{b.label}</span>
                          <span className="h-2 flex-1 rounded bg-muted"><span className="block h-2 rounded bg-violet-500" style={{ width: `${Math.round((b.items.length / maxBucket) * 100)}%` }} /></span>
                          <span className="w-6 text-right tabular-nums text-muted-foreground">{b.items.length}</span>
                        </summary>
                        {b.items.length > 0 && (
                          <ul className="mt-2 space-y-1.5 text-sm">
                            {b.items.map((r) => {
                              const extra = r.additional_categories.length
                              const isSubject = r.place_id === subjectPlaceId
                              return (
                                <li key={r.place_id} className="flex items-center justify-between gap-2 rounded-md px-2 py-1" style={isSubject ? { background: 'rgba(16,185,129,0.08)' } : undefined}>
                                  <span className="min-w-0 truncate">
                                    {r.title}{isSubject && <span className="ml-1.5 text-xs font-medium text-emerald-700">• Você</span>}
                                    <span className="block text-xs text-muted-foreground">{r.primary_category}</span>
                                  </span>
                                  <span className="shrink-0 text-xs text-muted-foreground">{1 + extra} {extra > 0 ? `(${extra} adicional${extra === 1 ? '' : 'is'})` : 'somente principal'}</span>
                                </li>
                              )
                            })}
                          </ul>
                        )}
                      </details>
                    ))}
                  </div>
                  <p className="text-right text-xs text-muted-foreground">Total: {rows.length} negócios</p>
                </section>
              </>
            )}
          </div>

          <div className="space-y-6">
            {mode === 'client' && clientRow ? (
              <ProfileCard locationId={clientRow.id} />
            ) : business?.result ? (
              <ExternalProfileCard
                title={business.result.name ?? business.query}
                placeId={business.place_id}
                locality={cityFromAddress(business.result.address)}
                administrativeArea={null}
                category={business.result.category ?? null}
                rating={business.result.rating ?? null}
                reviewCount={business.result.review_count ?? null}
              />
            ) : null}
          </div>
        </div>
      )}
    </AppShell>
  )
}
