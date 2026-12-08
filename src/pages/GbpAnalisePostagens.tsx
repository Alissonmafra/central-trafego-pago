import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AppShell } from '@/components/layout/AppShell'
import { ProfileCard } from '@/components/gbp-check/ProfileCard'
import { ExternalProfileCard } from '@/components/gbp-check/ExternalProfileCard'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { ArrowLeft, RefreshCw } from 'lucide-react'
import {
  getGbpChecklistLocations,
  getGbpExternalProfiles,
  getGbpLocationIdByPlaceId,
  getGbpPostsFull,
  getGbpPreAnalyses,
  requestGbpPublicPosts,
  type GbpPublicPost,
} from '@/lib/api'
import { analyzePosts } from '@/lib/gbp/posts-analysis'
import { externalPostsOverview } from '@/lib/gbp/external-posts'
import { cityFromAddress } from '@/lib/gbp/segment'
import { PostRecommendations } from '@/components/gbp/PostRecommendations'
import { MultiDonutChart } from '@/components/gbp-check/MultiDonutChart'
import type { GbpPreAnalysis } from '@/types'

const TYPE_LABEL: Record<string, string> = { STANDARD: 'Atualização', OFFER: 'Oferta', EVENT: 'Evento', ALERT: 'Alerta', PRODUCT: 'Produto' }
const TYPE_COLOR: Record<string, string> = { STANDARD: '#00AA66', OFFER: '#FFB800', EVENT: '#7C3AED', ALERT: '#D33D44', PRODUCT: '#0099EE' }
const CTA_LABEL: Record<string, string> = { BOOK: 'Reservar', ORDER: 'Pedir', SHOP: 'Comprar', LEARN_MORE: 'Saiba mais', SIGN_UP: 'Cadastrar', CALL: 'Ligar', NONE: 'Sem botão' }
const STATUS_LABEL: Record<string, string> = { muito_ativo: 'Muito ativo', ativo: 'Ativo', baixa_atividade: 'Baixa atividade', inativo: 'Inativo' }

function Card({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-lg border bg-card p-3">
      <div className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="text-xl font-semibold tabular-nums">{value}</div>
      {hint && <div className="text-[11px] text-muted-foreground">{hint}</div>}
    </div>
  )
}

function Bars({ rows, total, labels }: { rows: [string, number][]; total: number; labels: Record<string, string> }) {
  const max = Math.max(1, ...rows.map(([, n]) => n))
  if (rows.length === 0) return <p className="text-sm text-muted-foreground">Sem dados.</p>
  return (
    <ul className="space-y-2 text-sm">
      {rows.map(([k, n]) => (
        <li key={k} className="grid grid-cols-[minmax(0,140px)_1fr_auto] items-center gap-3">
          <span className="truncate">{labels[k] ?? k}</span>
          <div className="h-3 rounded bg-muted"><div className="h-3 rounded bg-violet-500" style={{ width: `${Math.round((n / max) * 100)}%` }} /></div>
          <span className="tabular-nums text-muted-foreground">{n} de {total}</span>
        </li>
      ))}
    </ul>
  )
}

export default function GbpAnalisePostagens() {
  const queryClient = useQueryClient()
  const [mode, setMode] = useState<'client' | 'external'>('client')
  const [clientId, setClientId] = useState<number | null>(null)
  const clients = useQuery({ queryKey: ['gbp-checklist-locations'], queryFn: getGbpChecklistLocations })
  const client = (clients.data ?? []).find((c) => c.id === (clientId ?? clients.data?.[0]?.id))
  const posts = useQuery({ queryKey: ['gbp-posts-full', client?.id], queryFn: () => getGbpPostsFull(client!.id), enabled: mode === 'client' && !!client })

  // Perfil externo: mesma lista de negócios pesquisados na pré-análise usada em Avaliações.
  const analyses = useQuery({ queryKey: ['gbp-pre-analyses'], queryFn: getGbpPreAnalyses })
  const profiles = useQuery({ queryKey: ['gbp-external-profiles'], queryFn: getGbpExternalProfiles })
  const businesses = useMemo(
    () => (profiles.data ?? []).map((p) => (analyses.data ?? []).find((a: GbpPreAnalysis) => a.status === 'done' && a.query === p.business_query)).filter((a): a is GbpPreAnalysis => !!a),
    [profiles.data, analyses.data],
  )
  const [businessId, setBusinessId] = useState<number | null>(null)
  const business = businesses.find((b) => b.id === (businessId ?? businesses[0]?.id))
  const placeId = mode === 'external' ? business?.place_id ?? null : null

  const extPosts = useQuery({
    queryKey: ['gbp-public-posts', placeId],
    queryFn: () => requestGbpPublicPosts({ placeId: placeId!, lat: business?.result?.lat ?? null, lng: business?.result?.lng ?? null, depth: 100 }),
    enabled: false,
    // Cada chamada sem cache abre uma tarefa paga nova no provedor: nada de repetir sozinho.
    retry: false,
  })
  const refreshPosts = useMutation({
    mutationFn: () => requestGbpPublicPosts({ placeId: placeId!, lat: business?.result?.lat ?? null, lng: business?.result?.lng ?? null, depth: 100, force: true }),
    onSuccess: (data) => queryClient.setQueryData(['gbp-public-posts', placeId], data),
  })
  const extList: GbpPublicPost[] = useMemo(() => (extPosts.data && 'posts' in extPosts.data ? extPosts.data.posts : []), [extPosts.data])
  const extOverview = useMemo(() => externalPostsOverview(extList, new Date()), [extList])
  const extAiLocationId = useQuery({
    queryKey: ['gbp-ai-location-for-place', placeId],
    queryFn: () => getGbpLocationIdByPlaceId(placeId!),
    enabled: !!placeId,
  })
  const extAiPayload = useMemo(
    () => ({
      category: business?.result?.category ?? null,
      total: extOverview.total,
      status: extOverview.status,
      pctMedia: extOverview.pctMedia,
      avgWords: extOverview.avgWords,
      avgChars: extOverview.avgChars,
      avgIntervalDays: extOverview.avgInterval,
      daysSinceLast: extOverview.daysSince,
      ctas: extOverview.hasCtaData ? extOverview.ctas : null,
      quality: extOverview.quality,
      consistency: extOverview.consistency,
    }),
    [business?.result?.category, extOverview],
  )

  const list = useMemo(() => posts.data ?? [], [posts.data])
  const a = useMemo(() => analyzePosts(list, new Date()), [list])
  const byCta = useMemo(() => {
    const m = new Map<string, number>()
    for (const p of list) m.set(p.cta_type ?? 'NONE', (m.get(p.cta_type ?? 'NONE') ?? 0) + 1)
    return [...m.entries()].sort((x, y) => y[1] - x[1])
  }, [list])
  const byType = useMemo(() => Object.entries(a.byType).sort((x, y) => y[1] - x[1]) as [string, number][], [a.byType])
  const maxMonth = Math.max(1, ...a.byMonth.map((x) => x.count))
  const clientAiPayload = useMemo(
    () => ({
      count: a.count,
      withMediaPct: a.withMediaPct,
      avgWords: a.avgWords,
      avgChars: a.avgChars,
      perWeek: a.perWeek,
      daysSinceLast: a.daysSinceLast,
      byType: a.byType,
      ctas: Object.fromEntries(byCta),
      ctaPct: a.count ? Math.round((a.withCta / a.count) * 100) : null,
    }),
    [a, byCta],
  )
  const tabClass = (active: boolean) => `px-3 py-1.5 text-sm ${active ? 'rounded bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'}`

  return (
    <AppShell title="Análise de postagens" subtitle="Postagens publicadas pelo cliente no Google Meu Negócio">
      <Link to="/gbp" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Google Meu Negócio
      </Link>

      <div className="mb-6 flex flex-wrap items-end gap-3">
        <div role="tablist" className="inline-flex rounded-md border p-0.5">
          <button type="button" role="tab" aria-selected={mode === 'client'} className={tabClass(mode === 'client')} onClick={() => setMode('client')}>Cliente</button>
          <button type="button" role="tab" aria-selected={mode === 'external'} className={tabClass(mode === 'external')} onClick={() => setMode('external')}>Perfil externo</button>
        </div>
        {mode === 'client' && (
          <label className="space-y-1 text-sm">
            <span className="font-medium">Cliente</span>
            <select className="h-9 w-72 rounded-md border bg-background px-2" value={client?.id ?? ''} onChange={(e) => setClientId(Number(e.target.value))}>
              {(clients.data ?? []).map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
            </select>
          </label>
        )}
        {mode === 'external' && (
          <label className="space-y-1 text-sm">
            <span className="font-medium">Negócio pesquisado na pré-análise</span>
            <select className="h-9 w-80 rounded-md border bg-background px-2" value={business?.id ?? ''} onChange={(e) => setBusinessId(Number(e.target.value))}>
              {businesses.length === 0 && <option value="">Nenhum negócio pesquisado ainda</option>}
              {businesses.map((b) => <option key={b.id} value={b.id}>{b.result?.name ?? b.query}</option>)}
            </select>
          </label>
        )}
      </div>

      {mode === 'external' && !placeId && (
        <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
          {businesses.length === 0 ? 'Nenhum negócio foi pesquisado na pré-análise ainda.' : 'Escolha um negócio pesquisado na pré-análise.'}
        </p>
      )}

      {mode === 'external' && placeId && !extPosts.data && !extPosts.isFetching && (
        <div className="space-y-3 rounded-lg border border-dashed p-6 text-center text-sm">
          <p className="text-muted-foreground">
            As postagens públicas vêm do DataForSEO, não da API oficial do Google (que só mostra postagens de perfis que você gerencia). A busca tem um custo pequeno por consulta, com cache de 7 dias.
          </p>
          <Button onClick={() => extPosts.refetch()}>Buscar postagens públicas</Button>
        </div>
      )}

      {mode === 'external' && placeId && extPosts.isFetching && (
        <div className="flex items-center gap-2 rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
          <RefreshCw className="size-4 animate-spin" aria-hidden /> Buscando postagens públicas…
        </div>
      )}

      {mode === 'external' && placeId && !extPosts.isFetching && extPosts.data?.status === 'pending' && (
        <div className="space-y-2 rounded-lg border border-dashed p-6 text-center text-sm">
          <p className="text-muted-foreground">O provedor não devolveu as postagens a tempo. Espere alguns minutos antes de pedir de novo: cada pedido é uma nova consulta paga.</p>
          <Button variant="outline" onClick={() => extPosts.refetch()}>Pedir de novo (tem custo)</Button>
        </div>
      )}

      {mode === 'external' && placeId && !extPosts.isFetching && (extPosts.data?.status === 'error' || extPosts.data?.status === 'unauthorized') && (
        <div className="space-y-2 rounded-lg border border-dashed p-6 text-center text-sm">
          <p className="text-red-700">Não foi possível buscar as postagens. {extPosts.data.message ?? ''}</p>
          <Button variant="outline" onClick={() => extPosts.refetch()}>Tentar novamente</Button>
        </div>
      )}

      {mode === 'external' && placeId && extPosts.data && (extPosts.data.status === 'fresh' || extPosts.data.status === 'cached') && (
        <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
          <div className="min-w-0 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-muted-foreground">
                Fonte: dados públicos do Google • coletado em {new Date(extPosts.data.status === 'cached' ? extPosts.data.collectedAt : new Date().toISOString()).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
              </span>
              <Button size="sm" variant="outline" onClick={() => refreshPosts.mutate()} disabled={refreshPosts.isPending}>
                <RefreshCw className={`size-3.5 ${refreshPosts.isPending ? 'animate-spin' : ''}`} aria-hidden /> Atualizar dados (tem custo)
              </Button>
            </div>

            {extList.length === 0 ? (
              <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                Este perfil não publicou atualizações no Google. Isso já é um indício útil: o negócio está sem presença ativa de conteúdo.
              </p>
            ) : (
              <>
                <section className="grid gap-3 sm:grid-cols-3 lg:grid-cols-4">
                  <Card label="Postagens analisadas" value={String(extOverview.total)} />
                  <Card label="Mídias em postagens" value={String(extOverview.withMedia)} />
                  <Card label="Postagens com mídia" value={`${extOverview.pctMedia.toFixed(1).replace('.', ',')}%`} />
                  <Card label="Média de palavras" value={extOverview.avgWords != null ? String(extOverview.avgWords) : '—'} />
                  <Card label="Média de caracteres" value={extOverview.avgChars != null ? String(extOverview.avgChars) : '—'} />
                  <Card label="Frequência média" value={extOverview.avgInterval != null ? `${String(extOverview.avgInterval).replace('.', ',')} dias` : '—'} hint="Entre postagens, com 2 ou mais" />
                  <Card label="Data da última postagem" value={extOverview.lastDate ? extOverview.lastDate.toLocaleDateString('pt-BR') : '—'} />
                  <Card label="Dias desde a última" value={extOverview.daysSince != null ? String(extOverview.daysSince) : '—'} />
                  <Card label="Status do perfil" value={STATUS_LABEL[extOverview.status]} />
                </section>

                <section className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-lg border bg-card p-4">
                    <div className="text-xs text-muted-foreground">Qualidade do conteúdo</div>
                    <div className="text-2xl font-bold tabular-nums">{extOverview.quality}</div>
                    {!extOverview.hasCtaData && <div className="text-[11px] text-muted-foreground">O Google não informa o botão de ação para perfis externos; o peso dele foi tirado da nota.</div>}
                  </div>
                  <div className="rounded-lg border bg-card p-4">
                    <div className="text-xs text-muted-foreground">Consistência</div>
                    <div className="text-2xl font-bold tabular-nums">{extOverview.consistency?.score ?? '—'}</div>
                    {extOverview.consistency && <div className="text-[11px] text-muted-foreground">{extOverview.consistency.label}</div>}
                  </div>
                </section>

                {extOverview.perMonth.length > 0 && (
                  <section className="space-y-3 rounded-lg border bg-card p-4">
                    <h2 className="text-sm font-semibold">Evolução por mês</h2>
                    <div className="flex items-end gap-2 overflow-x-auto pt-4">
                      {extOverview.perMonth.map((x) => {
                        const max = Math.max(1, ...extOverview.perMonth.map((y) => y.count))
                        return (
                          <div key={x.month} className="flex min-w-8 flex-col items-center gap-1">
                            <span className="text-[10px] tabular-nums text-muted-foreground">{x.count}</span>
                            <div className="flex h-32 w-6 items-end">
                              <div className="w-full rounded-t bg-violet-500" style={{ height: `${Math.max(2, Math.round((x.count / max) * 128))}px` }} />
                            </div>
                            <span className="text-[10px] text-muted-foreground">{x.month.slice(2)}</span>
                          </div>
                        )
                      })}
                    </div>
                  </section>
                )}

                {extOverview.hasCtaData && (
                  <section className="space-y-2 rounded-lg border bg-card p-4">
                    <h2 className="text-sm font-semibold">Botões de ação</h2>
                    <Bars rows={Object.entries(extOverview.ctas).sort((x, y) => y[1] - x[1])} total={extOverview.total} labels={{}} />
                  </section>
                )}
                {!extOverview.hasTypeData && (
                  <p className="text-xs text-muted-foreground">O tipo da postagem (novidade, oferta, evento) não vem para perfis externos, então esse gráfico fica de fora.</p>
                )}

                <section className="space-y-3 rounded-lg border bg-card p-4">
                  <h2 className="text-sm font-semibold">Últimas postagens ({Math.min(extList.length, 10)})</h2>
                  <ul className="divide-y">
                    {extList.slice(0, 10).map((p, i) => (
                      <li key={i} className="space-y-2 py-3 text-sm">
                        <div className="text-xs text-muted-foreground">{p.date ? new Date(p.date).toLocaleDateString('pt-BR') : '—'}{p.author ? ` · ${p.author}` : ''}</div>
                        {p.text && <p className="line-clamp-3">{p.text}</p>}
                        {p.images.length > 0 && (
                          <div className="flex gap-2 overflow-x-auto">
                            {p.images.slice(0, 4).map((src, j) => <img key={j} src={src} alt="" className="h-16 w-16 shrink-0 rounded object-cover" loading="lazy" />)}
                          </div>
                        )}
                        {p.cta && (
                          <a href={p.cta.url ?? '#'} target="_blank" rel="noreferrer" className="inline-block text-xs text-primary hover:underline">{p.cta.title}</a>
                        )}
                      </li>
                    ))}
                  </ul>
                </section>

                <PostRecommendations locationId={extAiLocationId.data ?? null} payload={extAiPayload} />
              </>
            )}
          </div>

          <div className="space-y-6">
            {business?.result && (
              <ExternalProfileCard
                title={business.result.name ?? business.query}
                placeId={business.place_id}
                locality={cityFromAddress(business.result.address)}
                administrativeArea={null}
                category={business.result.category ?? null}
                rating={business.result.rating ?? null}
                reviewCount={business.result.review_count ?? null}
              />
            )}
          </div>
        </div>
      )}

      {mode === 'client' && (clients.isLoading || posts.isLoading) && <Skeleton className="h-64 w-full" />}

      {mode === 'client' && client && !posts.isLoading && (
        <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
          <div className="min-w-0 space-y-6">
            <section className="grid gap-3 sm:grid-cols-3 lg:grid-cols-4">
              <Card label="Postagens analisadas" value={String(a.count)} hint="Postagens publicadas" />
              <Card label="Mídias em postagens" value={String(a.withMedia)} hint="Fotos e vídeos" />
              <Card label="Postagens com mídia" value={a.withMediaPct != null ? `${a.withMediaPct.toFixed(1).replace('.', ',')}%` : '—'} />
              <Card label="Média de palavras" value={a.avgWords != null ? String(a.avgWords).replace('.', ',') : '—'} hint="Por postagem" />
              <Card label="Média de caracteres" value={a.avgChars != null ? String(Math.round(a.avgChars)) : '—'} hint="Por postagem" />
              <Card label="Frequência" value={a.perWeek != null ? `${String(a.perWeek).replace('.', ',')} por semana` : '—'} />
              <Card label="Data da última postagem" value={a.lastAt ? new Date(a.lastAt).toLocaleDateString('pt-BR') : '—'} />
              <Card label="Dias desde a última postagem" value={a.daysSinceLast != null ? String(a.daysSinceLast) : '—'} />
              <Card label="Com botão de ação" value={a.count ? `${Math.round((a.withCta / a.count) * 100)}%` : '—'} hint={`${a.withCta} postagens`} />
            </section>

            {a.count === 0 ? (
              <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">Este cliente ainda não publicou postagens.</p>
            ) : (
              <>
                <section className="space-y-3 rounded-lg border bg-card p-4">
                  <h2 className="text-sm font-semibold">Evolução das postagens</h2>
                  <div className="flex items-end gap-2 overflow-x-auto pt-4">
                    {a.byMonth.map((x) => (
                      <div key={x.month} className="flex min-w-8 flex-col items-center gap-1">
                        <span className="text-[10px] tabular-nums text-muted-foreground">{x.count}</span>
                        <div className="flex h-32 w-6 items-end">
                          <div className="w-full rounded-t bg-violet-500" style={{ height: `${Math.max(2, Math.round((x.count / maxMonth) * 128))}px` }} />
                        </div>
                        <span className="text-[10px] text-muted-foreground">{x.month.slice(2)}</span>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="grid gap-6 rounded-lg border bg-card p-4 md:grid-cols-2">
                  <div className="space-y-2"><h2 className="text-sm font-semibold">Chamada para ação</h2><Bars rows={byCta} total={a.count} labels={CTA_LABEL} /></div>
                  <div className="space-y-2">
                    <h2 className="text-sm font-semibold">Distribuição de tipos de postagens</h2>
                    <MultiDonutChart segments={byType.map(([key, value]) => ({ key, value, label: TYPE_LABEL[key] ?? key, color: TYPE_COLOR[key] ?? '#94A3B8' }))} />
                  </div>
                </section>

                <section className="space-y-3 rounded-lg border bg-card p-4">
                  <h2 className="text-sm font-semibold">Últimas postagens ({Math.min(list.length, 10)})</h2>
                  <ul className="divide-y">
                    {list.slice(0, 10).map((p, i) => (
                      <li key={i} className="flex gap-3 py-2 text-sm">
                        {p.media_url ? <img src={p.media_url} alt="" className="size-12 rounded object-cover" loading="lazy" /> : <div className="size-12 rounded bg-muted" />}
                        <div className="min-w-0 flex-1">
                          <div className="text-xs text-muted-foreground">{p.create_time ? new Date(p.create_time).toLocaleDateString('pt-BR') : '—'} · {TYPE_LABEL[p.topic_type ?? 'STANDARD'] ?? p.topic_type}</div>
                          <p className="line-clamp-2">{p.summary ?? 'Sem texto'}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>

                <PostRecommendations locationId={client.id} payload={clientAiPayload} />
              </>
            )}
          </div>

          <div className="space-y-6">
            <ProfileCard locationId={client.id} />
          </div>
        </div>
      )}
    </AppShell>
  )
}
