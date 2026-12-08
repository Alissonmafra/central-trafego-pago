import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

export function LocationMap({ lat, lng, title }: { lat: number; lng: number; title: string }) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!ref.current) return
    const map = L.map(ref.current).setView([lat, lng], 15)
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '&copy; OpenStreetMap', maxZoom: 19 }).addTo(map)
    L.circleMarker([lat, lng], { radius: 9, color: '#111827', fillColor: '#4f46e5', fillOpacity: 1, weight: 2 }).bindTooltip(title).addTo(map)
    return () => {
      map.remove()
    }
  }, [lat, lng, title])

  return <div ref={ref} className="h-72 w-full overflow-hidden rounded-lg border" aria-label={`Mapa de ${title}`} />
}
