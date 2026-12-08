import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

export interface RankingHeatPin {
  placeId: string
  name: string
  lat: number
  lng: number
  isTarget: boolean
}

type Tab = 'locais' | 'calor'

function Map({ pins, heat }: { pins: RankingHeatPin[]; heat: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const pinsKey = pins.map((p) => `${p.placeId}:${p.lat}:${p.lng}:${p.isTarget}`).join('|')

  useEffect(() => {
    if (!ref.current || pins.length === 0) return
    const map = L.map(ref.current, { zoomControl: false }).setView([pins[0].lat, pins[0].lng], 13)
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '&copy; OpenStreetMap', maxZoom: 19 }).addTo(map)
    L.control.zoom({ position: 'bottomright' }).addTo(map)
    const bounds = L.latLngBounds(pins.map((p) => [p.lat, p.lng] as [number, number]))
    const diagonalM = bounds.isValid() ? bounds.getNorthWest().distanceTo(bounds.getSouthEast()) : 2000
    const heatOuterRadius = Math.max(150, diagonalM * 0.05)
    const heatInnerRadius = heatOuterRadius * 0.4

    for (const p of pins) {
      if (p.isTarget) continue
      if (heat) {
        L.circle([p.lat, p.lng], { radius: heatOuterRadius, color: 'transparent', fillColor: '#ef4444', fillOpacity: 0.15 }).addTo(map)
        L.circle([p.lat, p.lng], { radius: heatInnerRadius, color: 'transparent', fillColor: '#f59e0b', fillOpacity: 0.25 }).addTo(map)
      } else {
        L.circleMarker([p.lat, p.lng], { radius: 7, color: '#1d4ed8', fillColor: '#3b82f6', fillOpacity: 0.9, weight: 1 }).bindTooltip(p.name).addTo(map)
      }
    }
    const target = pins.find((p) => p.isTarget)
    if (target) {
      L.circleMarker([target.lat, target.lng], { radius: 9, color: '#065f46', fillColor: '#10b981', fillOpacity: 1, weight: 2 }).bindTooltip(target.name).addTo(map)
    }
    if (bounds.isValid()) map.fitBounds(bounds, { padding: [24, 24], maxZoom: 15 })
    return () => {
      map.remove()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pinsKey, heat])

  return <div ref={ref} className="h-[320px] w-full overflow-hidden rounded-lg border" aria-label={heat ? 'Mapa de calor dos concorrentes' : 'Mapa de localizações'} />
}

// Doc 18 §8.2: segundo mapa, abaixo da tabela, com mapa de calor e um pino por negócio encontrado.
export function RankingHeatMap({ pins }: { pins: RankingHeatPin[] }) {
  const [tab, setTab] = useState<Tab>('locais')
  if (pins.length === 0) return null
  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">Mapa de localizações ({pins.length})</h2>
        <div className="flex gap-2">
          <button type="button" className={`rounded-md px-3 py-1 text-xs font-medium ${tab === 'locais' ? 'bg-primary text-primary-foreground' : 'border text-muted-foreground'}`} onClick={() => setTab('locais')}>Mapa de locais</button>
          <button type="button" className={`rounded-md px-3 py-1 text-xs font-medium ${tab === 'calor' ? 'bg-primary text-primary-foreground' : 'border text-muted-foreground'}`} onClick={() => setTab('calor')}>Mapa de calor</button>
        </div>
      </div>
      <Map pins={pins} heat={tab === 'calor'} />
    </section>
  )
}
