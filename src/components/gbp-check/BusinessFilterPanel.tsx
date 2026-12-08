import { Button } from '@/components/ui/button'
import { EMPTY_FILTERS, type BusinessFilters, type TriState } from '@/lib/gbp/business-filters'

function TriToggle({ label, value, onChange }: { label: string; value: TriState; onChange: (v: TriState) => void }) {
  return (
    <div className="space-y-1">
      <div className="text-xs font-medium text-muted-foreground">{label}</div>
      <div className="inline-flex overflow-hidden rounded-md border text-xs">
        {([['any', 'Todos'], ['yes', 'Possui'], ['no', 'Não possui']] as const).map(([v, l]) => (
          <button
            key={v}
            type="button"
            className={`px-2 py-1 font-medium ${value === v ? 'bg-foreground text-background' : 'text-muted-foreground hover:bg-muted'}`}
            onClick={() => onChange(v)}
          >
            {l}
          </button>
        ))}
      </div>
    </div>
  )
}

export function BusinessFilterPanel({ filters, onChange }: { filters: BusinessFilters; onChange: (f: BusinessFilters) => void }) {
  const set = <K extends keyof BusinessFilters>(key: K, value: BusinessFilters[K]) => onChange({ ...filters, [key]: value })
  return (
    <div className="space-y-4 rounded-lg border bg-card p-4">
      <h2 className="text-sm font-semibold">Filtros avançados</h2>
      <TriToggle label="Telefone" value={filters.phone} onChange={(v) => set('phone', v)} />
      <TriToggle label="Website" value={filters.website} onChange={(v) => set('website', v)} />
      <TriToggle label="Perfil verificado" value={filters.verified} onChange={(v) => set('verified', v)} />
      <TriToggle label="Categorias adicionais" value={filters.additionalCategories} onChange={(v) => set('additionalCategories', v)} />
      <div className="space-y-1">
        <div className="text-xs font-medium text-muted-foreground">Atendimento na região (S.A.B.)</div>
        <div className="inline-flex overflow-hidden rounded-md border text-xs">
          {([['any', 'Todos'], ['only', 'Só S.A.B.'], ['hide', 'Ocultar S.A.B.']] as const).map(([v, l]) => (
            <button
              key={v}
              type="button"
              className={`px-2 py-1 font-medium ${filters.sab === v ? 'bg-foreground text-background' : 'text-muted-foreground hover:bg-muted'}`}
              onClick={() => set('sab', v)}
            >
              {l}
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className="space-y-1 text-xs">
          <span className="text-muted-foreground">Nota de</span>
          <input type="number" min={0} max={5} step={0.1} className="h-8 w-full rounded-md border bg-background px-2" value={filters.ratingMin ?? ''} onChange={(e) => set('ratingMin', e.target.value === '' ? null : Number(e.target.value))} />
        </label>
        <label className="space-y-1 text-xs">
          <span className="text-muted-foreground">até</span>
          <input type="number" min={0} max={5} step={0.1} className="h-8 w-full rounded-md border bg-background px-2" value={filters.ratingMax ?? ''} onChange={(e) => set('ratingMax', e.target.value === '' ? null : Number(e.target.value))} />
        </label>
        <label className="space-y-1 text-xs">
          <span className="text-muted-foreground">Avaliações de</span>
          <input type="number" min={0} className="h-8 w-full rounded-md border bg-background px-2" value={filters.reviewsMin ?? ''} onChange={(e) => set('reviewsMin', e.target.value === '' ? null : Number(e.target.value))} />
        </label>
        <label className="space-y-1 text-xs">
          <span className="text-muted-foreground">até</span>
          <input type="number" min={0} className="h-8 w-full rounded-md border bg-background px-2" value={filters.reviewsMax ?? ''} onChange={(e) => set('reviewsMax', e.target.value === '' ? null : Number(e.target.value))} />
        </label>
      </div>
      <Button size="sm" variant="ghost" className="w-full" onClick={() => onChange(EMPTY_FILTERS)}>Limpar filtros</Button>
    </div>
  )
}
