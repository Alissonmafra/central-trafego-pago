import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { RefreshCw } from 'lucide-react'
import { getCompetitorScanItems, getLatestCompetitorScan, requestCompetitorScan, type CompetitorScanItemPin } from '@/lib/api'

type Tab = 'locais' | 'calor'

function Map({ pins, heat }: { pins: CompetitorScanItemPin[]; heat: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const pinsKey = pins.map((p) => `${p.place_id}:${p.latitude}:${p.longitude}:${p.is_target}`).join('|')

  useEffect(() => {
    const valid = pins.filter((p) => p.latitude != null && p.longitude != null)
    if (!ref.current || valid.length === 0) return
    const map = L.map(ref.current, { zoomControl: false }).setView([valid[0].latitude!, valid[0].longitude!], 13)
    const tiles = heat
      ? 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
      : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
    L.tileLayer(tiles, { attribution: '&copy; OpenStreetMap', maxZoom: 19 }).addTo(map)
    L.control.zoom({ position: 'bottomright' }).addTo(map)
    const bounds = L.latLngBounds(valid.map((p) => [p.latitude!, p.longitude!] as [number, number]))
    // Raio dos círculos do "calor" proporcional à área coberta pelos pontos, pra ficar visível mesmo quando um concorrente distante força o zoom a sair.
    const diagonalM = bounds.isValid() ? bounds.getNorthWest().distanceTo(bounds.getSouthEast()) : 2000
    const heatOuterRadius = Math.max(150, diagonalM * 0.05)
    const heatInnerRadius = heatOuterRadius * 0.4

    for (const p of valid) {
      if (p.is_target) continue
      if (heat) {
        // Aproximação de mapa de calor sem plugin: círculos translúcidos grandes que se acumulam visualmente onde há mais concorrentes perto.
        L.circle([p.latitude!, p.longitude!], { radius: heatOuterRadius, color: 'transparent', fillColor: '#ef4444', fillOpacity: 0.15 }).addTo(map)
        L.circle([p.latitude!, p.longitude!], { radius: heatInnerRadius, color: 'transparent', fillColor: '#f59e0b', fillOpacity: 0.25 }).addTo(map)
      } else {
        L.circleMarker([p.latitude!, p.longitude!], { radius: 7, color: '#1d4ed8', fillColor: '#3b82f6', fillOpacity: 0.9, weight: 1 })
          .bindTooltip(p.name ?? 'Concorrente')
          .addTo(map)
      }
    }
    const target = valid.find((p) => p.is_target)
    if (target) {
      L.circleMarker([target.latitude!, target.longitude!], { radius: 9, color: '#065f46', fillColor: '#10b981', fillOpacity: 1, weight: 2 })
        .bindTooltip(target.name ?? 'Seu negócio')
        .addTo(map)
    }
    if (bounds.isValid()) map.fitBounds(bounds, { padding: [24, 24], maxZoom: 15 })
    return () => {
      map.remove()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pinsKey, heat])

  return <div ref={ref} className="h-[300px] w-full overflow-hidden rounded-[24px] border shadow-lg shadow-black/10" aria-label={heat ? 'Mapa de calor dos concorrentes' : 'Mapa de locais'} />
}

export function LocationsHeatTabs({
  placeId,
  lat,
  lng,
  primaryCategory,
  targetName,
  gmbLocationId,
}: {
  placeId: string | null
  lat: number | null
  lng: number | null
  primaryCategory: string | null
  targetName: string | null
  gmbLocationId?: number | null
}) {
  const queryClient = useQueryClient()
  const [tab, setTab] = useState<Tab>('locais')

  const scan = useQuery({
    queryKey: ['gbp-competitor-scan-latest', placeId],
    queryFn: () => getLatestCompetitorScan(placeId!),
    enabled: !!placeId,
    refetchInterval: (q) => (q.state.data?.status === 'pending' || q.state.data?.status === 'running' ? 4000 : false),
  })
  const items = useQuery({
    queryKey: ['gbp-competitor-scan-items', scan.data?.id],
    queryFn: () => getCompetitorScanItems(scan.data!.id),
    enabled: scan.data?.status === 'done' && !!scan.data?.id,
  })
  const start = useMutation({
    mutationFn: () => requestCompetitorScan({ placeId: placeId!, centerLat: lat!, centerLng: lng!, primaryCategory, targetName, gmbLocationId }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['gbp-competitor-scan-latest', placeId] }),
  })
  // Sem isso, uma falha (login expirado, validação, rede) fazia o botão voltar pro estado vazio em
  // silêncio — parecia que nada tinha acontecido (relatado pelo Admin 2026-10-29: "aparece
  // analisando rapidamente, mas não acontece a análise").
  const startError = start.isError ? (start.error instanceof Error ? start.error.message : 'Não foi possível iniciar a análise.') : null

  if (!placeId || lat == null || lng == null) return null
  const busy = scan.data?.status === 'pending' || scan.data?.status === 'running' || start.isPending
  const pins = items.data ?? []

  return (
    <section aria-labelledby="locmap-title" className="space-y-2">
      <h2 id="locmap-title" className="sr-only">Mapa de locais e calor dos concorrentes</h2>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-3">
          <button
            type="button"
            className={`h-[39px] rounded-2xl px-4 text-sm font-semibold transition-colors ${tab === 'locais' ? 'bg-emerald-600 text-white shadow-[0_4px_16px_rgba(16,185,129,.3)]' : 'border-2 border-[#E2E8F0] bg-white text-[#4A5568]'}`}
            onClick={() => setTab('locais')}
          >
            Mapa de Locais
          </button>
          <button
            type="button"
            className={`h-[39px] rounded-2xl px-4 text-sm font-semibold transition-colors ${tab === 'calor' ? 'bg-emerald-600 text-white shadow-[0_4px_16px_rgba(16,185,129,.3)]' : 'border-2 border-[#E2E8F0] bg-white text-[#4A5568]'}`}
            onClick={() => setTab('calor')}
          >
            Mapa de Calor
          </button>
        </div>
        {scan.data?.status === 'done' && (
          <Button size="sm" variant="outline" onClick={() => start.mutate()} disabled={busy}>
            <RefreshCw className={`size-3.5 ${busy ? 'animate-spin' : ''}`} aria-hidden /> Atualizar concorrentes
          </Button>
        )}
      </div>

      {!scan.data && !scan.isLoading && (
        <div className="flex h-[300px] flex-col items-center justify-center gap-2 rounded-[24px] border border-dashed text-sm text-muted-foreground">
          <p>Ainda não coletamos os concorrentes deste negócio.</p>
          {startError && <p className="text-red-600">{startError}</p>}
          <Button size="sm" onClick={() => start.mutate()} disabled={start.isPending}>
            {start.isPending ? 'Analisando…' : startError ? 'Tentar de novo' : 'Analisar concorrentes'}
          </Button>
        </div>
      )}
      {busy && (
        <div className="flex h-[300px] items-center justify-center rounded-[24px] border text-sm text-muted-foreground">
          Coletando concorrentes no Google…
        </div>
      )}
      {scan.data?.status === 'error' && (
        <div className="flex h-[300px] flex-col items-center justify-center gap-2 rounded-[24px] border border-dashed text-sm text-muted-foreground">
          <p>{scan.data.error ?? 'Não foi possível coletar os concorrentes.'}</p>
          <Button size="sm" variant="outline" onClick={() => start.mutate()} disabled={start.isPending}>Tentar de novo</Button>
        </div>
      )}
      {scan.data?.status === 'done' && !busy && <Map pins={pins} heat={tab === 'calor'} />}
    </section>
  )
}
