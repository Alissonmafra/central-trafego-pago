import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

export interface MapPin {
  lat: number
  lng: number
  label: string
  subject?: boolean
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c)
}

export function CompetitorsMap({ pins, className = 'h-80 w-full overflow-hidden rounded-lg border' }: { pins: MapPin[]; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  // Chave estável pelo conteúdo: "pins" costuma ser um array novo a cada render do componente pai,
  // o que recriaria o mapa Leaflet (e deixava referências soltas, causando erro de _leaflet_pos) a cada render.
  const pinsKey = pins.map((p) => `${p.lat},${p.lng},${p.label},${p.subject ? 1 : 0}`).join('|')

  useEffect(() => {
    if (!ref.current || pins.length === 0) return
    const map = L.map(ref.current).setView([pins[0].lat, pins[0].lng], 13)
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '&copy; OpenStreetMap', maxZoom: 19 }).addTo(map)
    const bounds = L.latLngBounds([])
    for (const p of pins) {
      L.circleMarker([p.lat, p.lng], p.subject
        ? { radius: 9, color: '#111827', fillColor: '#4f46e5', fillOpacity: 1, weight: 2 }
        : { radius: 6, color: '#1d4ed8', fillColor: '#3b82f6', fillOpacity: 0.9, weight: 1 })
        .bindTooltip(escapeHtml(p.label))
        .addTo(map)
      bounds.extend([p.lat, p.lng])
    }
    if (bounds.isValid()) map.fitBounds(bounds, { padding: [24, 24], maxZoom: 15 })
    return () => {
      map.remove()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pinsKey])

  return <div ref={ref} className={className} aria-label="Mapa com os locais analisados" />
}
