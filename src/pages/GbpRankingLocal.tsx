import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useMutation, useQuery } from '@tanstack/react-query'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { ArrowLeft, Quote } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { LocationPicker } from '@/components/gbp-check/LocationPicker'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { getGbpCheckLocations, getGbpLocation, recordRankingSpend, saveLocalRankingAnalysis, searchGbpPlacesLive } from '@/lib/api'
import { runLocalAnalysis } from '@/lib/ranking/local-analysis'
import { activeCount, analysisCost, buildGrid, splitKeywords, type SpecPoint } from '@/lib/ranking/local-spec'
import { createMockLocalProvider } from '@/lib/ranking/local-processor'
import { createDataForSeoLocalProvider } from '@/lib/ranking/dataforseo-provider'
import { isOpenNow, type GoogleRegularHours } from '@/lib/gbp/hours'

const GRID_SIZES = [3, 5, 7, 9, 11, 13, 15]
const DATAFORSEO_USD_PER_POINT = 0.002
const RADIUS_PRESETS = [0.5, 1, 1.5, 2, 2.5, 3]
const MIN_RADIUS_KM = 0.1
const MAX_RADIUS_KM = 100
const VISIBILITY = { baixo: { radius: 5, opacity: 0.6 }, medio: { radius: 7, opacity: 0.9 }, alto: { radius: 9, opacity: 1 } } as const
type Visibility = keyof typeof VISIBILITY

function GridPicker({
  center,
  radiusKm,
  points,
  visibility,
  onToggle,
}: {
  center: { lat: number; lng: number }
  radiusKm: number
  points: SpecPoint[]
  visibility: Visibility
  onToggle: (index: number) => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)
  const layerRef = useRef<L.LayerGroup | null>(null)
  const toggleRef = useRef(onToggle)

  useEffect(() => {
    toggleRef.current = onToggle
  })

  useEffect(() => {
    if (!ref.current) return
    const map = L.map(ref.current, { zoomControl: false }).setView([center.lat, center.lng], 13)
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '&copy; OpenStreetMap', maxZoom: 19 }).addTo(map)
    L.control.zoom({ position: 'bottomright' }).addTo(map)
    mapRef.current = map
    layerRef.current = L.layerGroup().addTo(map)
    return () => {
      map.remove()
      mapRef.current = null
      layerRef.current = null
    }
  }, [center.lat, center.lng])

  useEffect(() => {
    const layer = layerRef.current
    if (!layer) return
    layer.clearLayers()
    const { radius, opacity } = VISIBILITY[visibility]
    points.forEach((p, i) => {
      const color = p.active ? '#047857' : '#9ca3af'
      L.circleMarker([p.lat, p.lng], { radius, color, fillColor: p.active ? '#10b981' : '#d1d5db', fillOpacity: p.active ? opacity : opacity * 0.6, weight: 2 })
        .bindTooltip(p.active ? 'Clique para desativar' : 'Clique para reativar')
        .on('click', () => toggleRef.current(i))
        .addTo(layer)
    })
    L.circleMarker([center.lat, center.lng], { radius: radius + 1, color: '#111827', fillColor: '#4f46e5', fillOpacity: 1, weight: 2 })
      .bindTooltip('Seu negócio')
      .addTo(layer)
  }, [points, center.lat, center.lng, visibility])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    const area = L.latLng(center.lat, center.lng).toBounds(radiusKm * 2000)
    map.fitBounds(area, { padding: [24, 24] })
  }, [center.lat, center.lng, radiusKm])

  return <div ref={ref} className="absolute inset-0" aria-label="Grade de pontos para a análise" />
}

function PillSelect<T extends string>({ value, onChange, options, label, width }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; label: string; width?: number }) {
  return (
    <label className="relative inline-flex items-center rounded-full bg-sky-600/95 px-3 py-1.5 text-xs font-medium text-white shadow" style={width ? { width } : undefined}>
      <span className="sr-only">{label}</span>
      <select
        className="w-full appearance-none bg-transparent pr-4 text-xs font-medium text-white outline-none [&>option]:text-foreground"
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
      >
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      <span aria-hidden className="pointer-events-none absolute right-2.5 text-[10px]">▾</span>
    </label>
  )
}

export default function GbpRankingLocal() {
  const navigate = useNavigate()
  const [locationId, setLocationId] = useState<number | null>(null)
  const [keywordText, setKeywordText] = useState('')
  const [radiusKm, setRadiusKm] = useState(1.5)
  const [gridSize, setGridSize] = useState(3)
  const [inactive, setInactive] = useState<Set<number>>(new Set())
  const [progress, setProgress] = useState<string | null>(null)
  const [fonte, setFonte] = useState<'reais' | 'teste'>('reais')
  const [visibility, setVisibility] = useState<Visibility>('medio')
  const [manualCenter, setManualCenter] = useState<{ lat: number; lng: number } | null>(null)
  const [approximateNote, setApproximateNote] = useState<string | null>(null)
  const [coordText, setCoordText] = useState('')
  const [geocodeError, setGeocodeError] = useState<string | null>(null)
  const [geocoding, setGeocoding] = useState(false)

  const locations = useQuery({ queryKey: ['ranking-locations'], queryFn: getGbpCheckLocations })
  const location = useQuery({
    queryKey: ['ranking-location-geo', locationId],
    queryFn: () => getGbpLocation(locationId as number),
    enabled: locationId != null,
  })

  const savedCenter = useMemo(() => {
    const geo = location.data
    return geo && geo.latitude != null && geo.longitude != null ? { lat: geo.latitude, lng: geo.longitude } : null
  }, [location.data])
  const center = manualCenter ?? savedCenter
  const openStatus = useMemo(() => isOpenNow(location.data?.regular_hours as GoogleRegularHours | null), [location.data?.regular_hours])

  const pickFromAddress = async () => {
    const geo = location.data
    if (!geo) return
    setGeocoding(true)
    setGeocodeError(null)
    try {
      // 1ª tentativa: busca ao vivo no Google Places pelo nome do negócio — mais confiável que geocodificar
      // o endereço, porque funciona mesmo quando o perfil usa Plus Code ou não tem endereço de rua normal.
      const query = [geo.title, geo.locality, geo.administrative_area].filter(Boolean).join(' ').trim()
      if (query) {
        try {
          const results = await searchGbpPlacesLive(query)
          const match = (geo.place_id && results.find((r) => r.placeId === geo.place_id)) || results[0]
          if (match?.lat != null && match?.lng != null) {
            setManualCenter({ lat: match.lat, lng: match.lng })
            setApproximateNote(geo.place_id && match.placeId !== geo.place_id ? 'Não achamos exatamente este perfil na busca; usamos o resultado mais parecido. Confira no mapa e ajuste pelas coordenadas abaixo se precisar.' : null)
            return
          }
        } catch {
          // segue para o geocodificador de endereço abaixo
        }
      }

      // 2ª tentativa: geocodificar o endereço salvo (Nominatim/OpenStreetMap), com fallback pra cidade.
      const geocode = async (q: string) => {
        const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`)
        return (await res.json()) as { lat: string; lon: string }[]
      }
      const isPlusCode = /[23456789CFGHJMPQRVWX]{2,8}\+[23456789CFGHJMPQRVWX]{2,3}/i.test(geo.address_lines ?? '')
      const full = [geo.address_lines, geo.locality, geo.administrative_area, 'Brasil'].filter(Boolean).join(', ')
      const cityOnly = [geo.locality, geo.administrative_area, 'Brasil'].filter(Boolean).join(', ')
      if (!full && !cityOnly) {
        setGeocodeError('Este perfil não tem nenhuma informação de endereço ou cidade salva. Digite as coordenadas manualmente abaixo.')
        return
      }
      let rows = full ? await geocode(full) : []
      let approximate = false
      if (rows.length === 0 && cityOnly && cityOnly !== full) {
        rows = await geocode(cityOnly)
        approximate = true
      }
      if (!rows.length) {
        setGeocodeError('Endereço não encontrado. Digite as coordenadas abaixo.')
        return
      }
      setManualCenter({ lat: Number(rows[0].lat), lng: Number(rows[0].lon) })
      setApproximateNote(
        approximate
          ? isPlusCode
            ? 'Esse endereço usa um Plus Code do Google (ex.: "P2W2+87"), que não conseguimos converter direto. Centralizamos no meio da cidade — se quiser mais precisão, digite as coordenadas exatas abaixo.'
            : 'Não achamos o endereço exato. Centralizamos no meio da cidade — se quiser mais precisão, digite as coordenadas exatas abaixo.'
          : null,
      )
    } catch {
      setGeocodeError('Não foi possível buscar o endereço. Digite as coordenadas abaixo.')
    } finally {
      setGeocoding(false)
    }
  }

  const applyCoordinates = () => {
    const [lat, lng] = coordText.split(/[,;\s]+/).map(Number)
    if (Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
      setManualCenter({ lat, lng })
      setGeocodeError(null)
      setApproximateNote(null)
    } else {
      setGeocodeError('Use o formato latitude, longitude (ex.: -21.2357, -45.0056).')
    }
  }

  const points = useMemo<SpecPoint[]>(
    () => (center ? buildGrid(center, radiusKm, gridSize).map((p, i) => ({ ...p, active: !inactive.has(i) })) : []),
    [center, radiusKm, gridSize, inactive],
  )

  const keywords = splitKeywords(keywordText)
  const cost = analysisCost(points, keywords.length)

  const changeGrid = (next: { radiusKm?: number; gridSize?: number }) => {
    if (next.radiusKm !== undefined) setRadiusKm(next.radiusKm)
    if (next.gridSize !== undefined) setGridSize(next.gridSize)
    setInactive(new Set())
  }

  const toggle = (index: number) => {
    setInactive((prev) => {
      const next = new Set(prev)
      if (next.has(index)) next.delete(index)
      else next.add(index)
      return next
    })
  }

  const analyze = useMutation({
    mutationFn: async () => {
      const geo = location.data
      if (!geo || !center) throw new Error('Este local não tem coordenadas. Atualize a localização no Google Meu Negócio.')
      if (!geo.place_id) throw new Error('Este local não tem Place ID.')
      const target = { placeId: geo.place_id, name: geo.title, lat: center.lat, lng: center.lng }
      const ids: number[] = []
      for (let i = 0; i < keywords.length; i++) {
        setProgress(`Palavra “${keywords[i]}” (${i + 1} de ${keywords.length})`)
        const rows = await runLocalAnalysis({
          place: { ...target, address: geo.address_lines ?? null },
          keyword: keywords[i],
          radiusKm,
          gridSize,
          points,
          provider: fonte === 'reais' ? createDataForSeoLocalProvider() : createMockLocalProvider(target),
          onProgress: (done, total) => setProgress(`Consultando o Google: ponto ${done} de ${total} (palavra ${i + 1} de ${keywords.length})`),
        })
        ids.push(await saveLocalRankingAnalysis(rows))
        if (fonte === 'reais') await recordRankingSpend(rows.cost, DATAFORSEO_USD_PER_POINT)
      }
      return ids
    },
    onSuccess: (ids) => navigate(ids.length === 1 ? `/gbp/ranking/${ids[0]}` : '/gbp/ranking/historico'),
    onSettled: () => setProgress(null),
  })

  const canAnalyze = keywords.length > 0 && center != null && activeCount(points) > 0 && !analyze.isPending

  return (
    <AppShell title="Ranking local" subtitle="Em que posição o negócio aparece no Google Maps em cada ponto ao redor dele">
      <Link to="/gbp" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Google Meu Negócio
      </Link>

      <div className="mb-3 flex flex-wrap items-center gap-3">
        <div className="w-full max-w-md">
          <LocationPicker
            locations={locations.data ?? []}
            selectedId={locationId}
            onSelect={(id) => {
              setLocationId(id)
              setManualCenter(null)
              setApproximateNote(null)
              setGeocodeError(null)
            }}
          />
        </div>
        {openStatus != null && (
          <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${openStatus ? 'text-emerald-700' : 'text-red-700'}`}>
            <span className={`size-2 rounded-full ${openStatus ? 'bg-emerald-500' : 'bg-red-500'}`} aria-hidden />
            {openStatus ? 'Aberto agora' : 'Fechado agora'}
          </span>
        )}
      </div>

      {location.data && !savedCenter && !manualCenter && (
        <div className="mb-3 space-y-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
          <p>Este local não tem coordenadas salvas (negócio de área de atendimento — SAB). Defina o centro para desenhar a grade.</p>
          <Button size="sm" variant="outline" onClick={pickFromAddress} disabled={geocoding}>
            {geocoding ? 'Buscando…' : 'Buscar pelo endereço'}
          </Button>
          <div className="flex gap-2">
            <Input aria-label="Latitude e longitude" placeholder="-21.2357, -45.0056" value={coordText} onChange={(e) => setCoordText(e.target.value)} />
            <Button size="sm" variant="outline" onClick={applyCoordinates} disabled={!coordText.trim()}>Usar</Button>
          </div>
          {geocodeError && <p className="text-red-700">{geocodeError}</p>}
        </div>
      )}

      {analyze.isError && (
        <div className="mb-3 rounded-md bg-[#E74C3C] p-4 text-sm font-medium text-white">
          {(analyze.error as Error).message}
        </div>
      )}

      <div className="relative h-[75vh] min-h-[650px] overflow-hidden rounded-lg border">
        {center ? (
          <>
            <div className="absolute inset-x-0 top-0 z-[500] flex flex-wrap items-center gap-3 bg-black/50 px-5 py-3 text-white">
              <div className="flex items-center overflow-hidden rounded-full bg-white/15">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-black/40">
                  <Quote className="size-4" aria-hidden />
                </span>
                <input
                  aria-label="Palavra-chave"
                  className="h-9 w-36 bg-transparent px-2 text-sm placeholder:text-white/70 outline-none sm:w-56"
                  placeholder="Palavra-chave"
                  value={keywordText}
                  onChange={(e) => setKeywordText(e.target.value)}
                />
                <button
                  type="button"
                  className="h-9 shrink-0 rounded-full bg-sky-600 px-4 text-sm font-medium hover:bg-sky-500 disabled:opacity-50"
                  disabled={!canAnalyze}
                  onClick={() => analyze.mutate()}
                >
                  {analyze.isPending ? 'Analisando…' : 'Analisar'}
                </button>
              </div>

              <input
                type="range"
                aria-label="Raio em km"
                min={MIN_RADIUS_KM}
                max={10}
                step={0.1}
                value={Math.min(radiusKm, 10)}
                onChange={(e) => changeGrid({ radiusKm: Number(e.target.value) })}
                className="h-1.5 w-28 max-w-[12rem] flex-1 accent-sky-500 sm:w-48"
              />

              <div className="ml-auto flex flex-wrap items-center gap-2">
                <PillSelect
                  label="Raio"
                  value={String(radiusKm)}
                  onChange={(v) => changeGrid({ radiusKm: Number(v) })}
                  options={RADIUS_PRESETS.map((r) => ({ value: String(r), label: `📍 ${r.toString().replace('.', ',')} km` }))}
                />
                <Input
                  aria-label="Raio personalizado em km"
                  type="number"
                  min={MIN_RADIUS_KM}
                  max={MAX_RADIUS_KM}
                  step={0.1}
                  value={radiusKm}
                  className="h-7 w-16 rounded-full border-0 bg-white/90 px-2.5 text-center text-xs text-foreground"
                  onChange={(e) => {
                    const v = Number(e.target.value)
                    if (Number.isFinite(v) && v >= MIN_RADIUS_KM && v <= MAX_RADIUS_KM) changeGrid({ radiusKm: v })
                  }}
                />
                <PillSelect
                  label="Grade"
                  width={145}
                  value={String(gridSize)}
                  onChange={(v) => changeGrid({ gridSize: Number(v) })}
                  options={GRID_SIZES.map((g) => ({ value: String(g), label: `⋮⋮ Grade ${g}x${g} (${g * g} pts)` }))}
                />
                <PillSelect
                  label="Visibilidade"
                  width={110}
                  value={visibility}
                  onChange={setVisibility}
                  options={[
                    { value: 'baixo' as Visibility, label: '👁 Baixo' },
                    { value: 'medio' as Visibility, label: '👁 Médio' },
                    { value: 'alto' as Visibility, label: '👁 Alto' },
                  ]}
                />
              </div>
            </div>

            {manualCenter && location.data && (
              <div className="absolute left-4 top-20 z-[500] w-[min(35%,22rem)] rounded-lg bg-white p-3 shadow-lg">
                <p className="text-base font-bold leading-tight">{location.data.title}</p>
                {location.data.address_lines && <p className="-mt-0.5 text-xs text-muted-foreground">{location.data.address_lines}</p>}
                {approximateNote && <p className="mt-1.5 text-xs text-amber-700">{approximateNote}</p>}
                <button type="button" className="mt-1 text-xs text-muted-foreground underline" onClick={() => { setManualCenter(null); setApproximateNote(null) }}>
                  Remover o centro definido manualmente
                </button>
              </div>
            )}

            <GridPicker center={center} radiusKm={radiusKm} points={points} visibility={visibility} onToggle={toggle} />
          </>
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
            Escolha um local para desenhar a grade.
          </div>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm">
        <p className="text-muted-foreground">
          Pontos ativos: <strong>{activeCount(points)}</strong> de {points.length} · custo: <strong>{cost}</strong> consultas ({keywords.length || 0} palavra{keywords.length === 1 ? '' : 's'})
          {inactive.size > 0 && (
            <button type="button" className="ml-2 text-xs underline" onClick={() => setInactive(new Set())}>
              Reativar todos os pontos
            </button>
          )}
        </p>
        <fieldset className="flex items-center gap-3 text-xs">
          <legend className="sr-only">Dados</legend>
          <label className="flex items-center gap-1.5">
            <input type="radio" name="fonte" checked={fonte === 'reais'} onChange={() => setFonte('reais')} /> Reais (tem custo)
          </label>
          <label className="flex items-center gap-1.5">
            <input type="radio" name="fonte" checked={fonte === 'teste'} onChange={() => setFonte('teste')} /> Teste (sem custo)
          </label>
        </fieldset>
      </div>
      {progress && <p className="mt-1 text-sm text-muted-foreground">{progress}</p>}
      <p className="mt-2 text-xs text-muted-foreground">Clique em um ponto do mapa para desativá-lo (ex.: cai em lago ou área rural). Pontos desativados não são consultados.</p>

      <div className="mt-6 flex flex-wrap gap-4 text-sm">
        <Link to="/gbp/ranking/historico" className="text-primary hover:underline">Ver histórico de análises</Link>
        <Link to="/gbp/ranking/consumo" className="text-primary hover:underline">Ver consumo</Link>
      </div>
    </AppShell>
  )
}
