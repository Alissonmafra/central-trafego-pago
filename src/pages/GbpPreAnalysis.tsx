import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AppShell } from '@/components/layout/AppShell'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { ArrowLeft, Bookmark, FileBarChart, Star, Trash2 } from 'lucide-react'
import {
  createGbpPreAnalysis,
  deleteGbpCompetitor,
  getGbpCompetitors,
  getGbpPortfolio,
  createGbpExternalReport,
  requestGbpReviewStart,
  getGbpExternalReports,
  getGbpPreAnalyses,
  saveGbpExternalProfile,
  saveGbpCompetitor,
  type GbpClientGeoRow,
  type GbpExternalReport as GbpExternalReportRow,
} from '@/lib/api'
import { formatRelativeTime } from '@/lib/period'
import { SegmentStats } from '@/components/gbp-check/SegmentStats'
import { LocationSelectorPill, type PickedPlace } from '@/components/gbp-check/LocationSelectorPill'
import { average, cityFromAddress, segmentLabel } from '@/lib/gbp/segment'
import type { GbpCompetitor, GbpPortfolioRow, GbpPreAnalysis, GbpPreAnalysisCandidate } from '@/types'

function ratingText(n: number | null) {
  return n != null ? `${n.toString().replace('.', ',')} ★` : null
}

function CandidateList({
  candidates,
  currentName,
  savedPlaceIds,
  onAnalyze,
  onSave,
}: {
  candidates: GbpPreAnalysisCandidate[]
  currentName: string | null
  savedPlaceIds: Set<string>
  onAnalyze: (q: string) => void
  onSave: (c: GbpPreAnalysisCandidate) => void
}) {
  const others = candidates.filter((c) => c.name !== currentName)
  if (others.length === 0) return null
  return (
    <div className="mt-4">
      <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Outros locais encontrados</div>
      <div className="divide-y rounded-md border">
        {others.map((c) => {
          const saved = savedPlaceIds.has(c.placeId)
          return (
            <div key={c.placeId} className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
              <div className="min-w-0">
                <div className="font-medium">{c.name ?? 'Sem nome'}</div>
                <div className="truncate text-xs text-muted-foreground">
                  {c.address ?? 'Sem endereço'}
                  {c.rating != null && ` · ${ratingText(c.rating)}`}
                  {c.review_count != null && ` · ${c.review_count} avaliações`}
                </div>
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={() => onAnalyze([c.name, c.address].filter(Boolean).join(' '))}>
                  Analisar este
                </Button>
                <Button size="sm" variant="ghost" disabled={saved} onClick={() => onSave(c)}>
                  <Bookmark className="size-3.5" aria-hidden /> {saved ? 'Salvo' : 'Salvar concorrente'}
                </Button>
              </div>
            </div>
          )
        })}
      </div>
      <p className="mt-2 text-[11px] text-muted-foreground">A busca é por texto: nome e endereço costumam trazer o local certo, mas o Google pode escolher outro.</p>
    </div>
  )
}

function ResultCard({
  a,
  savedPlaceIds,
  onAnalyze,
  onSave,
  onReport,
  reportPending,
}: {
  a: GbpPreAnalysis
  savedPlaceIds: Set<string>
  onAnalyze: (q: string) => void
  onSave: (c: GbpPreAnalysisCandidate) => void
  onReport: (id: number) => void
  reportPending: boolean
}) {
  const r = a.result
  if (a.status !== 'done' || !r) {
    return (
      <div className="rounded-lg border bg-card p-4 text-sm">
        <div className="font-medium">{a.query}</div>
        <div className="mt-1 text-xs text-muted-foreground">{a.status === 'error' ? a.error : 'Analisando…'}</div>
      </div>
    )
  }
  return (
    <div className="rounded-lg border bg-card p-5">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-lg font-semibold">{r.name ?? a.query}</div>
          <div className="text-xs text-muted-foreground">{r.address}</div>
          {r.maps_url && (
            <a href={r.maps_url} target="_blank" rel="noreferrer" className="text-xs text-primary hover:underline">
              Ver no Google Maps
            </a>
          )}
        </div>
        <Button onClick={() => onReport(a.id)} disabled={reportPending}>
          <FileBarChart className="size-4" aria-hidden /> {reportPending ? 'Gerando…' : 'Gerar relatório completo'}
        </Button>
      </div>
      <p className="mb-4 text-xs text-muted-foreground">
        Gera o mesmo relatório da análise completa, com os dados públicos do Google. Os critérios que só o dono do perfil vê ficam de fora da nota.
        Tem um custo pequeno de API; os dados de postagens ficam em cache por 7 dias, então gerar de novo no mesmo período não cobra outra vez.
      </p>

      {r.recent_reviews.length > 0 && (
        <div className="mt-4">
          <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Avaliações mais relevantes</div>
          <div className="space-y-2">
            {r.recent_reviews.map((rv, i) => (
              <div key={i} className="rounded-md bg-muted/50 p-3 text-sm">
                <div className="mb-1 flex items-center gap-2 text-xs text-muted-foreground">
                  <span className="flex items-center gap-0.5">
                    <Star className="size-3 fill-amber-400 text-amber-400" /> {rv.rating ?? '—'}
                  </span>
                  <span>{rv.author ?? 'Anônimo'}</span>
                  <span>{rv.when ?? ''}</span>
                </div>
                {rv.text ? <p>{rv.text}</p> : <p className="italic text-muted-foreground">Sem texto</p>}
              </div>
            ))}
          </div>
        </div>
      )}

      {r.candidates && r.candidates.length > 0 && (
        <CandidateList candidates={r.candidates} currentName={r.name} savedPlaceIds={savedPlaceIds} onAnalyze={onAnalyze} onSave={onSave} />
      )}

      <p className="mt-4 text-[11px] text-muted-foreground">
        A API pública traz no máximo 5 avaliações e não separa mídias por tipo nem mostra postagens. Por isso esses itens não entram na nota.
      </p>
    </div>
  )
}

function SavedCompetitors({ rows, onRemove, removing }: { rows: GbpCompetitor[]; onRemove: (id: number) => void; removing: boolean }) {
  return (
    <section aria-labelledby="saved-competitors-title" className="rounded-lg border bg-card p-5">
      <h2 id="saved-competitors-title" className="mb-3 text-base font-semibold">
        Concorrentes salvos
      </h2>
      {rows.length === 0 && <p className="text-sm text-muted-foreground">Nenhum concorrente salvo. Use "Salvar concorrente" em um resultado.</p>}
      {rows.length > 0 && (
        <div className="divide-y rounded-md border">
          {rows.map((c) => (
            <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
              <div className="min-w-0">
                <div className="font-medium">{c.name ?? 'Sem nome'}</div>
                <div className="truncate text-xs text-muted-foreground">
                  {c.address ?? 'Sem endereço'}
                  {c.rating != null && ` · ${ratingText(c.rating)}`}
                  {c.review_count != null && ` · ${c.review_count} avaliações`}
                  {` · salvo ${formatRelativeTime(c.saved_at)}`}
                </div>
              </div>
              <Button size="sm" variant="ghost" disabled={removing} onClick={() => onRemove(c.id)} aria-label={`Remover ${c.name ?? 'concorrente'}`}>
                <Trash2 className="size-3.5" aria-hidden /> Remover
              </Button>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

// Compara um cliente gerenciado com os concorrentes salvos, usando só dados já coletados.
function ComparisonSection({ competitors }: { competitors: GbpCompetitor[] }) {
  const portfolio = useQuery({ queryKey: ['gbp-portfolio'], queryFn: getGbpPortfolio })
  const [clientId, setClientId] = useState<number | null>(null)
  const clients: GbpPortfolioRow[] = portfolio.data ?? []
  const client = clients.find((c) => c.gmb_location_id === (clientId ?? clients[0]?.gmb_location_id)) ?? null

  if (competitors.length === 0) return null

  const compRatings = competitors.map((c) => c.rating).filter((n): n is number => n != null)
  const compReviews = competitors.map((c) => c.review_count).filter((n): n is number => n != null)
  const avgRating = average(compRatings)
  const avgReviews = average(compReviews)

  return (
    <section aria-labelledby="compare-title" className="rounded-lg border bg-card p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 id="compare-title" className="text-base font-semibold">
          Comparação com meus clientes
        </h2>
        {clients.length > 0 && (
          <select
            className="h-9 rounded-md border bg-background px-2 text-sm"
            aria-label="Cliente para comparar"
            value={client?.gmb_location_id ?? ''}
            onChange={(e) => setClientId(Number(e.target.value))}
          >
            {clients.map((c) => (
              <option key={c.gmb_location_id} value={c.gmb_location_id}>{c.title}</option>
            ))}
          </select>
        )}
      </div>

      {portfolio.isLoading && <Skeleton className="h-24 w-full" />}
      {!portfolio.isLoading && !client && <p className="text-sm text-muted-foreground">Nenhum cliente gerenciado para comparar.</p>}

      {client && (
        <>
          <div className="overflow-x-auto rounded-md border">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-left text-xs text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 font-medium">Perfil</th>
                  <th className="px-3 py-2 font-medium">Tipo</th>
                  <th className="px-3 py-2 text-right font-medium">Nota</th>
                  <th className="px-3 py-2 text-right font-medium">Avaliações</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-t bg-primary/5 font-medium">
                  <td className="px-3 py-2">{client.title}</td>
                  <td className="px-3 py-2">Cliente</td>
                  <td className="px-3 py-2 text-right tabular-nums">{client.avg_rating != null ? client.avg_rating.toFixed(2).replace('.', ',') : '—'}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{client.total_reviews ?? 0}</td>
                </tr>
                {competitors.map((c) => (
                  <tr key={c.id} className="border-t">
                    <td className="px-3 py-2">{c.name ?? 'Sem nome'}</td>
                    <td className="px-3 py-2 text-muted-foreground">Concorrente</td>
                    <td className="px-3 py-2 text-right tabular-nums">{c.rating != null ? c.rating.toFixed(2).replace('.', ',') : '—'}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{c.review_count ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-sm">
            Média dos {competitors.length} concorrentes salvos:{' '}
            <strong>{avgRating != null ? avgRating.toFixed(2).replace('.', ',') : '—'}</strong> de nota e{' '}
            <strong>{avgReviews != null ? Math.round(avgReviews) : '—'}</strong> avaliações. Seu cliente tem{' '}
            <strong>{client.total_reviews ?? 0}</strong> avaliações.
          </p>
        </>
      )}
    </section>
  )
}

export default function GbpPreAnalysis() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [picked, setPicked] = useState<PickedPlace | null>(null)
  const list = useQuery({ queryKey: ['gbp-pre-analyses'], queryFn: getGbpPreAnalyses, refetchInterval: (q) => (q.state.data?.some((a) => a.status === 'pending' || a.status === 'running') ? 10_000 : false) })
  const competitors = useQuery({ queryKey: ['gbp-competitors'], queryFn: getGbpCompetitors })
  const savedPlaceIds = new Set((competitors.data ?? []).map((c) => c.place_id))

  const [pickNotice, setPickNotice] = useState<string | null>(null)
  const city = cityFromAddress(picked?.address ?? null) ?? picked?.city ?? null
  const businessQuery = picked ? `${picked.name} ${picked.address ?? ''}`.trim() : ''
  const segment = segmentLabel(picked?.category ?? null)
  const segmentQuery = picked && segment && city ? `${segment} ${city}` : ''
  const all = list.data ?? []
  const business = all.find((a) => a.query === businessQuery)
  const segmentAnalysis = all.find((a) => a.query === segmentQuery)
  const businessCity = cityFromAddress(business?.result?.address ?? null)
  const segmentKeyword = segmentQuery && businessCity && segmentQuery.endsWith(` ${businessCity}`) ? segmentQuery.slice(0, -(businessCity.length + 1)) : segmentQuery

  const start = useMutation({
    mutationFn: async (p: PickedPlace) => {
      const addr = p.address ?? ''
      const c = cityFromAddress(addr) ?? p.city ?? null
      const seg = segmentLabel(p.category)
      const bq = `${p.name} ${addr}`.trim()
      const hasBusiness = (list.data ?? []).some((a) => a.query === bq)
      if (!hasBusiness) await createGbpPreAnalysis(bq)
      if (seg && c && !(list.data ?? []).some((a) => a.query === `${seg} ${c}`)) await createGbpPreAnalysis(`${seg} ${c}`)
      await saveGbpExternalProfile({ place_id: p.placeId, name: p.name, address: p.address, category: p.category, business_query: bq })
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['gbp-pre-analyses'] }),
  })

  const pick = (p: PickedPlace) => {
    setPickNotice(null)
    setPicked(p)
    start.mutate(p)
  }

  const externals = useQuery({ queryKey: ['gbp-external-reports'], queryFn: getGbpExternalReports })

  const save = useMutation({
    mutationFn: (c: GbpPreAnalysisCandidate) =>
      saveGbpCompetitor({ place_id: c.placeId, name: c.name, address: c.address, rating: c.rating, review_count: c.review_count, category: c.category }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['gbp-competitors'] }),
  })
  const remove = useMutation({
    mutationFn: (id: number) => deleteGbpCompetitor(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['gbp-competitors'] }),
  })
  const addSearch = useMutation({
    mutationFn: (q: string) => createGbpPreAnalysis(q),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['gbp-pre-analyses'] }),
  })
  const report = useMutation({
    mutationFn: async (preAnalysisId: number) => {
      const res = await createGbpExternalReport({ preAnalysisId, segmentPreAnalysisId: segmentAnalysis?.id ?? null })
      const row = (list.data ?? []).find((x) => x.id === preAnalysisId)
      if (row?.place_id) await requestGbpReviewStart(row.place_id).catch(() => undefined)
      return res
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['gbp-external-reports'] })
      navigate(`/gbp-check?loc=${res.locationId}`)
    },
  })

  return (
    <AppShell title="Pré-análise de perfil" subtitle="Analise um perfil público do Google, de cliente ou não">
      <Link to="/gbp" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Google Meu Negócio
      </Link>

      <div className="mb-6 space-y-2">
        <LocationSelectorPill
          pickedName={picked?.name ?? null}
          onPickClient={(c: GbpClientGeoRow) => {
            if (!c.place_id) {
              setPickNotice(`"${c.title}" ainda não tem o identificador do Google Maps (place_id). Use "Buscar novo local" para encontrá-lo.`)
              return
            }
            pick({ placeId: c.place_id, name: c.title, address: c.locality, category: c.primary_category, city: c.locality })
          }}
          onPickExternal={(e: GbpExternalReportRow) => navigate(`/gbp-check?loc=${e.id}`)}
          onPickNew={(p: PickedPlace) => pick(p)}
        />
        {pickNotice && <p role="alert" className="text-center text-sm text-red-600">{pickNotice}</p>}
        {start.isError && <p role="alert" className="text-center text-sm text-red-600">Não foi possível iniciar a análise. Tente novamente.</p>}
        {picked && <p className="text-center text-xs text-muted-foreground">Perfil escolhido: <strong>{picked.name}</strong></p>}
      </div>

      {!picked && <p className="py-16 text-center text-sm text-muted-foreground">Digite o nome do negócio e a cidade para ver as opções do Google Maps.</p>}

      {picked && (
        <div className="space-y-6">
          {!business && <Skeleton className="h-40 w-full" />}
          {business && (
            <ResultCard
              a={business}
              savedPlaceIds={savedPlaceIds}
              onAnalyze={(q) => addSearch.mutate(q)}
              onSave={(c) => save.mutate(c)}
              onReport={(id) => report.mutate(id)}
              reportPending={report.isPending}
            />
          )}
          {segmentAnalysis?.status === 'done' && segmentAnalysis.result?.candidates?.length ? (
            <SegmentStats
              candidates={segmentAnalysis.result.candidates}
              keyword={segmentKeyword}
              client={business?.result ? { name: business.result.name, placeId: business.place_id, rating: business.result.rating, review_count: business.result.review_count } : null}
            />
          ) : (
            picked && segmentQuery && (
              segmentAnalysis?.status === 'error' ? (
                <p role="alert" className="text-sm text-red-600">Não foi possível analisar o segmento ({segmentQuery}). {segmentAnalysis.error ?? ''}</p>
              ) : segmentAnalysis?.status === 'done' ? (
                <p className="text-sm text-muted-foreground">Nenhum concorrente encontrado para o segmento ({segmentQuery}).</p>
              ) : (
                <p className="text-sm text-muted-foreground">Analisando o segmento ({segmentQuery})…</p>
              )
            )
          )}
        </div>
      )}

      <div className="mt-10 space-y-4">
        <section aria-labelledby="reports-title" className="rounded-lg border bg-card p-4">
          <h2 id="reports-title" className="mb-3 text-sm font-semibold">Relatórios salvos</h2>
          {(externals.data ?? []).length === 0 && <p className="text-sm text-muted-foreground">Nenhum relatório gerado ainda.</p>}
          <ul className="divide-y">
            {(externals.data ?? []).map((e) => (
              <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                <div>
                  <div className="font-medium">{e.title}</div>
                  <div className="text-xs text-muted-foreground">{[e.locality, e.administrative_area].filter(Boolean).join(' - ') || 'Sem cidade'}</div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-muted-foreground">{e.health ? `Nota ${Math.round(e.health.score)} · ${formatRelativeTime(e.health.created_at)}` : 'Gerando análise…'}</span>
                  <Link to={`/gbp-check?loc=${e.id}`} className="text-xs text-primary hover:underline">Abrir relatório</Link>
                </div>
              </li>
            ))}
          </ul>
        </section>
        <SavedCompetitors rows={competitors.data ?? []} onRemove={(id) => remove.mutate(id)} removing={remove.isPending} />
        <ComparisonSection competitors={competitors.data ?? []} />
      </div>
    </AppShell>
  )
}
