import { useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { Input } from '@/components/ui/input'
import type { GbpCheckLocation } from '@/types'

export function LocationPicker({
  locations,
  selectedId,
  onSelect,
}: {
  locations: GbpCheckLocation[]
  selectedId: number | null
  onSelect: (id: number) => void
}) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const selected = locations.find((l) => l.id === selectedId)
  const matches = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return locations.slice(0, 50)
    return locations
      .filter((l) => [l.title, l.locality, l.administrative_area, l.primary_phone].some((v) => v?.toLowerCase().includes(q)))
      .slice(0, 50)
  }, [locations, query])

  return (
    <div className="relative w-full max-w-md">
      <label htmlFor="gbp-location-search" className="sr-only">
        Buscar localização
      </label>
      <div className="relative">
        <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" aria-hidden />
        <Input
          id="gbp-location-search"
          role="combobox"
          aria-expanded={open}
          aria-controls="gbp-location-list"
          autoComplete="off"
          className="pl-8"
          placeholder="Buscar por nome, cidade ou telefone"
          value={open || query ? query : (selected?.title ?? '')}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onChange={(e) => {
            setQuery(e.target.value)
            setOpen(true)
          }}
        />
      </div>
      {open && (
        <ul id="gbp-location-list" role="listbox" className="absolute z-20 mt-1 max-h-72 w-full overflow-auto rounded-md border bg-popover p-1 shadow-md">
          {matches.length === 0 && <li className="px-2 py-2 text-sm text-muted-foreground">Nenhuma localização encontrada.</li>}
          {matches.map((l) => (
            <li key={l.id} role="option" aria-selected={l.id === selectedId}>
              <button
                type="button"
                className="w-full rounded px-2 py-2 text-left text-sm hover:bg-muted"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onSelect(l.id)
                  setQuery('')
                  setOpen(false)
                }}
              >
                <div className="font-medium">{l.title}</div>
                <div className="text-xs text-muted-foreground">
                  {[l.locality, l.administrative_area].filter(Boolean).join(' · ') || 'Sem cidade'}
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
