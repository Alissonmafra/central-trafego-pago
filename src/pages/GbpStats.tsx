import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import { AppShell } from '@/components/layout/AppShell'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { getGbpPortfolio } from '@/lib/api'
import { BAND_BG, BAND_LABEL, bandFromScore } from '@/components/gbp-check/bands'
import type { GbpPortfolioRow } from '@/types'

const PAGE = 20

function topCounts(values: (string | null)[], n = 10) {
  const map = new Map<string, number>()
  for (const v of values) if (v) map.set(v, (map.get(v) ?? 0) + 1)
  return [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, n)
}

function Bars({ title, data }: { title: string; data: [string, number][] }) {
  const max = Math.max(1, ...data.map((d) => d[1]))
  return (
    <div className="rounded-lg border bg-card p-4">
      <h2 className="mb-3 text-sm font-semibold">{title}</h2>
      {data.length === 0 && <p className="text-sm text-muted-foreground">Sem dados.</p>}
      <ul className="space-y-2">
        {data.map(([label, count]) => (
          <li key={label} className="text-xs">
            <div className="mb-0.5 flex justify-between gap-2">
              <span className="truncate">{label}</span>
              <span className="tabular-nums text-muted-foreground">{count}</span>
            </div>
            <div className="h-2 overflow-hidden rounded bg-muted" aria-hidden>
              <div className="h-full bg-primary" style={{ width: `${(count / max) * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}

export default function GbpStats() {
  const navigate = useNavigate()
  const portfolio = useQuery({ queryKey: ['gbp-portfolio'], queryFn: getGbpPortfolio })
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState<'score_desc' | 'score_asc' | 'name'>('score_asc')
  const [page, setPage] = useState(0)
  const [referenceTime] = useState(() => Date.now())

  const managed = useMemo(() => (portfolio.data ?? []).filter((r) => r.is_managed), [portfolio.data])
  const scored = managed.filter((r) => r.score !== null)
  const avgScore = scored.length ? Math.round(scored.reduce((a, r) => a + (r.score ?? 0), 0) / scored.length) : null
  const bandCounts = {
    weak: scored.filter((r) => bandFromScore(r.score!) === 'weak').length,
    fair: scored.filter((r) => bandFromScore(r.score!) === 'fair').length,
    good: scored.filter((r) => bandFromScore(r.score!) === 'good').length,
  }
  const worsened = scored.filter((r) => (r.delta ?? 0) < 0 && r.checked_at && referenceTime - new Date(r.checked_at).getTime() < 7 * 86_400_000)

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    const rows = managed.filter((r) => !q || r.title.toLowerCase().includes(q) || (r.locality ?? '').toLowerCase().includes(q))
    const sorted: GbpPortfolioRow[] = [...rows]
    sorted.sort((a, b) => {
      if (sort === 'name') return a.title.localeCompare(b.title)
      const av = a.score ?? Infinity
      const bv = b.score ?? Infinity
      return sort === 'score_asc' ? av - bv : (b.score ?? -1) - (a.score ?? -1)
    })
    return sorted
  }, [managed, search, sort])

  const pageRows = filtered.slice(page * PAGE, page * PAGE + PAGE)
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE))

  return (
    <AppShell title="Estatísticas de uso" subtitle="Saúde dos locais gerenciados pela agência">
      <Link to="/gbp-check" className="mb-3 inline-block text-sm text-muted-foreground hover:text-foreground">← GBP Check</Link>

      {portfolio.isLoading && <Skeleton className="h-72 w-full rounded-lg" />}
      {portfolio.isError && <p role="alert" className="text-sm text-red-600">Não foi possível carregar os dados da carteira.</p>}

      {!portfolio.isLoading && managed.length === 0 && (
        <p className="py-16 text-center text-sm text-muted-foreground">Nenhum local gerenciado. Sincronize os perfis em Google Meu Negócio.</p>
      )}

      {managed.length > 0 && (
        <>
          <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-5">
            <Kpi label="Locais gerenciados" value={String(managed.length)} />
            <Kpi label="Média da carteira" value={avgScore !== null ? String(avgScore) : '—'} />
            <Kpi label="Fraco / Razoável / Bom" value={`${bandCounts.weak} / ${bandCounts.fair} / ${bandCounts.good}`} />
            <Kpi label="Piorou na semana" value={String(worsened.length)} tone={worsened.length ? 'bad' : undefined} />
            <Kpi label="Alterações pendentes" value={String(managed.reduce((a, r) => a + r.pending_changes, 0))} tone={managed.some((r) => r.pending_changes) ? 'bad' : undefined} />
          </div>

          <div className="mb-6 grid gap-4 md:grid-cols-2">
            <Bars title="Categorias mais frequentes" data={topCounts(managed.map((r) => r.primary_category))} />
            <Bars title="Cidades com mais locais" data={topCounts(managed.map((r) => r.locality))} />
          </div>

          <div className="mb-3 flex flex-wrap items-center gap-2">
            <Input className="max-w-xs" placeholder="Buscar por nome ou cidade" value={search} onChange={(e) => { setSearch(e.target.value); setPage(0) }} />
            <select
              className="h-9 rounded-md border bg-background px-2 text-sm"
              value={sort}
              aria-label="Ordenar"
              onChange={(e) => setSort(e.target.value as typeof sort)}
            >
              <option value="score_asc">Nota: menor primeiro</option>
              <option value="score_desc">Nota: maior primeiro</option>
              <option value="name">Nome</option>
            </select>
            <span className="ml-auto text-xs text-muted-foreground">{filtered.length} local(is)</span>
          </div>

          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Local</TableHead>
                  <TableHead className="text-right">Nota</TableHead>
                  <TableHead className="text-right">Variação</TableHead>
                  <TableHead className="text-right">Avaliações</TableHead>
                  <TableHead className="text-right">Sem resposta</TableHead>
                  <TableHead className="text-right">Dias sem post</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pageRows.map((r) => (
                  <TableRow key={r.gmb_location_id} className="cursor-pointer" onClick={() => navigate(`/gbp-check?loc=${r.gmb_location_id}`)}>
                    <TableCell>
                      <div className="font-medium">{r.title}</div>
                      <div className="text-xs text-muted-foreground">{r.locality ?? 'Sem cidade'}</div>
                    </TableCell>
                    <TableCell className="text-right">
                      {r.score !== null && r.band ? (
                        <span className="inline-flex items-center gap-1.5 tabular-nums">
                          <span className={`size-2 rounded-full ${BAND_BG[bandFromScore(r.score)]}`} aria-hidden />
                          {Math.round(r.score)} <span className="text-xs text-muted-foreground">{BAND_LABEL[bandFromScore(r.score)]}</span>
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground">Sem análise</span>
                      )}
                    </TableCell>
                    <TableCell className={`text-right tabular-nums ${(r.delta ?? 0) < 0 ? 'text-red-600' : (r.delta ?? 0) > 0 ? 'text-emerald-600' : ''}`}>
                      {r.delta === null ? '—' : `${r.delta > 0 ? '+' : ''}${Math.round(r.delta)}`}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{r.total_reviews ?? 0}</TableCell>
                    <TableCell className="text-right tabular-nums">{r.unanswered ?? 0}</TableCell>
                    <TableCell className="text-right tabular-nums">{r.days_since_post ?? '—'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {pages > 1 && (
            <div className="mt-3 flex items-center justify-end gap-2 text-sm">
              <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>Anterior</Button>
              <span className="text-xs text-muted-foreground">Página {page + 1} de {pages}</span>
              <Button variant="outline" size="sm" disabled={page >= pages - 1} onClick={() => setPage((p) => p + 1)}>Próxima</Button>
            </div>
          )}
        </>
      )}
    </AppShell>
  )
}

function Kpi({ label, value, tone }: { label: string; value: string; tone?: 'bad' }) {
  return (
    <div className="rounded-lg border bg-card p-3">
      <div className={`text-lg font-semibold tabular-nums ${tone === 'bad' ? 'text-red-600' : ''}`}>{value}</div>
      <div className="text-xs text-muted-foreground">{label}</div>
    </div>
  )
}
