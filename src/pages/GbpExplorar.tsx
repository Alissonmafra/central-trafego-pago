import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { AppShell } from '@/components/layout/AppShell'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { ArrowLeft, Download } from 'lucide-react'
import { getGbpPreAnalyses } from '@/lib/api'

interface Found {
  key: string
  name: string
  address: string
  category: string
  rating: number | null
  reviews: number | null
  search: string
}

const toCsv = (rows: Found[]) => {
  const head = ['Nome', 'Endereço', 'Categoria', 'Nota', 'Avaliações', 'Busca']
  const esc = (v: string | number | null) => `"${String(v ?? '').replace(/"/g, '""')}"`
  return [head.join(','), ...rows.map((r) => [r.name, r.address, r.category, r.rating, r.reviews, r.search].map(esc).join(','))].join('\n')
}

// 2.6 Explorar negócios: locais encontrados nas buscas feitas, com filtros e exportação.
export default function GbpExplorar() {
  const analyses = useQuery({ queryKey: ['gbp-pre-analyses'], queryFn: getGbpPreAnalyses })
  const [text, setText] = useState('')
  const [category, setCategory] = useState('')
  const [minRating, setMinRating] = useState('')
  const [sort, setSort] = useState<'rating' | 'reviews' | 'name'>('reviews')

  const found = useMemo<Found[]>(() => {
    const out = new Map<string, Found>()
    for (const a of analyses.data ?? []) {
      if (a.status !== 'done') continue
      for (const c of a.result?.candidates ?? []) {
        if (out.has(c.placeId)) continue
        out.set(c.placeId, { key: c.placeId, name: c.name ?? 'Sem nome', address: c.address ?? '', category: c.category ?? '', rating: c.rating ?? null, reviews: c.review_count ?? null, search: a.query })
      }
    }
    return [...out.values()]
  }, [analyses.data])

  const categories = useMemo(() => [...new Set(found.map((f) => f.category).filter(Boolean))].sort(), [found])
  const rows = useMemo(() => {
    const q = text.trim().toLowerCase()
    const min = Number(minRating.replace(',', '.'))
    return found
      .filter((f) => !q || f.name.toLowerCase().includes(q) || f.address.toLowerCase().includes(q))
      .filter((f) => !category || f.category === category)
      .filter((f) => !minRating || (f.rating != null && f.rating >= min))
      .sort((a, b) => {
        if (sort === 'name') return a.name.localeCompare(b.name)
        if (sort === 'rating') return (b.rating ?? 0) - (a.rating ?? 0)
        return (b.reviews ?? 0) - (a.reviews ?? 0)
      })
  }, [found, text, category, minRating, sort])

  const download = () => {
    const blob = new Blob([toCsv(rows)], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = 'negocios-explorados.csv'
    a.click()
    URL.revokeObjectURL(a.href)
  }

  return (
    <AppShell title="Explorar negócios" subtitle="Negócios encontrados nas buscas por segmento e região">
      <Link to="/gbp" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Google Meu Negócio
      </Link>

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <Input className="w-64" placeholder="Buscar nome ou endereço" value={text} onChange={(e) => setText(e.target.value)} aria-label="Buscar negócio" />
        <label className="space-y-1 text-sm">
          <span className="font-medium">Categoria</span>
          <select className="h-9 w-48 rounded-md border bg-background px-2" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">Todas</option>
            {categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
        <label className="space-y-1 text-sm">
          <span className="font-medium">Nota mínima</span>
          <Input className="w-24" inputMode="decimal" value={minRating} onChange={(e) => setMinRating(e.target.value)} placeholder="4,5" />
        </label>
        <label className="space-y-1 text-sm">
          <span className="font-medium">Ordenar por</span>
          <select className="h-9 w-40 rounded-md border bg-background px-2" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}>
            <option value="reviews">Avaliações</option>
            <option value="rating">Nota</option>
            <option value="name">Nome</option>
          </select>
        </label>
        <Button size="sm" variant="outline" onClick={download} disabled={rows.length === 0}><Download className="size-3.5" aria-hidden /> Exportar CSV</Button>
      </div>

      {analyses.isLoading && <Skeleton className="h-64 w-full" />}
      {!analyses.isLoading && found.length === 0 && <p className="py-12 text-center text-sm text-muted-foreground">Ainda não há negócios. Faça uma busca em Pré-análise de perfil, como "hotéis em Cidade Exemplo MG".</p>}

      {rows.length > 0 && (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-left text-xs text-muted-foreground">
              <tr><th className="px-3 py-2 font-medium">Nome</th><th className="px-3 py-2 font-medium">Endereço</th><th className="px-3 py-2 font-medium">Categoria</th><th className="px-3 py-2 text-right font-medium">Nota</th><th className="px-3 py-2 text-right font-medium">Avaliações</th><th className="px-3 py-2 font-medium">Busca</th></tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.key} className="border-t">
                  <td className="px-3 py-2 font-medium">{r.name}</td>
                  <td className="px-3 py-2 text-muted-foreground">{r.address}</td>
                  <td className="px-3 py-2">{r.category || '—'}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{r.rating ?? '—'}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{r.reviews ?? '—'}</td>
                  <td className="px-3 py-2 text-xs text-muted-foreground">{r.search}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-3 text-xs text-muted-foreground">Telefone e site não entram nesta lista, porque a busca não os devolve.</p>
    </AppShell>
  )
}
