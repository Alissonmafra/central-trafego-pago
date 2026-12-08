import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AppShell } from '@/components/layout/AppShell'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { ArrowLeft, Download, ExternalLink, LayoutGrid, List, Map as MapIcon, Search, Star } from 'lucide-react'
import {
  getBusinessExplorationItems,
  getBusinessExplorations,
  getBusinessLeadNotes,
  saveBusinessLeadNote,
  setBusinessLeadFavorite,
  type BusinessExplorationItemRow,
} from '@/lib/api'
import { BusinessSearchModal, useBusinessExplorationPolling } from '@/components/gbp-check/BusinessSearchModal'
import { CompetitorsMap } from '@/components/gbp-check/CompetitorsMap'
import { applyBusinessFilters, EMPTY_FILTERS, type BusinessFilters } from '@/lib/gbp/business-filters'
import { leadQualityColor, leadQualityPct, regularHoursByDay } from '@/lib/gbp/lead-quality'

type SortKey = 'quality' | 'rating' | 'reviews' | 'name'

function csvEscape(v: string) {
  return /[";\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v
}

function LeadCard({
  item,
  favorite,
  note,
  onToggleFavorite,
  onSaveNote,
}: {
  item: BusinessExplorationItemRow
  favorite: boolean
  note: string | null
  onToggleFavorite: () => void
  onSaveNote: (text: string) => void
}) {
  const [showHours, setShowHours] = useState(false)
  const [noteText, setNoteText] = useState(note ?? '')
  const [noteSaved, setNoteSaved] = useState(false)
  const quality = leadQualityPct(item)
  const hours = regularHoursByDay(item)
  const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(item.name ?? '')}`
  const mapsUrl = `https://www.google.com/maps/place/?q=place_id:${encodeURIComponent(item.place_id)}`

  return (
    <div className="space-y-3 rounded-lg border bg-card p-4">
      <div className="flex gap-3">
        {item.latitude != null && item.longitude != null ? (
          <CompetitorsMap pins={[{ lat: item.latitude, lng: item.longitude, label: item.name ?? '', subject: true }]} className="h-28 w-28 shrink-0 overflow-hidden rounded-lg border" />
        ) : (
          <div className="flex h-28 w-28 shrink-0 items-center justify-center rounded-lg bg-muted text-xs text-muted-foreground">Sem mapa</div>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h4 className="min-w-0 truncate font-semibold">{item.name}</h4>
            <div className="flex shrink-0 items-center gap-1.5">
              <a href={mapsUrl} target="_blank" rel="noreferrer" aria-label="Ver no Maps" className="text-muted-foreground hover:text-foreground"><MapIcon className="size-4" aria-hidden /></a>
              <a href={searchUrl} target="_blank" rel="noreferrer" aria-label="Ver na Pesquisa" className="text-muted-foreground hover:text-foreground"><ExternalLink className="size-4" aria-hidden /></a>
              <button type="button" aria-label="Favoritar" onClick={onToggleFavorite}>
                <Star className={`size-4 ${favorite ? 'fill-amber-400 text-amber-400' : 'text-muted-foreground'}`} aria-hidden />
              </button>
            </div>
          </div>
          <div className="mt-1 text-xs text-muted-foreground">
            {item.primary_category}
            {item.additional_categories.length > 0 && ` · ${item.additional_categories.slice(0, 2).join(', ')}`}
          </div>
          <div className="mt-1 flex items-center gap-1 text-sm">
            <Star className="size-3.5 fill-amber-400 text-amber-400" aria-hidden />
            {item.rating != null ? item.rating.toFixed(1).replace('.', ',') : '—'}
            <span className="text-xs text-muted-foreground">({item.review_count ?? 0})</span>
            {item.verified && <span className="ml-1 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700">Verificado</span>}
          </div>
        </div>
      </div>

      <div className="space-y-1 text-xs text-muted-foreground">
        {item.phone && <div>📞 {item.phone}</div>}
        {item.website && <a href={item.website} target="_blank" rel="noreferrer" className="block truncate text-primary hover:underline">🌐 {item.website}</a>}
        {item.address && <div>📍 {item.address}</div>}
        {hours.length > 0 && (
          <div>
            <button type="button" className="text-primary hover:underline" onClick={() => setShowHours((v) => !v)}>
              {showHours ? 'Ocultar horário' : 'Ver horário de funcionamento'}
            </button>
            {showHours && (
              <ul className="mt-1 space-y-0.5">
                {hours.map((h) => <li key={h.day}>{h.day}: {h.text}</li>)}
              </ul>
            )}
          </div>
        )}
      </div>

      <div className="space-y-1">
        <div className="flex items-center justify-between text-[11px] text-muted-foreground">
          <span>Qualidade estimada do perfil GBP</span>
          <span>{quality != null ? `${quality}%` : '—'}</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-muted">
          <div className="h-2 rounded-full" style={{ width: `${Math.max(5, quality ?? 0)}%`, background: leadQualityColor(quality) }} />
        </div>
      </div>

      <details className="text-xs">
        <summary className="cursor-pointer text-primary">Adicionar notas</summary>
        <div className="mt-2 space-y-1.5">
          <textarea className="w-full rounded-md border bg-background p-2 text-sm" rows={2} value={noteText} onChange={(e) => setNoteText(e.target.value)} />
          <Button size="sm" onClick={() => { onSaveNote(noteText); setNoteSaved(true); window.setTimeout(() => setNoteSaved(false), 2000) }}>
            {noteSaved ? 'Nota salva com sucesso' : 'Salvar'}
          </Button>
        </div>
      </details>
    </div>
  )
}

export default function GbpBuscarLeads() {
  const queryClient = useQueryClient()
  const [explorationId, setExplorationId] = useState<number | null>(null)
  const [searchOpen, setSearchOpen] = useState(false)
  const [filter, setFilter] = useState('')
  const [advFilters, setAdvFilters] = useState<BusinessFilters>(EMPTY_FILTERS)
  const [onlyFavorites, setOnlyFavorites] = useState(false)
  const [onlyWithNotes, setOnlyWithNotes] = useState(false)
  const [sort, setSort] = useState<SortKey>('quality')
  const [sortDir, setSortDir] = useState<1 | -1>(-1)
  const [view, setView] = useState<'grid' | 'table'>('grid')

  const explorations = useQuery({ queryKey: ['business-explorations'], queryFn: getBusinessExplorations })
  const activeId = explorationId ?? explorations.data?.[0]?.id ?? null
  const active = explorations.data?.find((e) => e.id === activeId)
  const busy = active?.status === 'pending' || active?.status === 'running'
  useBusinessExplorationPolling(busy ? activeId : null)
  const items = useQuery({
    queryKey: ['business-exploration-items', activeId],
    queryFn: () => getBusinessExplorationItems(activeId!),
    enabled: activeId !== null && active?.status === 'done',
  })
  const placeIds = useMemo(() => (items.data ?? []).map((i) => i.place_id), [items.data])
  const notes = useQuery({ queryKey: ['business-lead-notes', placeIds], queryFn: () => getBusinessLeadNotes(placeIds), enabled: placeIds.length > 0 })
  const noteByPlace = useMemo(() => new Map((notes.data ?? []).map((n) => [n.place_id, n])), [notes.data])

  const toggleFavorite = useMutation({
    mutationFn: (args: { placeId: string; favorite: boolean }) => setBusinessLeadFavorite(args.placeId, args.favorite),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['business-lead-notes'] }),
  })
  const saveNote = useMutation({
    mutationFn: (args: { placeId: string; note: string }) => saveBusinessLeadNote(args.placeId, args.note),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['business-lead-notes'] }),
  })

  const filtered = useMemo(() => {
    let base = applyBusinessFilters(items.data ?? [], advFilters)
    const q = filter.trim().toLowerCase()
    if (q) base = base.filter((i) => (i.name ?? '').toLowerCase().includes(q) || (i.address ?? '').toLowerCase().includes(q))
    if (onlyFavorites) base = base.filter((i) => noteByPlace.get(i.place_id)?.favorite)
    if (onlyWithNotes) base = base.filter((i) => !!noteByPlace.get(i.place_id)?.note)
    const sorted = [...base].sort((a, b) => {
      const dir = sortDir
      if (sort === 'name') return dir * (a.name ?? '').localeCompare(b.name ?? '', 'pt-BR')
      if (sort === 'reviews') return dir * ((a.review_count ?? 0) - (b.review_count ?? 0))
      if (sort === 'quality') return dir * ((leadQualityPct(a) ?? -1) - (leadQualityPct(b) ?? -1))
      return dir * ((a.rating ?? 0) - (b.rating ?? 0))
    })
    return sorted
  }, [items.data, advFilters, filter, onlyFavorites, onlyWithNotes, noteByPlace, sort, sortDir])

  const csvExport = () => {
    const header = ['Nome', 'Categoria', 'Nota', 'Avaliações', 'Telefone', 'Website', 'Endereço', 'Qualidade estimada', 'Favorito', 'Nota interna']
    const rows = filtered.map((i) => {
      const n = noteByPlace.get(i.place_id)
      return [i.name ?? '', i.primary_category ?? '', i.rating ?? '', i.review_count ?? '', i.phone ?? '', i.website ?? '', i.address ?? '', leadQualityPct(i) ?? '', n?.favorite ? 'Sim' : 'Não', n?.note ?? '']
    })
    const csv = [header, ...rows].map((r) => r.map((c) => csvEscape(String(c))).join(';')).join('\n')
    const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = 'leads.csv'
    a.click()
    URL.revokeObjectURL(a.href)
  }


  return (
    <AppShell title="Buscar leads" subtitle="Negócios encontrados no Google, com qualidade estimada do perfil">
      <Link to="/gbp" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Google Meu Negócio
      </Link>

      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <label className="space-y-1 text-sm">
          <span className="font-medium">Busca salva</span>
          <select className="h-9 w-80 rounded-md border bg-background px-2" value={activeId ?? ''} onChange={(e) => setExplorationId(Number(e.target.value))}>
            {(explorations.data ?? []).map((e) => (
              <option key={e.id} value={e.id}>{e.keyword} — {e.location_text ?? ''} ({e.status === 'done' ? `${e.item_count ?? 0} leads` : e.status})</option>
            ))}
          </select>
        </label>
        <Button onClick={() => setSearchOpen(true)}><Search className="size-4" aria-hidden /> Nova busca</Button>
      </div>

      {explorations.isLoading && <Skeleton className="h-64 w-full" />}
      {!explorations.isLoading && (explorations.data ?? []).length === 0 && (
        <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed p-16 text-center">
          <p className="font-medium">Nenhuma busca criada ainda</p>
          <Button onClick={() => setSearchOpen(true)}>Buscar leads no Google</Button>
        </div>
      )}
      {active && busy && <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">Coletando leads no Google…</p>}
      {active && active.status === 'error' && <p className="rounded-lg border border-dashed p-6 text-center text-sm text-red-600">Não foi possível concluir esta busca.</p>}

      {active && active.status === 'done' && (
        <div className="grid gap-6 lg:grid-cols-[250px_1fr]">
          <div className="space-y-4">
            <div className="rounded-lg border bg-card p-4 text-center">
              <div className="text-2xl font-bold tabular-nums">{items.data?.length ?? 0}</div>
              <div className="text-xs text-muted-foreground">Total de leads</div>
            </div>
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" aria-hidden />
              <Input className="pl-8" placeholder="Buscar leads" value={filter} onChange={(e) => setFilter(e.target.value)} />
            </div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={onlyFavorites} onChange={(e) => setOnlyFavorites(e.target.checked)} /> Leads favoritos</label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={onlyWithNotes} onChange={(e) => setOnlyWithNotes(e.target.checked)} /> Com notas</label>
            <div className="space-y-2 text-xs">
              {([['phone', 'Telefone'], ['website', 'Website'], ['verified', 'Verificado'], ['additionalCategories', 'Categorias adicionais']] as const).map(([key, label]) => (
                <div key={key} className="flex items-center justify-between gap-2">
                  <span>{label}</span>
                  <select className="h-7 rounded border bg-background text-xs" value={advFilters[key]} onChange={(e) => setAdvFilters((f) => ({ ...f, [key]: e.target.value }))}>
                    <option value="any">Todos</option>
                    <option value="yes">Possui</option>
                    <option value="no">Não possui</option>
                  </select>
                </div>
              ))}
            </div>
          </div>

          <div className="min-w-0 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <select className="h-9 rounded-md border bg-background px-2 text-sm" value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
                  <option value="quality">Ordenar por qualidade</option>
                  <option value="rating">Ordenar por média de avaliações</option>
                  <option value="reviews">Ordenar por quantidade de avaliações</option>
                  <option value="name">Ordenar alfabeticamente</option>
                </select>
                <Button size="sm" variant="outline" onClick={() => setSortDir((d) => (d === 1 ? -1 : 1))}>{sortDir === 1 ? '↑' : '↓'}</Button>
              </div>
              <span className="text-xs text-muted-foreground">{filtered.length} lead(s)</span>
              <div className="inline-flex overflow-hidden rounded-md border">
                <button type="button" aria-label="Ver em grade" className={`p-2 ${view === 'grid' ? 'bg-foreground text-background' : 'text-muted-foreground'}`} onClick={() => setView('grid')}><LayoutGrid className="size-4" aria-hidden /></button>
                <button type="button" aria-label="Ver em tabela" className={`p-2 ${view === 'table' ? 'bg-foreground text-background' : 'text-muted-foreground'}`} onClick={() => setView('table')}><List className="size-4" aria-hidden /></button>
              </div>
              <Button size="sm" variant="outline" onClick={csvExport}><Download className="size-3.5" aria-hidden /> Baixar planilha</Button>
            </div>

            {items.isLoading && <Skeleton className="h-64 w-full" />}
            {!items.isLoading && filtered.length === 0 && <p className="py-12 text-center text-sm text-muted-foreground">Nenhum lead com os filtros atuais.</p>}

            {view === 'grid' ? (
              <div className="grid gap-4 sm:grid-cols-2">
                {filtered.map((i) => (
                  <LeadCard
                    key={i.place_id}
                    item={i}
                    favorite={!!noteByPlace.get(i.place_id)?.favorite}
                    note={noteByPlace.get(i.place_id)?.note ?? null}
                    onToggleFavorite={() => toggleFavorite.mutate({ placeId: i.place_id, favorite: !noteByPlace.get(i.place_id)?.favorite })}
                    onSaveNote={(text) => saveNote.mutate({ placeId: i.place_id, note: text })}
                  />
                ))}
              </div>
            ) : (
              <div className="overflow-x-auto rounded-lg border">
                <table className="w-full text-sm">
                  <thead className="bg-muted/40 text-left text-xs text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2 font-medium">Nome</th>
                      <th className="px-3 py-2 font-medium">Categoria</th>
                      <th className="px-3 py-2 text-right font-medium">Nota</th>
                      <th className="px-3 py-2 text-right font-medium">Avaliações</th>
                      <th className="px-3 py-2 font-medium">Telefone</th>
                      <th className="px-3 py-2 font-medium">Website</th>
                      <th className="px-3 py-2 text-right font-medium">Qualidade</th>
                      <th className="px-3 py-2 text-center font-medium">Favorito</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((i) => {
                      const quality = leadQualityPct(i)
                      const favorite = !!noteByPlace.get(i.place_id)?.favorite
                      return (
                        <tr key={i.place_id} className="border-t">
                          <td className="px-3 py-2">{i.name}</td>
                          <td className="px-3 py-2 text-muted-foreground">{i.primary_category ?? '—'}</td>
                          <td className="px-3 py-2 text-right tabular-nums">{i.rating ?? '—'}</td>
                          <td className="px-3 py-2 text-right tabular-nums">{i.review_count ?? 0}</td>
                          <td className="px-3 py-2">{i.phone ?? '—'}</td>
                          <td className="px-3 py-2">{i.website ? <a href={i.website} target="_blank" rel="noreferrer" className="text-primary hover:underline">Site</a> : '—'}</td>
                          <td className="px-3 py-2 text-right tabular-nums" style={{ color: leadQualityColor(quality) }}>{quality != null ? `${quality}%` : '—'}</td>
                          <td className="px-3 py-2 text-center">
                            <button type="button" aria-label="Favoritar" onClick={() => toggleFavorite.mutate({ placeId: i.place_id, favorite: !favorite })}>
                              <Star className={`mx-auto size-4 ${favorite ? 'fill-amber-400 text-amber-400' : 'text-muted-foreground'}`} aria-hidden />
                            </button>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      <BusinessSearchModal open={searchOpen} onOpenChange={setSearchOpen} onStarted={setExplorationId} />
    </AppShell>
  )
}
