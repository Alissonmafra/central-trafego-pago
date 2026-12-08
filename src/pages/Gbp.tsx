import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AppShell } from '@/components/layout/AppShell'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Search, Star } from 'lucide-react'
import { getGbpProfileHealth, getGbpReviewSummaries, getGmbRemovedLocations, setGmbLocationManaged } from '@/lib/api'
import { formatRelativeTime } from '@/lib/period'

function scoreTone(score: number) {
  if (score >= 90) return 'text-emerald-700 bg-emerald-50 border-emerald-200'
  if (score >= 60) return 'text-amber-700 bg-amber-50 border-amber-200'
  return 'text-red-700 bg-red-50 border-red-200'
}

export default function Gbp() {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const healthQuery = useQuery({ queryKey: ['gbp-profile-health'], queryFn: getGbpProfileHealth })
  const reviewsQuery = useQuery({ queryKey: ['gbp-review-summaries'], queryFn: getGbpReviewSummaries })

  const rows = useMemo(() => {
    const reviewsById = new Map((reviewsQuery.data ?? []).map((r) => [r.gmb_location_id, r]))
    const list = (healthQuery.data ?? []).map((h) => ({ health: h, reviews: reviewsById.get(h.gmb_location_id) }))
    const q = search.trim().toLowerCase()
    return list.filter((r) => !q || r.health.location_name.toLowerCase().includes(q))
  }, [healthQuery.data, reviewsQuery.data, search])

  const loading = healthQuery.isLoading || reviewsQuery.isLoading

  const [showRemoved, setShowRemoved] = useState(false)
  const removedQuery = useQuery({ queryKey: ['gmb-removed-locations'], queryFn: getGmbRemovedLocations, enabled: showRemoved })
  const removedRows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (removedQuery.data ?? []).filter((r) => !q || r.title.toLowerCase().includes(q))
  }, [removedQuery.data, search])

  const queryClient = useQueryClient()
  const setManaged = useMutation({
    mutationFn: (args: { id: number; managed: boolean }) => setGmbLocationManaged(args.id, args.managed),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['gmb-removed-locations'] })
      queryClient.invalidateQueries({ queryKey: ['gbp-client-geo'] })
      queryClient.invalidateQueries({ queryKey: ['gbp-checklist-locations'] })
      queryClient.invalidateQueries({ queryKey: ['gbp-profile-health'] })
      queryClient.invalidateQueries({ queryKey: ['gbp-portfolio'] })
      queryClient.invalidateQueries({ queryKey: ['gbp-check-locations'] })
    },
  })

  return (
    <AppShell title="Google Meu Negócio" subtitle="Saúde do perfil, avaliações e desempenho de cada localização">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative w-72">
          <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
          <Input placeholder="Buscar localização..." className="pl-8" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Button size="sm" variant="outline" aria-expanded={showRemoved} onClick={() => setShowRemoved((v) => !v)}>
          {showRemoved ? 'Ocultar removidas' : 'Mostrar removidas'}
        </Button>
        <span className="ml-auto text-xs text-muted-foreground">{rows.length} localização(ões)</span>
      </div>

      {setManaged.isError && <p role="alert" className="mb-3 text-sm text-red-600">Não foi possível salvar a alteração. Tente novamente.</p>}

      {showRemoved && (
        <section aria-labelledby="removed-title" className="mb-4 rounded-lg border border-dashed p-4">
          <h2 id="removed-title" className="mb-2 text-sm font-semibold">Localizações removidas da lista</h2>
          {removedQuery.isLoading && <Skeleton className="h-16 w-full" />}
          {removedQuery.isError && <p role="alert" className="text-sm text-red-600">Não foi possível carregar as localizações removidas.</p>}
          {removedQuery.data && removedRows.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma localização removida.</p>}
          <ul className="divide-y">
            {removedRows.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                <div className="min-w-0">
                  <div className="font-medium">{r.title}</div>
                  <div className="text-xs text-muted-foreground">
                    {[r.locality, r.unmanaged_at ? `removida em ${new Date(r.unmanaged_at).toLocaleDateString('pt-BR')}` : null].filter(Boolean).join(' · ')}
                  </div>
                </div>
                <Button size="sm" variant="outline" disabled={setManaged.isPending} onClick={() => setManaged.mutate({ id: r.id, managed: true })}>
                  Reativar
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Localização</TableHead>
              <TableHead className="text-right">Saúde do perfil</TableHead>
              <TableHead className="text-right">Nota média</TableHead>
              <TableHead className="text-right">Avaliações</TableHead>
              <TableHead className="text-right">Sem resposta</TableHead>
              <TableHead className="text-right">Taxa de resposta</TableHead>
              <TableHead className="text-right">Última sincronização</TableHead>
              <TableHead className="text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading &&
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell colSpan={8}>
                    <Skeleton className="h-6 w-full" />
                  </TableCell>
                </TableRow>
              ))}
            {!loading && rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={8} className="py-10 text-center text-sm text-muted-foreground">
                  Nenhuma localização encontrada.
                </TableCell>
              </TableRow>
            )}
            {!loading &&
              rows.map(({ health, reviews }) => (
                <TableRow key={health.gmb_location_id} className="cursor-pointer" onClick={() => navigate(`/gbp/${health.gmb_location_id}`)}>
                  <TableCell className="font-medium">
                    <Link to={`/gbp/${health.gmb_location_id}`} className="hover:underline" onClick={(e) => e.stopPropagation()}>
                      {health.location_name}
                    </Link>
                  </TableCell>
                  <TableCell className="text-right">
                    <span className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium tabular-nums ${scoreTone(health.profile_score)}`}>
                      {Math.round(health.profile_score)}%
                    </span>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {reviews?.avg_rating != null ? (
                      <span className="inline-flex items-center gap-1">
                        <Star className="size-3.5 fill-amber-400 text-amber-400" /> {reviews.avg_rating.toFixed(2).replace('.', ',')}
                      </span>
                    ) : (
                      '—'
                    )}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{reviews?.total_reviews ?? 0}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {reviews && reviews.unanswered > 0 ? (
                      <span className={reviews.unanswered_negative > 0 ? 'font-medium text-red-600' : ''}>{reviews.unanswered}</span>
                    ) : (
                      '0'
                    )}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {reviews?.response_rate != null ? `${reviews.response_rate.toString().replace('.', ',')}%` : '—'}
                  </TableCell>
                  <TableCell className="text-right text-xs text-muted-foreground">
                    {health.last_synced_at ? formatRelativeTime(health.last_synced_at) : 'nunca'}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={setManaged.isPending}
                      onClick={(e) => {
                        e.stopPropagation()
                        if (window.confirm(`Tirar "${health.location_name}" da lista? O perfil continua no Google e pode ser reativado depois em "Mostrar removidas".`)) {
                          setManaged.mutate({ id: health.gmb_location_id, managed: false })
                        }
                      }}
                    >
                      Tirar da lista
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
          </TableBody>
        </Table>
      </div>
    </AppShell>
  )
}
