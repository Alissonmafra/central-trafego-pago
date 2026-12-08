import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { AppShell } from '@/components/layout/AppShell'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { ArrowLeft, Check, RefreshCw, X } from 'lucide-react'
import {
  getCompetitorScanDetail,
  getGbpChecklistLocations,
  getGbpClientGeo,
  getGbpExternalProfiles,
  getGbpPreAnalyses,
  getLatestCompetitorScan,
  requestCompetitorScan,
  type CompetitorScanItemFull,
} from '@/lib/api'
import type { GbpPreAnalysis } from '@/types'
import {
  attributeOpportunities,
  categoryCountLabel,
  completenessColor,
  completenessScore,
  radiusShortcuts,
  rankBarColor,
  ratingBand,
  ratingSealLabel,
  reviewCountBand,
  statsOf,
  type CompetitorItem,
} from '@/lib/gbp/competitor-analysis'

type Mode = 'client' | 'external'

const fmt1 = (n: number) => n.toFixed(1).replace('.', ',')
const fmt2 = (n: number) => n.toFixed(2).replace('.', ',')

function toCompetitorItem(i: CompetitorScanItemFull): CompetitorItem {
  return {
    place_id: i.place_id,
    name: i.name,
    rating: i.rating,
    review_count: i.review_count,
    website: i.website,
    verified: i.verified,
    photo_count: i.photo_count,
    post_count: i.post_count,
    additional_categories: i.additional_categories ?? [],
    distance_km: i.distance_km,
    is_target: i.is_target,
  }
}

function mapsUrl(placeId: string) {
  return `https://www.google.com/maps/place/?q=place_id:${encodeURIComponent(placeId)}`
}
function searchUrl(name: string) {
  return `https://www.google.com/search?q=${encodeURIComponent(name)}`
}

// Card de uma coluna do comparativo (local atual ou concorrente).
function CompareColumn({
  item,
  badge,
  badgeColor,
  worstFields,
  score,
  isWorstOverall,
  dropdown,
}: {
  item: CompetitorScanItemFull | null
  badge: string
  badgeColor: string
  worstFields: Set<string>
  score: number | null
  isWorstOverall: boolean
  dropdown?: React.ReactNode
}) {
  if (!item) return <div className="rounded-lg border border-dashed p-4 text-center text-sm text-muted-foreground">Sem concorrente</div>
  return (
    <div className={`space-y-2 rounded-lg border-2 p-3 ${isWorstOverall ? 'border-amber-400 bg-amber-50/40' : 'border-transparent'}`}>
      <span className="inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide" style={{ borderColor: badgeColor, color: badgeColor }}>
        {badge}
      </span>
      {dropdown}
      <div className="flex h-20 items-center justify-center overflow-hidden rounded-md bg-muted">
        {item.cover_image ? <img src={item.cover_image} alt="" className="size-full object-cover" /> : <span className="text-xs text-muted-foreground">Foto do negócio</span>}
      </div>
      <div>
        <p className="truncate text-sm font-semibold">{item.name ?? 'Sem nome'}</p>
        <p className="truncate text-xs text-muted-foreground">{item.address ?? 'Endereço não informado'}</p>
        <div className="mt-1 flex gap-2 text-xs">
          <a href={searchUrl(item.name ?? '')} target="_blank" rel="noreferrer" className="text-primary hover:underline">Google</a>
          <a href={mapsUrl(item.place_id)} target="_blank" rel="noreferrer" className="text-primary hover:underline">Maps</a>
        </div>
      </div>
      <dl className="space-y-1.5 text-xs">
        {[
          ['cat', 'Categoria principal', item.primary_category ?? '—'],
          ['cat2', 'Nº categorias adicionais', String(item.additional_categories.length)],
          ['rating', 'Média de avaliações', item.rating != null ? fmt1(item.rating) : '—'],
          ['reviews', 'Quantidade de avaliações', item.review_count != null ? item.review_count.toLocaleString('pt-BR') : '—'],
        ].map(([key, label, value]) => (
          <div key={key} className={`flex items-center justify-between rounded px-1.5 py-0.5 ${worstFields.has(key) ? 'bg-amber-200/70' : ''}`}>
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="font-medium">{value}</dd>
          </div>
        ))}
        <div className={`flex items-center justify-between rounded px-1.5 py-0.5 ${worstFields.has('website') ? 'bg-amber-200/70' : ''}`}>
          <dt className="text-muted-foreground">Website</dt>
          <dd>{item.website ? <Check className="size-3.5 text-emerald-600" /> : <X className="size-3.5 text-red-600" />}</dd>
        </div>
        <div className={`flex items-center justify-between rounded px-1.5 py-0.5 ${worstFields.has('verified') ? 'bg-amber-200/70' : ''}`}>
          <dt className="text-muted-foreground">Perfil verificado</dt>
          <dd>{item.verified ? <Check className="size-3.5 text-emerald-600" /> : <X className="size-3.5 text-red-600" />}</dd>
        </div>
        <div className={`flex items-center justify-between rounded px-1.5 py-0.5 ${worstFields.has('score') ? 'bg-amber-200/70' : ''}`}>
          <dt className="text-muted-foreground">Score de completude</dt>
          <dd className="rounded-full px-2 py-0.5 text-[11px] font-bold text-white" style={{ background: score != null ? completenessColor(score) : '#999' }}>
            {score ?? '—'}/100
          </dd>
        </div>
      </dl>
    </div>
  )
}

function Ruler({ title, stats, subjectValue, fmt, seal }: { title: string; stats: { min: number; max: number; mean: number; median: number }; subjectValue: number | null; fmt: (n: number) => string; seal?: string }) {
  const span = Math.max(1, stats.max - stats.min)
  const pct = subjectValue != null ? Math.min(100, Math.max(0, ((subjectValue - stats.min) / span) * 100)) : null
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs">
        <span className="font-medium">{title}</span>
        {seal && <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-semibold text-sky-800">{seal}</span>}
      </div>
      <div className="relative h-2 rounded-full bg-muted">
        {pct != null && <div className="absolute -top-1.5 flex -translate-x-1/2 flex-col items-center" style={{ left: `${pct}%` }}>
          <span className="text-[10px] font-semibold">{fmt(subjectValue!)}</span>
          <span className="text-foreground">▼</span>
        </div>}
      </div>
      <div className="mt-3 flex justify-between text-[10px] text-muted-foreground">
        <span>Mín {fmt(stats.min)}</span>
        <span>Mediana {fmt(stats.median)}</span>
        <span>Média {fmt(stats.mean)}</span>
        <span>Máx {fmt(stats.max)}</span>
      </div>
    </div>
  )
}

function RankingList({ title, items, valueOf, fmt, leader, kind }: { title: string; items: CompetitorScanItemFull[]; valueOf: (i: CompetitorScanItemFull) => number; fmt: (n: number) => string; leader: number; kind: 'count' | 'rating' }) {
  const sorted = [...items].sort((a, b) => valueOf(b) - valueOf(a))
  const subjectIdx = sorted.findIndex((i) => i.is_target)
  return (
    <div>
      <h3 className="mb-2 text-sm font-semibold">{title}</h3>
      <ul className="space-y-1.5">
        {sorted.map((i, idx) => {
          const v = valueOf(i)
          const pct = leader > 0 ? Math.min(100, (v / leader) * 100) : 0
          return (
            <li key={i.place_id} className={`flex items-center gap-2 rounded-md px-1.5 py-1 text-xs ${i.is_target ? 'bg-emerald-50 font-semibold' : ''}`}>
              <span className="w-5 shrink-0 text-right tabular-nums text-muted-foreground">{idx + 1}</span>
              <span className="w-32 shrink-0 truncate">{i.name ?? 'Sem nome'}{i.is_target && ' • Você'}</span>
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full" style={{ width: `${pct}%`, background: rankBarColor(v, leader, kind) }} />
              </div>
              <span className="w-10 shrink-0 text-right tabular-nums">{fmt(v)}</span>
            </li>
          )
        })}
      </ul>
      {subjectIdx >= 0 && <p className="mt-1.5 text-xs text-muted-foreground">Posição: {subjectIdx + 1} de {sorted.length}</p>}
    </div>
  )
}

function DistributionAccordion({ title, groups, footerDate }: { title: string; groups: { key: string; label: string; count: number; items: CompetitorScanItemFull[]; color?: string }[]; footerDate: string }) {
  const total = groups.reduce((a, g) => a + g.count, 0)
  const [open, setOpen] = useState<string | null>(groups.find((g) => g.items.some((i) => i.is_target))?.key ?? null)
  const max = Math.max(1, ...groups.map((g) => g.count))
  return (
    <div>
      <h3 className="mb-2 text-sm font-semibold">{title}</h3>
      <div className="space-y-1">
        {groups.map((g) => {
          const hasSubject = g.items.some((i) => i.is_target)
          const isOpen = open === g.key
          return (
            <div key={g.key} className={`rounded-md border ${hasSubject ? 'border-emerald-400' : ''}`}>
              <button type="button" className="flex w-full items-center gap-2 px-2.5 py-1.5 text-left text-xs" onClick={() => setOpen(isOpen ? null : g.key)}>
                <span className="w-28 shrink-0 truncate">{g.label}</span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full" style={{ width: `${(g.count / max) * 100}%`, background: g.color ?? '#0099EE' }} />
                </div>
                <span className="w-8 shrink-0 text-right tabular-nums">{g.count}</span>
              </button>
              {isOpen && (
                <ul className="space-y-0.5 px-2.5 pb-2 text-xs">
                  {g.items.length === 0 && <li className="text-muted-foreground">Nenhum negócio nessa faixa.</li>}
                  {g.items.map((i) => (
                    <li key={i.place_id} className={i.is_target ? 'font-semibold text-emerald-700' : ''}>
                      {i.name ?? 'Sem nome'}{i.is_target && ' • Você'}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )
        })}
      </div>
      <p className="mt-2 text-[11px] text-muted-foreground">Dados da análise de {footerDate} · Total: {total} negócios</p>
    </div>
  )
}

function MapBlock({ items, subjectCenter }: { items: CompetitorScanItemFull[]; subjectCenter: { lat: number; lng: number } | null }) {
  const ref = useRef<HTMLDivElement>(null)
  const key = items.map((i) => `${i.place_id}:${i.latitude}:${i.longitude}`).join('|')

  useEffect(() => {
    if (!ref.current) return
    const valid = items.filter((i) => i.latitude != null && i.longitude != null)
    const center = subjectCenter ?? (valid[0] ? { lat: valid[0].latitude!, lng: valid[0].longitude! } : { lat: -14.2, lng: -51.9 })
    const map = L.map(ref.current, { zoomControl: false }).setView([center.lat, center.lng], 13)
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '&copy; OpenStreetMap', maxZoom: 19 }).addTo(map)
    L.control.zoom({ position: 'bottomright' }).addTo(map)
    const bounds = L.latLngBounds([])
    for (const i of valid) {
      const isTarget = i.is_target
      const marker = L.circleMarker([i.latitude!, i.longitude!], isTarget
        ? { radius: 9, color: '#1e3a8a', fillColor: '#3b82f6', fillOpacity: 1, weight: 2 }
        : { radius: 7, color: '#7f1d1d', fillColor: '#ef4444', fillOpacity: 0.9, weight: 1 })
      marker.bindPopup(`<strong>${(i.name ?? 'Sem nome').replace(/</g, '&lt;')}</strong><br/>${i.rating ?? '—'}★ · ${i.review_count ?? 0} avaliações<br/><a href="${mapsUrl(i.place_id)}" target="_blank">Ver no Maps</a>`)
      marker.addTo(map)
      bounds.extend([i.latitude!, i.longitude!])
    }
    if (bounds.isValid()) map.fitBounds(bounds, { padding: [24, 24], maxZoom: 15 })
    return () => {
      map.remove()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  if (!items.some((i) => i.latitude != null && i.longitude != null)) {
    return <p className="py-10 text-center text-sm text-muted-foreground">Coordenadas GPS não disponíveis.</p>
  }
  return <div ref={ref} className="h-96 w-full overflow-hidden rounded-lg border" aria-label="Mapa de concorrentes" />
}

export default function GbpAnaliseConcorrentes() {
  const queryClient = useQueryClient()
  const [mode, setMode] = useState<Mode>('client')
  const clientsInfo = useQuery({ queryKey: ['gbp-checklist-locations'], queryFn: getGbpChecklistLocations })
  const clientsGeo = useQuery({ queryKey: ['gbp-client-geo'], queryFn: getGbpClientGeo })
  const analyses = useQuery({ queryKey: ['gbp-pre-analyses'], queryFn: getGbpPreAnalyses })
  const profiles = useQuery({ queryKey: ['gbp-external-profiles'], queryFn: getGbpExternalProfiles })
  const done = useMemo(() => (analyses.data ?? []).filter((a: GbpPreAnalysis) => a.status === 'done' && a.result), [analyses.data])
  const businesses = useMemo(
    () => (profiles.data ?? []).map((p) => done.find((a) => a.query === p.business_query)).filter((a): a is GbpPreAnalysis => !!a),
    [profiles.data, done],
  )

  const [clientId, setClientId] = useState<number | null>(null)
  const [businessId, setBusinessId] = useState<number | null>(null)
  const clientRow = (clientsInfo.data ?? []).find((l) => l.id === (clientId ?? clientsInfo.data?.[0]?.id))
  const clientGeo = (clientsGeo.data ?? []).find((l) => l.id === clientRow?.id)
  const business = businesses.find((b) => b.id === (businessId ?? businesses[0]?.id))

  const subjectPlaceId = mode === 'client' ? clientGeo?.place_id ?? null : business?.place_id ?? null
  const subjectTitle = mode === 'client' ? clientRow?.title ?? '' : business?.result?.name ?? ''
  const subjectCategory = mode === 'client' ? clientRow?.primary_category ?? null : business?.result?.category ?? null
  const subjectCenter = mode === 'client'
    ? clientGeo?.latitude != null && clientGeo?.longitude != null ? { lat: clientGeo.latitude, lng: clientGeo.longitude } : null
    : business?.result?.lat != null && business?.result?.lng != null ? { lat: business.result.lat, lng: business.result.lng } : null

  const scan = useQuery({
    queryKey: ['gbp-competitor-scan-latest', subjectPlaceId],
    queryFn: () => getLatestCompetitorScan(subjectPlaceId!),
    enabled: !!subjectPlaceId,
    refetchInterval: (q) => (q.state.data?.status === 'pending' || q.state.data?.status === 'running' ? 4000 : false),
  })
  const detail = useQuery({
    queryKey: ['gbp-competitor-scan-detail', scan.data?.id],
    queryFn: () => getCompetitorScanDetail(scan.data!.id),
    enabled: scan.data?.status === 'done' && !!scan.data?.id,
  })
  const startScan = useMutation({
    mutationFn: (force: boolean) => requestCompetitorScan({
      placeId: subjectPlaceId!, centerLat: subjectCenter!.lat, centerLng: subjectCenter!.lng,
      primaryCategory: subjectCategory, targetName: subjectTitle, gmbLocationId: mode === 'client' ? clientRow?.id : null, force,
    }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['gbp-competitor-scan-latest', subjectPlaceId] }),
  })

  const items = useMemo(() => detail.data?.items ?? [], [detail.data])
  const subjectItem = useMemo(() => items.find((i) => i.is_target) ?? null, [items])
  const allCompetitors = useMemo(() => items.filter((i) => !i.is_target), [items])

  const [radiusFilter, setRadiusFilter] = useState<number | null>(null)
  const shortcuts = useMemo(() => radiusShortcuts(allCompetitors.map((c) => c.distance_km ?? Infinity)), [allCompetitors])
  const filtered = useMemo(
    () => (radiusFilter == null ? allCompetitors : allCompetitors.filter((c) => (c.distance_km ?? Infinity) <= radiusFilter)),
    [allCompetitors, radiusFilter],
  )

  const [compA, setCompA] = useState<string | null>(null)
  const [compB, setCompB] = useState<string | null>(null)
  const suggested = useMemo(() => [...filtered].sort((a, b) => (b.review_count ?? 0) - (a.review_count ?? 0)).slice(0, 2), [filtered])
  const compAItem = filtered.find((c) => c.place_id === compA) ?? suggested[0] ?? null
  const compBItem = filtered.find((c) => c.place_id === compB && c.place_id !== compAItem?.place_id) ?? suggested.find((s) => s.place_id !== compAItem?.place_id) ?? null

  const scoreOf = (i: CompetitorScanItemFull | null) => (i ? completenessScore(toCompetitorItem(i)) : null)
  const subjectScore = scoreOf(subjectItem)
  const compAScore = scoreOf(compAItem)
  const compBScore = scoreOf(compBItem)

  const worstFieldsFor = (target: CompetitorScanItemFull | null, others: (CompetitorScanItemFull | null)[]): Set<string> => {
    const worst = new Set<string>()
    if (!target) return worst
    for (const o of others) {
      if (!o) continue
      if ((target.additional_categories.length) < (o.additional_categories.length)) worst.add('cat2')
      if ((target.rating ?? 0) < (o.rating ?? 0)) worst.add('rating')
      if ((target.review_count ?? 0) < (o.review_count ?? 0)) worst.add('reviews')
      if (!target.website && o.website) worst.add('website')
      if (!target.verified && o.verified) worst.add('verified')
    }
    const ts = scoreOf(target)
    const os = others.map(scoreOf).filter((s): s is number => s != null)
    if (ts != null && os.some((s) => ts < s)) worst.add('score')
    return worst
  }
  const subjectWorst = worstFieldsFor(subjectItem, [compAItem, compBItem])
  const scores3 = [subjectScore, compAScore, compBScore].filter((s): s is number => s != null)
  const subjectIsWorstOverall = subjectScore != null && scores3.length > 1 && subjectScore === Math.min(...scores3) && scores3.filter((s) => s === subjectScore).length === 1

  // Avaliações: réguas e rankings sobre o grupo filtrado por raio + o próprio negócio.
  const rulerGroup = useMemo(() => [...filtered, ...(subjectItem ? [subjectItem] : [])], [filtered, subjectItem])
  const reviewStats = statsOf(rulerGroup.map((i) => i.review_count ?? 0))
  const ratingStats = statsOf(rulerGroup.filter((i) => i.rating != null).map((i) => i.rating as number))
  const leaderReviews = Math.max(1, ...rulerGroup.map((i) => i.review_count ?? 0))
  const leaderRating = 5

  const today = scan.data?.created_at ? new Date(scan.data.created_at).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) : ''

  // Distribuições
  const byReviewCount = useMemo(() => {
    const groups = new Map<string, CompetitorScanItemFull[]>()
    for (const i of rulerGroup) {
      const b = reviewCountBand(i.review_count ?? 0)
      groups.set(b.label, [...(groups.get(b.label) ?? []), i])
    }
    return [...groups.entries()].map(([label, items]) => ({ key: label, label, count: items.length, items }))
  }, [rulerGroup])
  const byRating = useMemo(() => {
    const groups = new Map<string, { items: CompetitorScanItemFull[]; color: string }>()
    for (const i of rulerGroup.filter((i) => i.rating != null)) {
      const b = ratingBand(i.rating as number)
      const cur = groups.get(b.label) ?? { items: [], color: b.color }
      cur.items.push(i)
      groups.set(b.label, cur)
    }
    return [...groups.entries()].map(([label, g]) => ({ key: label, label, count: g.items.length, items: g.items, color: g.color }))
  }, [rulerGroup])
  const byCategoryCount = useMemo(() => {
    const groups = new Map<string, CompetitorScanItemFull[]>()
    for (const i of rulerGroup) {
      const label = categoryCountLabel(1 + i.additional_categories.length)
      groups.set(label, [...(groups.get(label) ?? []), i])
    }
    return [...groups.entries()].map(([label, items]) => ({ key: label, label, count: items.length, items }))
  }, [rulerGroup])
  const byCategory = useMemo(() => {
    const groups = new Map<string, CompetitorScanItemFull[]>()
    for (const i of rulerGroup) {
      const cats = [i.primary_category, ...i.additional_categories].filter((c): c is string => !!c)
      for (const c of new Set(cats)) groups.set(c, [...(groups.get(c) ?? []), i])
    }
    return [...groups.entries()].map(([label, items]) => ({ key: label, label, count: items.length, items })).sort((a, b) => b.count - a.count)
  }, [rulerGroup])

  const attributes = useMemo(() => attributeOpportunities(rulerGroup.map((i) => ({ attributes: i.attributes, is_target: i.is_target }))), [rulerGroup])
  const attributeGroups = useMemo(() => {
    const groups = new Map<string, typeof attributes>()
    for (const a of attributes) groups.set(a.group, [...(groups.get(a.group) ?? []), a])
    return [...groups.entries()]
  }, [attributes])

  const withDistance = allCompetitors.filter((i) => i.distance_km != null)
  const nearest = [...withDistance].sort((a, b) => (a.distance_km ?? 0) - (b.distance_km ?? 0)).slice(0, 5)
  const farthest = [...withDistance].sort((a, b) => (b.distance_km ?? 0) - (a.distance_km ?? 0)).slice(0, 5)
  const maxDistance = withDistance.length ? Math.max(...withDistance.map((i) => i.distance_km ?? 0)) : null

  const busy = scan.data?.status === 'pending' || scan.data?.status === 'running' || startScan.isPending

  return (
    <AppShell title="Análise de concorrentes" subtitle="Compare seu perfil com os concorrentes da região">
      <Link to="/gbp" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Google Meu Negócio
      </Link>

      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-end gap-3">
          <div role="tablist" className="inline-flex rounded-md border p-0.5">
            <button type="button" role="tab" aria-selected={mode === 'client'} className={`px-3 py-1.5 text-sm ${mode === 'client' ? 'rounded bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'}`} onClick={() => setMode('client')}>Cliente</button>
            <button type="button" role="tab" aria-selected={mode === 'external'} className={`px-3 py-1.5 text-sm ${mode === 'external' ? 'rounded bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'}`} onClick={() => setMode('external')}>Perfil externo</button>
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
        </div>
        <Button onClick={() => startScan.mutate(true)} disabled={!subjectPlaceId || !subjectCenter || busy}>
          <RefreshCw className={`size-4 ${busy ? 'animate-spin' : ''}`} aria-hidden /> {busy ? 'Analisando…' : scan.data?.status === 'done' ? 'Atualizar concorrentes' : 'Analisar concorrentes'}
        </Button>
      </div>

      {!subjectPlaceId && <p className="py-16 text-center text-sm text-muted-foreground">Escolha um cliente ou um perfil pesquisado na pré-análise.</p>}
      {subjectPlaceId && !subjectCenter && <p className="py-16 text-center text-sm text-muted-foreground">Este perfil não tem coordenadas salvas.</p>}

      {subjectPlaceId && subjectCenter && !scan.data && !scan.isLoading && (
        <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed p-10 text-center">
          <p className="text-sm text-muted-foreground">Ainda não coletamos os concorrentes deste negócio.</p>
          <Button onClick={() => startScan.mutate(false)} disabled={startScan.isPending}>{startScan.isPending ? 'Analisando…' : 'Analisar concorrentes'}</Button>
        </div>
      )}
      {busy && <Skeleton className="h-96 w-full" />}
      {scan.data?.status === 'error' && (
        <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed p-10 text-center">
          <p className="text-sm text-muted-foreground">{scan.data.error ?? 'Não foi possível coletar os concorrentes.'}</p>
          <Button variant="outline" onClick={() => startScan.mutate(true)}>Tentar de novo</Button>
        </div>
      )}

      {scan.data?.status === 'done' && subjectItem && (
        <div className="space-y-6">
          {/* 1. Comparativo de concorrentes */}
          <section className="rounded-lg border bg-card p-4">
            <h2 className="mb-3 text-base font-semibold">Comparativo de concorrentes</h2>
            <div className="grid gap-4 lg:grid-cols-[180px_1fr_1fr_1fr]">
              <div className="space-y-2">
                <p className="text-xs font-medium">Filtrar por raio</p>
                <select className="h-8 w-full rounded-md border bg-background px-2 text-xs" value={radiusFilter ?? ''} onChange={(e) => setRadiusFilter(e.target.value ? Number(e.target.value) : null)}>
                  <option value="">Sem filtro</option>
                  {shortcuts.map((s) => <option key={s.km} value={s.km}>{s.label}</option>)}
                </select>
                <p className="text-xs text-muted-foreground">{filtered.length} de {allCompetitors.length} locais</p>
                <button type="button" className="text-xs text-primary underline" onClick={() => { setCompA(null); setCompB(null) }}>Reverter seleção</button>
              </div>
              <CompareColumn item={subjectItem} badge="LOCAL ATUAL" badgeColor="#0099EE" worstFields={subjectWorst} score={subjectScore} isWorstOverall={subjectIsWorstOverall} />
              <CompareColumn
                item={compAItem}
                badge="CONCORRENTE 1"
                badgeColor="#D33D44"
                worstFields={new Set()}
                score={compAScore}
                isWorstOverall={false}
                dropdown={
                  <select className="h-7 w-full rounded border bg-background px-1 text-[11px]" value={compAItem?.place_id ?? ''} onChange={(e) => setCompA(e.target.value)}>
                    {filtered.map((c) => <option key={c.place_id} value={c.place_id}>{c.name}</option>)}
                  </select>
                }
              />
              <CompareColumn
                item={compBItem}
                badge="CONCORRENTE 2"
                badgeColor="#D33D44"
                worstFields={new Set()}
                score={compBScore}
                isWorstOverall={false}
                dropdown={
                  <select className="h-7 w-full rounded border bg-background px-1 text-[11px]" value={compBItem?.place_id ?? ''} onChange={(e) => setCompB(e.target.value)}>
                    {filtered.map((c) => <option key={c.place_id} value={c.place_id}>{c.name}</option>)}
                  </select>
                }
              />
            </div>
          </section>

          {/* 2. Avaliações */}
          <section className="space-y-4 rounded-lg border bg-card p-4">
            <h2 className="text-base font-semibold">Avaliações</h2>
            <Ruler title="Quantidade de avaliações" stats={reviewStats} subjectValue={subjectItem.review_count} fmt={(n) => n.toLocaleString('pt-BR')} />
            <Ruler title="Avaliação média" stats={ratingStats} subjectValue={subjectItem.rating} fmt={fmt1} seal={subjectItem.rating != null ? ratingSealLabel(subjectItem.rating) : undefined} />
          </section>

          <section className="rounded-lg border bg-card p-4">
            <RankingList title="Ranking por quantidade de avaliações" items={rulerGroup} valueOf={(i) => i.review_count ?? 0} fmt={(n) => n.toLocaleString('pt-BR')} leader={leaderReviews} kind="count" />
          </section>
          <section className="rounded-lg border bg-card p-4">
            <RankingList title="Ranking por avaliação média" items={rulerGroup.filter((i) => i.rating != null)} valueOf={(i) => i.rating ?? 0} fmt={fmt1} leader={leaderRating} kind="rating" />
          </section>

          {/* 3. Distribuições */}
          <section className="rounded-lg border bg-card p-4"><DistributionAccordion title="Distribuição por quantidade de avaliações" groups={byReviewCount} footerDate={today} /></section>
          <section className="rounded-lg border bg-card p-4"><DistributionAccordion title="Distribuição por avaliação média" groups={byRating} footerDate={today} /></section>
          <section className="rounded-lg border bg-card p-4"><DistributionAccordion title="Distribuição por quantidade de categorias" groups={byCategoryCount} footerDate={today} /></section>
          <section className="rounded-lg border bg-card p-4"><DistributionAccordion title="Distribuição por categoria" groups={byCategory} footerDate={today} /></section>

          {/* 4. Atributos */}
          <section className="rounded-lg border bg-card p-4">
            <h2 className="mb-1 text-base font-semibold">Atributos</h2>
            <p className="mb-3 flex items-center gap-1.5 text-xs text-muted-foreground"><span className="size-2 rounded-full bg-emerald-500" /> Atributo presente no local atual</p>
            {attributeGroups.length === 0 && <p className="text-sm text-muted-foreground">Sem dados de atributos disponíveis para estes negócios.</p>}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {attributeGroups.map(([group, attrs]) => (
                <div key={group} className="rounded-md border p-3">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-sm font-medium">{group}</span>
                    <span className="rounded-full bg-muted px-2 py-0.5 text-[10px]">{attrs.length} atributos</span>
                  </div>
                  <ul className="space-y-1.5 text-xs">
                    {attrs.map((a) => (
                      <li key={a.name} className={`rounded px-1.5 py-1 ${a.hasSubject ? 'border border-emerald-300 bg-emerald-50' : ''}`}>
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate">{a.name}</span>
                          <span className="shrink-0 text-muted-foreground">{a.count} ({a.percent}%)</span>
                        </div>
                        {a.isOpportunity && <span className="mt-0.5 inline-block rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">Oportunidade</span>}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>

          {/* 5. Mapa e proximidade */}
          <section className="space-y-3 rounded-lg border bg-card p-4">
            <h2 className="text-base font-semibold">Mapa de concorrentes</h2>
            <MapBlock items={items} subjectCenter={subjectCenter} />
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <h3 className="mb-2 text-sm font-semibold">Mais próximos</h3>
                <ul className="space-y-1.5 text-xs">
                  {nearest.map((c, i) => (
                    <li key={c.place_id} className="flex items-center justify-between gap-2">
                      <span className="truncate">{i + 1}º {c.name}</span>
                      <span className="shrink-0 text-sky-700">{fmt2(c.distance_km ?? 0)} km</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="mb-2 text-sm font-semibold">Mais distantes</h3>
                <ul className="space-y-1.5 text-xs">
                  {farthest.map((c, i) => (
                    <li key={c.place_id} className="flex items-center justify-between gap-2">
                      <span className="truncate">{i + 1}º {c.name}</span>
                      <span className="shrink-0 text-red-700">{fmt2(c.distance_km ?? 0)} km</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            {nearest[0] && farthest[0] && maxDistance != null && (
              <div className="grid gap-2 rounded-md bg-muted/40 p-3 text-xs sm:grid-cols-3">
                <div><span className="text-sky-700 font-semibold">{fmt2(nearest[0].distance_km ?? 0)} km</span> — mais próximo: {nearest[0].name}</div>
                <div><span className="text-red-700 font-semibold">{fmt2(farthest[0].distance_km ?? 0)} km</span> — mais distante: {farthest[0].name}</div>
                <div><span className="text-emerald-700 font-semibold">{fmt2(maxDistance)} km</span> — raio total ({withDistance.length} concorrentes)</div>
              </div>
            )}
          </section>
        </div>
      )}
    </AppShell>
  )
}
