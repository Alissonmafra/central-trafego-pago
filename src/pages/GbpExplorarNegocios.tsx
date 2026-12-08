import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AppShell } from '@/components/layout/AppShell'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { ArrowLeft, Compass, Copy, Download, LayoutGrid, List, Search, Star, Trash2 } from 'lucide-react'
import { deleteBusinessExploration, getBusinessExplorationItems, getBusinessExplorations, type BusinessExplorationItemRow } from '@/lib/api'
import { BusinessSearchModal, useBusinessExplorationPolling } from '@/components/gbp-check/BusinessSearchModal'
import { BusinessFilterPanel } from '@/components/gbp-check/BusinessFilterPanel'
import { applyBusinessFilters, EMPTY_FILTERS, type BusinessFilters } from '@/lib/gbp/business-filters'

type SortKey = 'rating' | 'name' | 'reviews'

function csvEscape(v: string) {
  return /[";\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v
}

function buildCsv(items: BusinessExplorationItemRow[]): string {
  const header = ['Nome', 'Categoria principal', 'Categorias', 'Nota', 'Nº de avaliações', 'Telefone', 'Website', 'Endereço', 'Place ID', 'Knowledge Graph ID', 'É anúncio']
  const lines = items.map((i) => [
    i.name ?? '', i.primary_category ?? '', i.additional_categories.join(', '), i.rating != null ? String(i.rating) : '',
    i.review_count != null ? String(i.review_count) : '', i.phone ?? '', i.website ?? '', i.address ?? '', i.place_id, i.cid ?? '', i.is_ad ? 'Sim' : 'Não',
  ])
  return [header, ...lines].map((row) => row.map((c) => csvEscape(String(c))).join(';')).join('\n')
}

function BusinessCard({ item }: { item: BusinessExplorationItemRow }) {
  return (
    <div className="space-y-2 rounded-lg border bg-card p-4">
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-semibold">{item.name}</h3>
        {item.is_ad && <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">Patrocinado</span>}
      </div>
      <div className="flex flex-wrap gap-1 text-xs text-muted-foreground">
        {item.primary_category && <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-emerald-800">{item.primary_category}</span>}
        {item.additional_categories.slice(0, 3).map((c) => <span key={c} className="rounded-full bg-sky-100 px-2 py-0.5 text-sky-800">{c}</span>)}
      </div>
      <div className="flex items-center gap-1 text-sm">
        <Star className="size-3.5 fill-amber-400 text-amber-400" aria-hidden />
        {item.rating != null ? item.rating.toFixed(1).replace('.', ',') : '—'}
        <span className="text-xs text-muted-foreground">({item.review_count ?? 0} avaliações)</span>
        {item.verified && <span className="ml-1 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700">Verificado</span>}
      </div>
      <div className="space-y-0.5 text-xs text-muted-foreground">
        {item.phone && <div>📞 {item.phone}</div>}
        {item.website && <a href={item.website} target="_blank" rel="noreferrer" className="block truncate text-primary hover:underline">🌐 {item.website}</a>}
        {item.address && <div>📍 {item.address}</div>}
      </div>
    </div>
  )
}

export default function GbpExplorarNegocios() {
  const queryClient = useQueryClient()
  const [explorationId, setExplorationId] = useState<number | null>(null)
  const [searchOpen, setSearchOpen] = useState(false)
  const [filter, setFilter] = useState('')
  const [advFilters, setAdvFilters] = useState<BusinessFilters>(EMPTY_FILTERS)
  const [sort, setSort] = useState<SortKey>('rating')
  const [view, setView] = useState<'grid' | 'table'>('grid')
  const [copied, setCopied] = useState(false)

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

  const remove = useMutation({
    mutationFn: (id: number) => deleteBusinessExploration(id),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['business-explorations'] }); setExplorationId(null) },
  })

  const filtered = useMemo(() => {
    const base = applyBusinessFilters(items.data ?? [], advFilters)
    const q = filter.trim().toLowerCase()
    const searched = q ? base.filter((i) => (i.name ?? '').toLowerCase().includes(q) || (i.address ?? '').toLowerCase().includes(q)) : base
    const sorted = [...searched].sort((a, b) => {
      if (sort === 'name') return (a.name ?? '').localeCompare(b.name ?? '', 'pt-BR')
      if (sort === 'reviews') return (b.review_count ?? 0) - (a.review_count ?? 0)
      return (b.rating ?? 0) - (a.rating ?? 0)
    })
    return sorted
  }, [items.data, advFilters, filter, sort])

  const csvExport = () => {
    const blob = new Blob(['﻿' + buildCsv(filtered)], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = 'exploracao-negocios.csv'
    a.click()
    URL.revokeObjectURL(a.href)
  }
  const copyList = async () => {
    const text = filtered.map((i) => `${i.name} — ${i.address ?? ''} — ${i.phone ?? ''}`).join('\n')
    await navigator.clipboard.writeText(text)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 2000)
  }


  return (
    <AppShell title="Explorar por palavra-chave" subtitle="Busque negócios por palavra-chave e região, sem depender de nenhum cliente">
      <Link to="/gbp" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Google Meu Negócio
      </Link>

      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <label className="space-y-1 text-sm">
          <span className="font-medium">Exploração salva</span>
          <select className="h-9 w-80 rounded-md border bg-background px-2" value={activeId ?? ''} onChange={(e) => setExplorationId(Number(e.target.value))}>
            {(explorations.data ?? []).map((e) => (
              <option key={e.id} value={e.id}>{e.keyword} — {e.location_text ?? ''} ({e.status === 'done' ? `${e.item_count ?? 0} resultados` : e.status})</option>
            ))}
          </select>
        </label>
        <Button onClick={() => setSearchOpen(true)}><Compass className="size-4" aria-hidden /> Nova exploração</Button>
      </div>

      {explorations.isLoading && <Skeleton className="h-64 w-full" />}

      {!explorations.isLoading && (explorations.data ?? []).length === 0 && (
        <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed p-16 text-center">
          <Compass className="size-10 text-emerald-600" aria-hidden />
          <p className="font-medium">Nenhuma exploração criada ou selecionada</p>
          <p className="max-w-md text-sm text-muted-foreground">Busque negócios por palavra-chave e cidade, sem precisar de um cliente já cadastrado.</p>
          <Button onClick={() => setSearchOpen(true)}>Nova exploração</Button>
        </div>
      )}

      {active && busy && (
        <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">Coletando negócios no Google…</p>
      )}
      {active && active.status === 'error' && (
        <p className="rounded-lg border border-dashed p-6 text-center text-sm text-red-600">Não foi possível concluir esta busca. {active.error ?? ''}</p>
      )}

      {active && active.status === 'done' && (
        <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
          <BusinessFilterPanel filters={advFilters} onChange={setAdvFilters} />
          <div className="min-w-0 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="relative max-w-sm flex-1">
                <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" aria-hidden />
                <Input className="pl-8" placeholder="Buscar negócio…" value={filter} onChange={(e) => setFilter(e.target.value)} />
              </div>
              <span className="text-xs text-muted-foreground">Exibindo {filtered.length} de {items.data?.length ?? 0}</span>
              <select className="h-9 rounded-md border bg-background px-2 text-sm" value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
                <option value="rating">Ordenar por avaliação</option>
                <option value="name">Ordenar por nome</option>
                <option value="reviews">Ordenar por quantidade de avaliações</option>
              </select>
              <div className="inline-flex overflow-hidden rounded-md border">
                <button type="button" aria-label="Ver em grade" className={`p-2 ${view === 'grid' ? 'bg-foreground text-background' : 'text-muted-foreground'}`} onClick={() => setView('grid')}><LayoutGrid className="size-4" aria-hidden /></button>
                <button type="button" aria-label="Ver em tabela" className={`p-2 ${view === 'table' ? 'bg-foreground text-background' : 'text-muted-foreground'}`} onClick={() => setView('table')}><List className="size-4" aria-hidden /></button>
              </div>
              <Button size="sm" variant="outline" onClick={copyList}><Copy className="size-3.5" aria-hidden /> {copied ? 'Copiado' : 'Copiar'}</Button>
              <Button size="sm" variant="outline" onClick={csvExport}><Download className="size-3.5" aria-hidden /> Exportar CSV</Button>
              <Button size="sm" variant="ghost" disabled={remove.isPending} onClick={() => { if (window.confirm('Apagar esta exploração?')) remove.mutate(active.id) }}><Trash2 className="size-3.5" aria-hidden /></Button>
            </div>

            {items.isLoading && <Skeleton className="h-64 w-full" />}
            {!items.isLoading && filtered.length === 0 && <p className="py-12 text-center text-sm text-muted-foreground">Nenhum negócio com os filtros atuais.</p>}

            {view === 'grid' ? (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {filtered.map((i) => <BusinessCard key={i.place_id} item={i} />)}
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
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((i) => (
                      <tr key={i.place_id} className="border-t">
                        <td className="px-3 py-2">{i.name}{i.is_ad && <span className="ml-1.5 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] text-amber-800">Patrocinado</span>}</td>
                        <td className="px-3 py-2 text-muted-foreground">{i.primary_category}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{i.rating ?? '—'}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{i.review_count ?? 0}</td>
                        <td className="px-3 py-2">{i.phone ?? '—'}</td>
                        <td className="px-3 py-2">{i.website ? <a href={i.website} target="_blank" rel="noreferrer" className="text-primary hover:underline">Site</a> : '—'}</td>
                      </tr>
                    ))}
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
