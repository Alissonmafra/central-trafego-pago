import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { rankColor } from '@/lib/ranking/colors'
import { positionColor } from '@/lib/ranking/local-spec'

export interface RankingMapPoint {
  lat: number
  lng: number
  rank: number | null
  top?: { title: string | null; rank: number | null }[]
}

function escapeHtml(s: string | null | undefined) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c)
}

function popupHtml(p: RankingMapPoint) {
  const head = `<strong>Posição do seu negócio: ${p.rank ?? 'fora do ranking'}</strong>`
  const rows = (p.top ?? []).slice(0, 3).map((t) => `<div>${t.rank ?? '–'}. ${escapeHtml(t.title)}</div>`).join('')
  return `${head}${rows ? `<div style="margin-top:6px;font-size:12px">${rows}</div>` : ''}`
}

export function RankingMap({
  center,
  radiusKm,
  points,
  labels = false,
  className = 'h-96 w-full overflow-hidden rounded-lg border',
}: {
  center: { lat: number; lng: number }
  radiusKm: number
  points: RankingMapPoint[]
  labels?: boolean
  className?: string
}) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!ref.current) return
    const map = L.map(ref.current, { zoomControl: false }).setView([center.lat, center.lng], 12)
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
    }).addTo(map)
    L.control.zoom({ position: 'bottomright' }).addTo(map)

    // Distância entre pontos vizinhos da grade. O círculo de cada ponto cobre cerca de metade dela.
    const size = Math.max(1, Math.round(Math.sqrt(points.length)))
    const half = Math.max(1, Math.floor(size / 2))
    const cellRadiusM = ((radiusKm * 1000) / half) * 0.45

    const bounds = L.latLngBounds([])
    for (const p of points) {
      const color = labels ? positionColor(p.rank) : rankColor(p.rank)
      L.circle([p.lat, p.lng], { radius: cellRadiusM, color, fillColor: color, fillOpacity: 0.55, weight: 1 })
        .bindPopup(popupHtml(p))
        .addTo(map)
      if (labels) {
        const text = p.rank == null || p.rank > 20 ? '20+' : String(p.rank)
        L.marker([p.lat, p.lng], {
          icon: L.divIcon({
            className: '',
            iconSize: [30, 30],
            iconAnchor: [15, 15],
            html: `<div style="width:30px;height:30px;border-radius:9999px;background:${color};color:#fff;border:2px solid #fff;box-shadow:0 1px 3px rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center;font:600 12px/1 system-ui,sans-serif">${text}</div>`,
          }),
        })
          .bindPopup(popupHtml(p))
          .addTo(map)
      }
      bounds.extend([p.lat, p.lng])
    }
    L.circleMarker([center.lat, center.lng], { radius: 7, color: '#111827', fillColor: '#4f46e5', fillOpacity: 1, weight: 2 })
      .bindTooltip('Seu negócio')
      .addTo(map)
    if (bounds.isValid()) map.fitBounds(bounds, { padding: [24, 24] })

    return () => {
      map.remove()
    }
  }, [center.lat, center.lng, radiusKm, points, labels])

  return <div ref={ref} className={className} aria-label="Mapa com as posições do negócio na grade" />
}
