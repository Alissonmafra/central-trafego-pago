import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AppShell } from '@/components/layout/AppShell'
import { ProfileCard } from '@/components/gbp-check/ProfileCard'
import { ExternalProfileCard } from '@/components/gbp-check/ExternalProfileCard'
import { ReviewAnalysisBody } from '@/components/gbp/ReviewAnalysisBody'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { ArrowLeft, Download, FileDown, RefreshCw } from 'lucide-react'
import {
  downloadGbpReviewsPdf,
  getGbpChecklistLocations,
  getGbpExternalProfiles,
  getGbpLocationIdByPlaceId,
  getGbpPreAnalyses,
  getGbpReviewScan,
  getGbpReviewsFull,
  requestGbpReviewCollect,
  requestGbpReviewStart,
} from '@/lib/api'
import type { GbpReviewScanRow } from '@/lib/api'
import { cityFromAddress } from '@/lib/gbp/segment'
import type { FullReview } from '@/lib/gbp/reviews-full'
import type { GbpPreAnalysis } from '@/types'

type Mode = 'client' | 'external'

export default function GbpAnaliseAvaliacoes() {
  const queryClient = useQueryClient()
  const [mode, setMode] = useState<Mode>('client')
  const clientsInfo = useQuery({ queryKey: ['gbp-checklist-locations'], queryFn: getGbpChecklistLocations })
  const analyses = useQuery({ queryKey: ['gbp-pre-analyses'], queryFn: getGbpPreAnalyses })
  const profiles = useQuery({ queryKey: ['gbp-external-profiles'], queryFn: getGbpExternalProfiles })
  const businesses = useMemo(
    () => (profiles.data ?? []).map((p) => (analyses.data ?? []).find((a: GbpPreAnalysis) => a.status === 'done' && a.query === p.business_query)).filter((a): a is GbpPreAnalysis => !!a),
    [profiles.data, analyses.data],
  )

  const [clientId, setClientId] = useState<number | null>(null)
  const [businessId, setBusinessId] = useState<number | null>(null)
  const clientRow = (clientsInfo.data ?? []).find((l) => l.id === (clientId ?? clientsInfo.data?.[0]?.id))
  const business = businesses.find((b) => b.id === (businessId ?? businesses[0]?.id))
  const placeId = mode === 'external' ? business?.place_id ?? null : null

  const clientReviews = useQuery({
    queryKey: ['gbp-reviews-full', clientRow?.id],
    queryFn: () => getGbpReviewsFull(clientRow!.id, 500),
    enabled: mode === 'client' && !!clientRow,
  })

  const scan = useQuery({
    queryKey: ['gbp-review-scan', placeId],
    queryFn: async (): Promise<GbpReviewScanRow | null> => {
      const row = await getGbpReviewScan(placeId!)
      if (row?.status === 'pending') {
        await requestGbpReviewCollect(placeId!)
        return getGbpReviewScan(placeId!)
      }
      return row
    },
    enabled: mode === 'external' && !!placeId,
    refetchInterval: (q) => (q.state.data?.status === 'pending' ? 10000 : false),
  })

  const start = useMutation({
    mutationFn: () => requestGbpReviewStart(placeId!),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['gbp-review-scan', placeId] }),
  })

  const aiLocationId = useQuery({
    queryKey: ['gbp-ai-location-for-place', mode === 'client' ? clientRow?.id ?? null : placeId],
    queryFn: () => (mode === 'client' ? Promise.resolve(clientRow!.id) : getGbpLocationIdByPlaceId(placeId!)),
    enabled: mode === 'client' ? !!clientRow : !!placeId,
  })

  const normalized: FullReview[] = useMemo(() => {
    if (mode === 'client') {
      return (clientReviews.data ?? []).map((r) => ({
        rating: r.star_rating,
        text: r.comment_pt || r.comment || null,
        date: r.review_create_time,
        reply: !!r.reply_comment,
        localGuide: null,
        images: null,
        likes: null,
        reviewer: r.reviewer_display_name,
      }))
    }
    return (scan.data?.sample ?? []).map((s) => ({
      rating: s.rating,
      text: s.text,
      date: s.date,
      reply: s.reply,
      localGuide: s.localGuide,
      images: s.images ?? null,
      likes: s.likes ?? null,
      reviewer: s.reviewer,
    }))
  }, [mode, clientReviews.data, scan.data])

  const profileTotal = mode === 'client' ? normalized.length : business?.result?.review_count ?? scan.data?.total_reviews ?? null
  const businessName = mode === 'client' ? clientRow?.title ?? null : business?.result?.name ?? null
  const city = mode === 'client' ? null : cityFromAddress(business?.result?.address ?? null)

  const pdf = useMutation({
    mutationFn: () => downloadGbpReviewsPdf(aiLocationId.data!, `avaliacoes-${(businessName ?? 'gbp').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.pdf`),
  })

  const loading = clientsInfo.isLoading || analyses.isLoading
  const isPending = scan.data?.status === 'pending' || start.isPending
  const hasScan = mode === 'external' && scan.data?.status === 'done'
  const tabClass = (active: boolean) => `px-3 py-1.5 text-sm ${active ? 'rounded bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'}`
  const hasData = normalized.length > 0

  return (
    <AppShell title="Análise de avaliações" subtitle="Avaliações de um cliente ou de um perfil que ainda não é cliente">
      <Link to="/gbp" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Google Meu Negócio
      </Link>

      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-end gap-3">
          <div role="tablist" className="inline-flex rounded-md border p-0.5">
            <button type="button" role="tab" aria-selected={mode === 'client'} className={tabClass(mode === 'client')} onClick={() => setMode('client')}>Cliente</button>
            <button type="button" role="tab" aria-selected={mode === 'external'} className={tabClass(mode === 'external')} onClick={() => setMode('external')}>Perfil externo</button>
          </div>
          {mode === 'client' ? (
            <label className="space-y-1 text-sm">
              <span className="font-medium">Cliente</span>
              <select className="h-9 w-72 rounded-md border bg-background px-2" value={clientRow?.id ?? ''} onChange={(e) => setClientId(Number(e.target.value))}>
                {(clientsInfo.data ?? []).map((l) => <option key={l.id} value={l.id}>{l.title}</option>)}
              </select>
            </label>
          ) : (
            <>
              <label className="space-y-1 text-sm">
                <span className="font-medium">Perfil pesquisado</span>
                <select className="h-9 w-72 rounded-md border bg-background px-2" value={business?.id ?? ''} onChange={(e) => setBusinessId(Number(e.target.value))}>
                  {businesses.map((b) => <option key={b.id} value={b.id}>{b.result?.name}</option>)}
                </select>
              </label>
              <Button size="sm" onClick={() => start.mutate()} disabled={!placeId || isPending}>
                <RefreshCw className={`size-3.5 ${isPending ? 'animate-spin' : ''}`} aria-hidden />
                {isPending ? 'Analisando…' : hasScan ? 'Atualizar dados (tem custo)' : 'Analisar avaliações'}
              </Button>
            </>
          )}
        </div>
        {hasData && (
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => window.print()}>
              <FileDown className="size-3.5" aria-hidden /> PDF para impressão
            </Button>
            <Button size="sm" variant="outline" onClick={() => pdf.mutate()} disabled={aiLocationId.data == null || pdf.isPending}>
              <Download className="size-3.5" aria-hidden /> {pdf.isPending ? 'Gerando PDF…' : 'Baixar PDF'}
            </Button>
          </div>
        )}
      </div>
      {pdf.isError && <p className="mb-3 text-sm text-red-700">Não foi possível gerar o PDF. Tente novamente.</p>}

      {loading && <Skeleton className="h-48 w-full" />}

      {!loading && (
        <div className="grid gap-6 lg:grid-cols-[7fr_3fr]">
          <div className="min-w-0">
            {mode === 'external' && !placeId && <p className="text-sm text-muted-foreground">Escolha um perfil pesquisado na pré-análise.</p>}
            {mode === 'external' && placeId && !hasScan && !isPending && (
              <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                Clique em "Analisar avaliações" para coletar até 500 avaliações mais recentes deste perfil (tem custo, com cache de 7 dias).
              </p>
            )}
            {isPending && <p className="text-sm text-muted-foreground">Coletando as avaliações no Google. Isso leva alguns minutos.</p>}
            {!hasData && mode === 'client' && <p className="text-sm text-muted-foreground">Este cliente ainda não tem avaliações sincronizadas.</p>}

            {hasData && (
              <ReviewAnalysisBody reviews={normalized} profileTotal={profileTotal} businessName={businessName} city={city} aiLocationId={aiLocationId.data ?? null} mode={mode} />
            )}
          </div>

          <div className="space-y-6 print:hidden">
            {mode === 'client' && clientRow ? (
              <ProfileCard locationId={clientRow.id} />
            ) : business?.result ? (
              <ExternalProfileCard
                title={business.result.name ?? business.query}
                placeId={business.place_id}
                locality={cityFromAddress(business.result.address)}
                administrativeArea={null}
                category={business.result.category ?? null}
                rating={business.result.rating ?? null}
                reviewCount={business.result.review_count ?? null}
                address={business.result.address ?? null}
                phone={business.result.phone ?? null}
                website={business.result.website ?? null}
                lat={business.result.lat ?? null}
                lng={business.result.lng ?? null}
              />
            ) : null}
          </div>
        </div>
      )}
    </AppShell>
  )
}
