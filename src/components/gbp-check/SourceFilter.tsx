// Filtro de origem dos perfis: próprios (conferência manual) ou externos (dados públicos).
export type ProfileSource = 'own' | 'external'

export function SourceFilter({ value, onChange }: { value: ProfileSource; onChange: (v: ProfileSource) => void }) {
  const options: { key: ProfileSource; label: string; disabled: boolean }[] = [
    { key: 'own', label: 'Meus perfis', disabled: false },
    { key: 'external', label: 'Perfis externos', disabled: false },
  ]
  return (
    <div role="radiogroup" aria-label="Origem dos perfis" className="inline-flex overflow-hidden rounded-md border text-xs">
      {options.map((o) => (
        <button
          key={o.key}
          type="button"
          role="radio"
          aria-checked={value === o.key}
          disabled={o.disabled}
          title={o.disabled ? 'Disponível na etapa de perfis externos' : undefined}
          onClick={() => onChange(o.key)}
          className={`px-3 py-1.5 font-medium transition-colors ${value === o.key ? 'bg-foreground text-background' : 'text-muted-foreground hover:bg-muted'} ${o.disabled ? 'cursor-not-allowed opacity-50' : ''}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
