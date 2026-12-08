// Gráfico polar em anéis (doc 25, §2): um anel por item, verde quando "Sim", vermelho quando "Não", cinza tracejado sem resposta.
export function ManualCheckRings({ items }: { items: { key: string; label: string; answer: boolean | null }[] }) {
  const cx = 100
  const cy = 100
  const outer = 92
  const inner = 28
  const step = (outer - inner) / items.length

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="flex items-center gap-4 text-xs font-medium">
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full" style={{ background: '#00AA66' }} /> Verificado</span>
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full" style={{ background: '#D33D44' }} /> Não verificado</span>
      </div>
      <svg viewBox="0 0 200 200" className="size-56" role="img" aria-label="Itens verificados por anel">
        {items.map((item, i) => {
          const r = outer - i * step - step / 2
          const color = item.answer === true ? '#00AA66' : item.answer === false ? '#D33D44' : undefined
          return (
            <circle
              key={item.key}
              cx={cx}
              cy={cy}
              r={r}
              className={color ? undefined : 'stroke-muted-foreground/30'}
              style={color ? { stroke: color } : undefined}
              strokeWidth={step * 0.72}
              strokeDasharray={color ? undefined : '4 4'}
              fill="none"
            >
              <title>{`${item.label}: ${item.answer === true ? 'Verificado' : item.answer === false ? 'Não verificado' : 'Sem resposta'}`}</title>
            </circle>
          )
        })}
      </svg>
    </div>
  )
}
