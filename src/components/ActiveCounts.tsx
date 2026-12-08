interface Item {
  label: string
  active: number
  running: number
}

/** Totais de ativos (ligados na plataforma e dentro do prazo) e quantos estão veiculando agora. */
export function ActiveCounts({ items, loading }: { items: Item[]; loading?: boolean }) {
  return (
    <dl className="flex flex-wrap gap-3">
      {items.map((i) => (
        <div key={i.label} className="rounded-lg border px-4 py-2.5" title="Ativos: ligados na plataforma e dentro do prazo. Rodando: veiculando agora.">
          <dt className="text-xs text-muted-foreground">{i.label}</dt>
          <dd className="flex items-baseline gap-2">
            <span className="text-2xl font-semibold tabular-nums">{loading ? '…' : i.active}</span>
            <span className="text-xs text-emerald-700 dark:text-emerald-400">{loading ? '' : `${i.running} rodando`}</span>
          </dd>
        </div>
      ))}
    </dl>
  )
}
