import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { AppShell } from '@/components/layout/AppShell'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { ArrowLeft, Search } from 'lucide-react'
import { getGbpCategoryCatalog, getGbpChecklistLocations } from '@/lib/api'
import { clientsByCategory } from '@/lib/gbp/categories'
import { TrendsPanel } from '@/components/gbp/TrendsPanel'

// 6.4 Pesquisar categoria: catálogo oficial do Google, com os clientes da agência que usam cada uma.
export default function GbpCategorias() {
  const [search, setSearch] = useState('')
  const [term, setTerm] = useState('')
  const catalog = useQuery({ queryKey: ['gbp-category-catalog', term], queryFn: () => getGbpCategoryCatalog(term) })
  const locations = useQuery({ queryKey: ['gbp-checklist-locations'], queryFn: getGbpChecklistLocations })

  const usage = useMemo(() => {
    const map = clientsByCategory((locations.data ?? []) as Parameters<typeof clientsByCategory>[0])
    const byLower = new Map<string, { primary: string[]; additional: string[] }>()
    for (const [name, v] of map) byLower.set(name.toLowerCase(), v)
    return byLower
  }, [locations.data])

  return (
    <AppShell title="Pesquisar categoria" subtitle="Categorias oficiais do Google e os clientes da agência que as usam">
      <Link to="/gbp" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Google Meu Negócio
      </Link>

      <form
        className="mb-4 flex max-w-md items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          setTerm(search)
        }}
      >
        <div className="relative w-full">
          <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" aria-hidden />
          <Input className="pl-8" placeholder="Buscar categoria (ex.: padaria)" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Buscar categoria" />
        </div>
      </form>

      <div className="mb-4">
        <TrendsPanel />
      </div>

      {catalog.isLoading && <Skeleton className="h-48 w-full" />}
      {!catalog.isLoading && (catalog.data ?? []).length === 0 && <p className="py-12 text-center text-sm text-muted-foreground">Nenhuma categoria encontrada.</p>}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {(catalog.data ?? []).map((c) => {
          const u = usage.get(c.display_name.toLowerCase())
          const clients = u ? [...u.primary.map((t) => ({ t, kind: 'principal' })), ...u.additional.map((t) => ({ t, kind: 'adicional' }))] : []
          return (
            <article key={c.gcid} className="rounded-lg border bg-card p-4">
              <h2 className="font-semibold">{c.display_name}</h2>
              <p className="mt-1 break-all font-mono text-[11px] text-muted-foreground">categories/{c.gcid}</p>
              <p className="mt-2 text-xs text-muted-foreground">
                {clients.length === 0 ? 'Nenhum cliente da agência usa esta categoria.' : `${clients.length} uso(s) entre os clientes`}
              </p>
              {clients.length > 0 && (
                <ul className="mt-2 flex flex-wrap gap-1.5 text-xs">
                  {clients.map((x) => (
                    <li key={`${x.kind}-${x.t}`} className={`rounded-full border px-2 py-0.5 ${x.kind === 'principal' ? 'border-primary text-primary' : ''}`}>
                      {x.t} <span className="opacity-70">· {x.kind}</span>
                    </li>
                  ))}
                </ul>
              )}
            </article>
          )
        })}
      </div>
    </AppShell>
  )
}
