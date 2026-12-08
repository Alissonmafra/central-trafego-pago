import { useMemo, useState } from 'react'
import { reviewPt } from '@/lib/gbp/text'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, Star } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  getGbpDailyMetrics,
  getGbpLocation,
  getGbpProfileHealth,
  getGbpReviews,
  getGbpReviewSummaries,
  getGbpSearchKeywords,
} from '@/lib/api'
import { formatRelativeTime, resolvePreset, type PeriodPreset } from '@/lib/period'
import { formatMetricValue } from '@/lib/metrics'
import type { GbpDailyMetricRow, GbpReviewRow, GbpActionType } from '@/types'
import { PostsTab, ProfileTab, ReviewReplyBox, useGbpActions, useSendAction } from '@/components/gbp/GbpWriteTabs'
import { GbpToolsTab } from '@/components/gbp/GbpToolsTab'
import { GbpAnalysis } from '@/components/gbp/GbpAnalysis'

const PRESETS: { value: PeriodPreset; label: string }[] = [
  { value: 'last7', label: 'Últimos 7 dias' },
  { value: 'last14', label: 'Últimos 14 dias' },
  { value: 'last30', label: 'Últimos 30 dias' },
  { value: 'thisMonth', label: 'Mês atual' },
]

function sumField(rows: GbpDailyMetricRow[], f: (r: GbpDailyMetricRow) => number) {
  return rows.reduce((acc, r) => acc + (Number(f(r)) || 0), 0)
}

function totalsOf(rows: GbpDailyMetricRow[]) {
  return {
    views: sumField(rows, (r) => r.impressions_desktop_maps + r.impressions_desktop_search + r.impressions_mobile_maps + r.impressions_mobile_search),
    search: sumField(rows, (r) => r.impressions_desktop_search + r.impressions_mobile_search),
    maps: sumField(rows, (r) => r.impressions_desktop_maps + r.impressions_mobile_maps),
    calls: sumField(rows, (r) => r.call_clicks),
    directions: sumField(rows, (r) => r.direction_requests),
    website: sumField(rows, (r) => r.website_clicks),
    conversations: sumField(rows, (r) => r.conversations),
    bookings: sumField(rows, (r) => r.bookings),
  }
}

function ptStars(n: number | null) {
  return n == null ? '—' : n.toFixed(2).replace('.', ',')
}

export default function GbpLocationDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const locationId = Number(id)
  const [preset, setPreset] = useState<PeriodPreset>('last30')
  const [reviewFilter, setReviewFilter] = useState<'all' | 'unanswered' | 'negative'>('all')
  const period = resolvePreset(preset)

  const locationQuery = useQuery({
    queryKey: ['gbp-location', locationId],
    queryFn: () => getGbpLocation(locationId),
    enabled: Number.isFinite(locationId),
  })
  const healthQuery = useQuery({ queryKey: ['gbp-profile-health'], queryFn: getGbpProfileHealth, enabled: Number.isFinite(locationId) })
  const summaryQuery = useQuery({ queryKey: ['gbp-review-summaries'], queryFn: getGbpReviewSummaries, enabled: Number.isFinite(locationId) })
  const reviewsQuery = useQuery({
    queryKey: ['gbp-reviews', locationId],
    queryFn: () => getGbpReviews(locationId, 500),
    enabled: Number.isFinite(locationId),
  })
  const periodMetricsQuery = useQuery({
    queryKey: ['gbp-daily', locationId, period.start, period.end],
    queryFn: () => getGbpDailyMetrics(locationId, period.start, period.end),
    enabled: Number.isFinite(locationId),
  })
  const yearStart = useMemo(() => {
    const d = new Date()
    d.setFullYear(d.getFullYear() - 1)
    return d.toISOString().slice(0, 10)
  }, [])
  const yearMetricsQuery = useQuery({
    queryKey: ['gbp-daily-year', locationId],
    queryFn: () => getGbpDailyMetrics(locationId, yearStart, new Date().toISOString().slice(0, 10)),
    enabled: Number.isFinite(locationId),
  })
  const keywordsQuery = useQuery({
    queryKey: ['gbp-keywords', locationId],
    queryFn: () => getGbpSearchKeywords(locationId),
    enabled: Number.isFinite(locationId),
  })

  const loc = locationQuery.data
  const health = healthQuery.data?.find((h) => h.gmb_location_id === locationId)
  const summary = summaryQuery.data?.find((s) => s.gmb_location_id === locationId)
  const totals = useMemo(() => totalsOf(periodMetricsQuery.data ?? []), [periodMetricsQuery.data])

  const monthly = useMemo(() => {
    const byMonth = new Map<string, { views: number; calls: number; directions: number; website: number }>()
    for (const r of yearMetricsQuery.data ?? []) {
      const key = r.date.slice(0, 7)
      const cur = byMonth.get(key) ?? { views: 0, calls: 0, directions: 0, website: 0 }
      cur.views += r.impressions_desktop_maps + r.impressions_desktop_search + r.impressions_mobile_maps + r.impressions_mobile_search
      cur.calls += r.call_clicks
      cur.directions += r.direction_requests
      cur.website += r.website_clicks
      byMonth.set(key, cur)
    }
    return [...byMonth.entries()].sort(([a], [b]) => a.localeCompare(b))
  }, [yearMetricsQuery.data])

  const reviewsByMonth = useMemo(() => {
    const byMonth = new Map<string, { sum: number; count: number }>()
    for (const r of reviewsQuery.data ?? []) {
      if (r.star_rating == null) continue
      const key = r.review_create_time.slice(0, 7)
      const cur = byMonth.get(key) ?? { sum: 0, count: 0 }
      cur.sum += r.star_rating
      cur.count += 1
      byMonth.set(key, cur)
    }
    return [...byMonth.entries()].sort(([a], [b]) => a.localeCompare(b)).slice(-12)
  }, [reviewsQuery.data])

  const filteredReviews: GbpReviewRow[] = useMemo(() => {
    const list = reviewsQuery.data ?? []
    if (reviewFilter === 'unanswered') return list.filter((r) => !r.reply_comment)
    if (reviewFilter === 'negative') return list.filter((r) => (r.star_rating ?? 5) <= 2)
    return list
  }, [reviewsQuery.data, reviewFilter])

  const actionsQuery = useGbpActions(locationId)
  const sendAction = useSendAction(locationId)
  const pendingByTarget = useMemo(() => {
    const m = new Map<string, (typeof actionsQuery.data extends (infer T)[] | undefined ? T : never)>()
    for (const a of actionsQuery.data ?? []) if (a.target && !m.has(a.target)) m.set(a.target, a)
    return m
  }, [actionsQuery.data])

  const latestKeywordMonth = keywordsQuery.data?.[0]?.month
  const latestKeywords = useMemo(
    () => (keywordsQuery.data ?? []).filter((k) => k.month === latestKeywordMonth),
    [keywordsQuery.data, latestKeywordMonth],
  )

  if (locationQuery.isLoading) {
    return (
      <AppShell title="Google Meu Negócio">
        <Skeleton className="h-24 w-full rounded-lg" />
      </AppShell>
    )
  }
  if (!loc) {
    return (
      <AppShell title="Google Meu Negócio">
        <p className="py-12 text-center text-sm text-muted-foreground">Localização não encontrada.</p>
      </AppShell>
    )
  }

  return (
    <AppShell title={loc.title} subtitle={[loc.locality, loc.administrative_area].filter(Boolean).join(' · ') || undefined}>
      <Button variant="ghost" size="sm" className="mb-3 -ml-2" onClick={() => navigate('/gbp')}>
        <ArrowLeft className="size-4" /> Voltar para Google Meu Negócio
      </Button>

      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-lg border bg-card p-4">
        <div>
          <h2 className="text-lg font-semibold">{loc.title}</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            {loc.primary_category ?? 'Sem categoria'} · Última sincronização: {loc.last_synced_at ? formatRelativeTime(loc.last_synced_at) : 'nunca'}
          </p>
        </div>
        <div className="flex gap-4 text-sm">
          <div className="text-center">
            <div className="text-2xl font-semibold tabular-nums">{health ? Math.round(health.profile_score) : '—'}%</div>
            <div className="text-xs text-muted-foreground">Saúde do perfil</div>
          </div>
          <div className="text-center">
            <div className="flex items-center justify-center gap-1 text-2xl font-semibold tabular-nums">
              <Star className="size-5 fill-amber-400 text-amber-400" /> {ptStars(summary?.avg_rating ?? null)}
            </div>
            <div className="text-xs text-muted-foreground">{summary?.total_reviews ?? 0} avaliações</div>
          </div>
        </div>
      </div>

      <Tabs defaultValue="saude">
        <TabsList className="mb-4 flex-wrap">
          <TabsTrigger value="saude">Análise do perfil</TabsTrigger>
          <TabsTrigger value="avaliacoes">Avaliações</TabsTrigger>
          <TabsTrigger value="insights">Insights</TabsTrigger>
          <TabsTrigger value="palavras">Palavras-chave</TabsTrigger>
          <TabsTrigger value="evolucao">Evolução</TabsTrigger>
          <TabsTrigger value="postagens">Postagens</TabsTrigger>
          <TabsTrigger value="perfil">Atualizar perfil</TabsTrigger>
          <TabsTrigger value="ferramentas">Ferramentas</TabsTrigger>
        </TabsList>

        <TabsContent value="saude">
          <GbpAnalysis locationId={locationId} location={loc} />
        </TabsContent>

        <TabsContent value="avaliacoes">
          <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat label="Nota média" value={ptStars(summary?.avg_rating ?? null)} />
            <Stat label="Últimos 30 dias" value={`${summary?.reviews_30d ?? 0} (${ptStars(summary?.avg_rating_30d ?? null)})`} />
            <Stat label="Taxa de resposta" value={summary?.response_rate != null ? `${summary.response_rate.toString().replace('.', ',')}%` : '—'} />
            <Stat label="Sem resposta" value={String(summary?.unanswered ?? 0)} tone={summary?.unanswered_negative ? 'bad' : undefined} />
          </div>
          <div className="mb-3 flex items-center gap-2">
            <Select value={reviewFilter} onValueChange={(v) => setReviewFilter((v ?? 'all') as typeof reviewFilter)}>
              <SelectTrigger className="w-56">
                <SelectValue>
                  {(v: string) => (v === 'unanswered' ? 'Sem resposta' : v === 'negative' ? 'Notas 1 e 2' : 'Todas as avaliações')}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas as avaliações</SelectItem>
                <SelectItem value="unanswered">Sem resposta</SelectItem>
                <SelectItem value="negative">Notas 1 e 2</SelectItem>
              </SelectContent>
            </Select>
            <span className="text-xs text-muted-foreground">Mostrando {filteredReviews.length} (últimas 500)</span>
          </div>
          <div className="space-y-2">
            {filteredReviews.map((r) => (
              <div key={r.id} className="rounded-lg border bg-card p-3">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span className="font-medium text-foreground">{r.reviewer_display_name ?? 'Anônimo'}</span>
                  <span>{new Date(r.review_create_time).toLocaleDateString('pt-BR')}</span>
                </div>
                <div className="mt-1 flex items-center gap-0.5">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star key={i} className={`size-3.5 ${i < (r.star_rating ?? 0) ? 'fill-amber-400 text-amber-400' : 'text-gray-300'}`} />
                  ))}
                </div>
                {reviewPt(r) && <p className="mt-2 text-sm">{reviewPt(r)}</p>}
                {r.reply_comment && (
                  <div className="mt-2 rounded-md bg-muted p-2 text-xs">
                    <span className="font-medium">Sua resposta:</span> {r.reply_comment}
                  </div>
                )}
                <ReviewReplyBox
                  review={r}
                  pendingAction={pendingByTarget.get(r.google_review_id)}
                  sending={sendAction.isPending}
                  onSend={(type: GbpActionType, target, payload) => sendAction.mutate({ type, target, payload })}
                />
              </div>
            ))}
            {filteredReviews.length === 0 && <p className="py-10 text-center text-sm text-muted-foreground">Nenhuma avaliação nesse filtro.</p>}
          </div>
        </TabsContent>

        <TabsContent value="insights">
          <div className="mb-4 flex items-center gap-2">
            <Select value={preset} onValueChange={(v) => setPreset((v ?? 'last30') as PeriodPreset)}>
              <SelectTrigger className="w-56">
                <SelectValue>{(v: string) => PRESETS.find((p) => p.value === v)?.label}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {PRESETS.map((p) => (
                  <SelectItem key={p.value} value={p.value}>
                    {p.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat label="Visualizações (total)" value={formatMetricValue(totals.views, 'integer')} />
            <Stat label="Pesquisa Google" value={formatMetricValue(totals.search, 'integer')} />
            <Stat label="Google Maps" value={formatMetricValue(totals.maps, 'integer')} />
            <Stat label="Ligações" value={formatMetricValue(totals.calls, 'integer')} />
            <Stat label="Rotas pedidas" value={formatMetricValue(totals.directions, 'integer')} />
            <Stat label="Cliques no site" value={formatMetricValue(totals.website, 'integer')} />
            <Stat label="Conversas" value={formatMetricValue(totals.conversations, 'integer')} />
            <Stat label="Reservas" value={formatMetricValue(totals.bookings, 'integer')} />
          </div>
        </TabsContent>

        <TabsContent value="palavras">
          {latestKeywords.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              Ainda sem dados de palavras-chave para essa localização. O Google publica o mês fechado com alguns dias de atraso.
            </p>
          ) : (
            <>
              <p className="mb-3 text-xs text-muted-foreground">
                Mês de referência: {new Date(latestKeywordMonth + 'T00:00:00').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}. Palavras
                abaixo do limite do Google aparecem como &quot;menos de 15&quot;.
              </p>
              <div className="rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Palavra-chave</TableHead>
                      <TableHead className="text-right">Impressões</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {latestKeywords.map((k) => (
                      <TableRow key={k.keyword}>
                        <TableCell className="font-medium">{k.keyword}</TableCell>
                        <TableCell className="text-right tabular-nums">
                          {k.below_threshold ? 'menos de 15' : formatMetricValue(k.impressions, 'integer')}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </>
          )}
        </TabsContent>

        <TabsContent value="evolucao">
          <h3 className="mb-2 text-sm font-semibold text-muted-foreground">Visualizações e ações por mês (últimos 12 meses)</h3>
          <div className="mb-6 rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Mês</TableHead>
                  <TableHead className="text-right">Visualizações</TableHead>
                  <TableHead className="text-right">Ligações</TableHead>
                  <TableHead className="text-right">Rotas</TableHead>
                  <TableHead className="text-right">Cliques no site</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {monthly.map(([m, v]) => (
                  <TableRow key={m}>
                    <TableCell>{new Date(m + '-01T00:00:00').toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' })}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMetricValue(v.views, 'integer')}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMetricValue(v.calls, 'integer')}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMetricValue(v.directions, 'integer')}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMetricValue(v.website, 'integer')}</TableCell>
                  </TableRow>
                ))}
                {monthly.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={5} className="py-8 text-center text-sm text-muted-foreground">
                      Sem métricas no último ano.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
          <h3 className="mb-2 text-sm font-semibold text-muted-foreground">Nota média de avaliações por mês</h3>
          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Mês</TableHead>
                  <TableHead className="text-right">Avaliações</TableHead>
                  <TableHead className="text-right">Nota média</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {reviewsByMonth.map(([m, v]) => (
                  <TableRow key={m}>
                    <TableCell>{new Date(m + '-01T00:00:00').toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' })}</TableCell>
                    <TableCell className="text-right tabular-nums">{v.count}</TableCell>
                    <TableCell className="text-right tabular-nums">{ptStars(v.sum / v.count)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        <TabsContent value="postagens">
          <PostsTab locationId={locationId} />
        </TabsContent>

        <TabsContent value="perfil">
          <ProfileTab location={loc} locationId={locationId} />
        </TabsContent>

        <TabsContent value="ferramentas">
          <GbpToolsTab locationId={locationId} locationName={loc.title} />
        </TabsContent>
      </Tabs>
    </AppShell>
  )
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: 'bad' }) {
  return (
    <div className="rounded-lg border bg-card p-3">
      <div className={`text-lg font-semibold tabular-nums ${tone === 'bad' ? 'text-red-600' : ''}`}>{value}</div>
      <div className="text-xs text-muted-foreground">{label}</div>
    </div>
  )
}
