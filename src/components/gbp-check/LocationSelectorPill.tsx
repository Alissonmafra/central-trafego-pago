import { useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { ChevronDown, MapPin, Search, Star } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { Input } from '@/components/ui/input'
import { getGbpClientGeo, getGbpExternalReports, type GbpClientGeoRow, type GbpExternalReport } from '@/lib/api'
import { getFavoriteIds, toggleFavoriteId } from '@/lib/gbp/favorites'
import { getToken } from '@/lib/auth'

export interface PickedPlace {
  placeId: string
  name: string
  address: string | null
  category: string | null
  // Cidade já conhecida (clientes), quando o endereço não permite descobrir.
  city?: string | null
}

interface LiveResult {
  placeId: string
  name: string | null
  address: string | null
  lat: number | null
  lng: number | null
  rating: number | null
  review_count: number | null
  category: string | null
}

function escapeHtml(s: string | null | undefined) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c)
}

function ratingText(n: number | null) {
  return n != null ? `${n.toString().replace('.', ',')} ★` : null
}

const GBP_PLACE_SEARCH_URL = 'https://nnwb.example.com/webhook/gbpPlaceSearch01/webhook/gbp-place-search'

function PlacesMap({ points, onPick }: { points: LiveResult[]; onPick: (r: LiveResult) => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const pickRef = useRef(onPick)
  useEffect(() => {
    pickRef.current = onPick
  })

  useEffect(() => {
    if (!ref.current) return
    const map = L.map(ref.current).setView([-14.2, -51.9], 4)
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '&copy; OpenStreetMap', maxZoom: 19 }).addTo(map)
    const bounds = L.latLngBounds([])
    for (const r of points) {
      if (r.lat == null || r.lng == null) continue
      const marker = L.circleMarker([r.lat, r.lng], { radius: 8, color: '#00AA66', fillColor: '#00CC7A', fillOpacity: 0.9, weight: 2 })
        .bindTooltip(escapeHtml(r.name))
        .addTo(map)
      marker.on('click', () => pickRef.current(r))
      bounds.extend([r.lat, r.lng])
    }
    if (bounds.isValid()) map.fitBounds(bounds, { padding: [24, 24], maxZoom: 15 })
    return () => {
      map.remove()
    }
  }, [points])

  return <div ref={ref} className="h-64 w-full overflow-hidden rounded-lg border" aria-label="Mapa com os locais encontrados" />
}

// Aba "Buscar novo local" (doc 24, §2.1): autocomplete do Google Maps por texto.
function NewPlaceSearch({ onPick }: { onPick: (p: PickedPlace) => void }) {
  const [text, setText] = useState('')
  const [results, setResults] = useState<LiveResult[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const q = text.trim()
    if (q.length < 3) {
      setResults([])
      return
    }
    const controller = new AbortController()
    const timer = window.setTimeout(async () => {
      setBusy(true)
      setError(null)
      try {
        const token = getToken()
        const res = await fetch(GBP_PLACE_SEARCH_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token ?? ''}` },
          body: JSON.stringify({ query: q }),
          signal: controller.signal,
        })
        if (!res.ok) throw new Error('busca')
        const body = (await res.json()) as { results?: LiveResult[] }
        setResults(body.results ?? [])
      } catch (e) {
        if ((e as Error).name !== 'AbortError') setError('Não foi possível buscar agora. Tente de novo.')
      } finally {
        setBusy(false)
      }
    }, 450)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [text])

  const pickResult = (r: LiveResult) => {
    onPick({ placeId: r.placeId, name: r.name ?? '', address: r.address, category: r.category })
    setText('')
    setResults([])
  }

  return (
    <div className="space-y-3 p-3">
      <div className="relative">
        <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" aria-hidden />
        <Input
          className="pl-8 focus-visible:border-[#0099EE] focus-visible:ring-[#0099EE]/20"
          placeholder="Nome do negócio e cidade (ex.: Hotel Exemplo Cidade Exemplo)"
          value={text}
          onChange={(e) => setText(e.target.value)}
          aria-label="Buscar negócio no Google"
        />
      </div>
      {busy && <p className="text-xs text-muted-foreground">Buscando no Google…</p>}
      {error && <p role="alert" className="text-xs text-red-600">{error}</p>}
      {results.length > 0 && (
        <>
          <PlacesMap points={results} onPick={pickResult} />
          <ul className="max-h-56 divide-y overflow-y-auto rounded-md border bg-card">
            {results.map((r) => (
              <li key={r.placeId}>
                <button type="button" className="w-full p-3 text-left hover:bg-muted/50" onClick={() => pickResult(r)}>
                  <div className="text-[13px] font-medium" style={{ color: '#2D3748' }}>{r.name}</div>
                  <div className="text-xs" style={{ color: '#718096' }}>
                    {r.address}
                    {r.rating != null ? ` · ${ratingText(r.rating)}` : ''}
                    {r.review_count != null ? ` · ${r.review_count} avaliações` : ''}
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}

type Filter = 'all' | 'clients' | 'external'
type Row =
  | { kind: 'client'; key: string; id: number; name: string; sub: string | null; place: GbpClientGeoRow }
  | { kind: 'external'; key: string; id: number; name: string; sub: string | null; report: GbpExternalReport }

function mapsSearchUrl(name: string, sub: string | null) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([name, sub].filter(Boolean).join(' '))}`
}

export function LocationSelectorPill({
  pickedName,
  onPickClient,
  onPickExternal,
  onPickNew,
  showNewTab = true,
}: {
  pickedName: string | null
  onPickClient: (row: GbpClientGeoRow) => void
  onPickExternal: (row: GbpExternalReport) => void
  onPickNew?: (p: PickedPlace) => void
  showNewTab?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState<'saved' | 'new'>('saved')
  const [filter, setFilter] = useState<Filter>('all')
  const [query, setQuery] = useState('')
  const [favorites, setFavorites] = useState<Set<string>>(() => getFavoriteIds())
  const rootRef = useRef<HTMLDivElement>(null)

  const clients = useQuery({ queryKey: ['gbp-client-geo'], queryFn: getGbpClientGeo, enabled: open })
  const externals = useQuery({ queryKey: ['gbp-external-reports'], queryFn: getGbpExternalReports, enabled: open })

  useEffect(() => {
    if (!open) return
    const onClick = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [open])

  const rows: Row[] = useMemo(() => {
    const clientRows: Row[] = (clients.data ?? []).map((c) => ({ kind: 'client', key: `client:${c.id}`, id: c.id, name: c.title, sub: c.locality, place: c }))
    const externalRows: Row[] = (externals.data ?? []).map((e) => ({
      kind: 'external',
      key: `external:${e.id}`,
      id: e.id,
      name: e.title,
      sub: [e.locality, e.administrative_area].filter(Boolean).join(' · '),
      report: e,
    }))
    const base = filter === 'clients' ? clientRows : filter === 'external' ? externalRows : [...clientRows, ...externalRows]
    const q = query.trim().toLowerCase()
    const filtered = q ? base.filter((r) => `${r.name} ${r.sub ?? ''}`.toLowerCase().includes(q)) : base
    return filtered.sort((a, b) => {
      const fa = favorites.has(a.key) ? 0 : 1
      const fb = favorites.has(b.key) ? 0 : 1
      return fa - fb || a.name.localeCompare(b.name, 'pt-BR')
    })
  }, [clients.data, externals.data, filter, query, favorites])

  const pick = (row: Row) => {
    if (row.kind === 'client') onPickClient(row.place)
    else onPickExternal(row.report)
    setOpen(false)
  }

  const toggleFav = (e: React.MouseEvent, key: string) => {
    e.stopPropagation()
    setFavorites(toggleFavoriteId(key))
  }

  return (
    <div ref={rootRef} className="relative mx-auto w-full max-w-xl">
      <button
        type="button"
        className="flex w-full items-center justify-between gap-2 rounded-full border bg-white px-4 py-2.5 text-sm shadow-sm"
        style={{ borderColor: '#E2E8F0', color: '#2D3748' }}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="truncate font-medium">{pickedName ?? 'Selecionar local'}</span>
        <ChevronDown className={`size-4 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} style={{ color: '#718096' }} aria-hidden />
      </button>

      {open && (
        <div className="absolute z-30 mt-2 w-full overflow-hidden rounded-2xl border bg-white shadow-xl" style={{ borderColor: '#E2E8F0' }}>
          {showNewTab && (
            <div className="flex gap-2 p-3 pb-0">
              <button
                type="button"
                className="rounded-full px-4 py-1.5 text-[13px] font-semibold"
                style={tab === 'saved' ? { background: '#00AA66', color: '#fff' } : { border: '1px solid #00AA66', color: '#00AA66' }}
                onClick={() => setTab('saved')}
              >
                Seus locais
              </button>
              <button
                type="button"
                className="rounded-full px-4 py-1.5 text-[13px] font-semibold"
                style={tab === 'new' ? { background: '#00AA66', color: '#fff' } : { border: '1px solid #00AA66', color: '#00AA66' }}
                onClick={() => setTab('new')}
              >
                Buscar novo local
              </button>
            </div>
          )}

          {tab === 'saved' || !showNewTab ? (
            <div className="p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <div className="inline-flex rounded-full p-0.5" style={{ background: '#F7FAFC' }}>
                  {([['all', 'Tudo'], ['clients', 'Clientes'], ['external', 'Externos']] as const).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      className="rounded-full px-3 py-1 text-xs font-semibold"
                      style={filter === value ? { background: '#00AA66', color: '#fff' } : { color: '#4A5568' }}
                      onClick={() => setFilter(value)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <span className="shrink-0 text-xs text-muted-foreground">{rows.length} localizaç{rows.length === 1 ? 'ão' : 'ões'}</span>
              </div>
              <div className="relative">
                <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" aria-hidden />
                <Input
                  className="pl-8 focus-visible:border-[#0099EE] focus-visible:ring-[#0099EE]/20"
                  placeholder="Pesquisar por um negócio…"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  aria-label="Pesquisar seus locais"
                />
              </div>
              <ul className="mt-2 max-h-72 overflow-y-auto">
                {(clients.isLoading || externals.isLoading) && <li className="p-3 text-sm text-muted-foreground">Carregando…</li>}
                {!clients.isLoading && !externals.isLoading && rows.length === 0 && (
                  <li className="p-3 text-sm text-muted-foreground">Nenhum local encontrado.</li>
                )}
                {rows.map((row) => (
                  <li key={row.key}>
                    <button
                      type="button"
                      className="flex w-full items-start gap-2.5 rounded-lg p-2.5 text-left hover:bg-muted/50"
                      onClick={() => pick(row)}
                    >
                      <MapPin className="mt-0.5 size-4 shrink-0" style={{ color: '#718096' }} aria-hidden />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5">
                          <span className="truncate text-[13px] font-bold" style={{ color: '#2D3748' }}>{row.name}</span>
                          <span className="shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide" style={{ background: '#F7FAFC', color: '#718096' }}>
                            {row.kind === 'client' ? 'Cliente' : 'Externo'}
                          </span>
                        </span>
                        {row.sub && <span className="block truncate text-xs" style={{ color: '#718096' }}>{row.sub}</span>}
                      </span>
                      <span className="flex shrink-0 items-center gap-2 pt-0.5">
                        <span role="button" aria-label="Favoritar" onClick={(e) => toggleFav(e, row.key)}>
                          <Star className={`size-4 ${favorites.has(row.key) ? 'fill-amber-400 text-amber-400' : 'text-muted-foreground'}`} aria-hidden />
                        </span>
                        <a
                          href={mapsSearchUrl(row.name, row.sub)}
                          target="_blank"
                          rel="noreferrer"
                          aria-label="Ver no Maps"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <MapPin className="size-4" style={{ color: '#4299E1' }} aria-hidden />
                        </a>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <NewPlaceSearch onPick={(p) => { onPickNew?.(p); setOpen(false) }} />
          )}
        </div>
      )}
    </div>
  )
}
