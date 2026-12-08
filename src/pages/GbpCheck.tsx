import { useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AppShell } from '@/components/layout/AppShell'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { RefreshCw, Printer, Share2, Calculator, AlertCircle, Star, ChevronDown, EyeOff, Trash2, ShieldCheck, Settings2, Maximize2, Minimize2 } from 'lucide-react'
import {
  createGbpHealthJob,
  createGbpExternalReport,
  deleteGbpHealthCheck,
  getBlurIncompleteItems,
  getGbpLocation,
  getGbpPreAnalysisIdByPlaceId,
  createGbpShareLink,
  getGbpCheckLocations,
  getGbpCriteriaMeta,
  getGbpHealthHistory,
  getGbpHealthItems,
  getGbpHealthJobsRecent,
  getGbpPlaceRanking,
  getGbpSnapshotPayload,
  getGbpStarCounts,
  downloadGbpReviewsPdf,
  setBlurIncompleteItems,
} from '@/lib/api'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { ReviewSimulatorModal } from '@/components/gbp-check/ReviewSimulatorModal'
import { LocationsHeatTabs } from '@/components/gbp-check/LocationsHeatTabs'
import type { StarDistribution } from '@/lib/gbp/review-simulator'
import { formatRelativeTime } from '@/lib/period'
import { LocationSelectorPill } from '@/components/gbp-check/LocationSelectorPill'
import { Gauge } from '@/components/gbp-check/Gauge'
import { CriteriaList, type CriteriaListHandle } from '@/components/gbp-check/CriteriaList'
import { ProfileCard } from '@/components/gbp-check/ProfileCard'
import { EvolutionChart } from '@/components/gbp-check/EvolutionChart'
import { ShareModal } from '@/components/gbp-check/ShareModal'
import { ReviewGoal } from '@/components/gbp-check/ReviewGoal'
import { ProfileProtectionModal } from '@/components/gbp-check/ProfileProtectionModal'
import { LocationOptionsModal } from '@/components/gbp-check/LocationOptionsModal'
import { BAND_BORDER, BAND_LABEL, BAND_TEXT, bandFromScore } from '@/components/gbp-check/bands'
import { SegmentStats } from '@/components/gbp-check/SegmentStats'
import { RankingMap } from '@/components/ranking/RankingMap'
import { LocationMap } from '@/components/gbp-check/LocationMap'
import { ExternalProfileCard } from '@/components/gbp-check/ExternalProfileCard'
import { evaluatePublic, PUBLIC_CRITERIA_NAMES } from '@/lib/gbp/public-criteria'
import type { GbpCriterionMeta } from '@/types'

export default function GbpCheck() {
  const queryClient = useQueryClient()
  const [params] = useSearchParams()
  const fromUrl = Number(params.get('loc'))
  const [pickedId, setPickedId] = useState<number | null>(Number.isFinite(fromUrl) && fromUrl > 0 ? fromUrl : null)
  const [mutationError, setMutationError] = useState<string | null>(null)
  const [simulatorOpen, setSimulatorOpen] = useState(false)
  const [shareOpen, setShareOpen] = useState(false)
  const [protectionOpen, setProtectionOpen] = useState(false)
  const [locationOptionsOpen, setLocationOptionsOpen] = useState(false)
  const [allExpanded, setAllExpanded] = useState(false)
  const criteriaRef = useRef<CriteriaListHandle>(null)

  const locations = useQuery({ queryKey: ['gbp-check-locations'], queryFn: getGbpCheckLocations })
  const selectedId = pickedId ?? locations.data?.[0]?.id ?? null

  const jobQuery = useQuery({
    queryKey: ['gbp-check-job', selectedId],
    queryFn: () => getGbpHealthJobsRecent(selectedId!),
    enabled: selectedId !== null,
    refetchInterval: (q) => {
      const job = q.state.data?.[0]
      return job && (job.status === 'pending' || job.status === 'running') ? 3000 : false
    },
  })
  const currentJob = jobQuery.data?.[0]
  const busy = currentJob?.status === 'pending' || currentJob?.status === 'running'
  const jobError = currentJob?.status === 'error' ? currentJob.error ?? 'A análise falhou. Tente novamente.' : null
  const actionError = mutationError ?? jobError

  const history = useQuery({
    queryKey: ['gbp-check-history', selectedId],
    queryFn: () => getGbpHealthHistory(selectedId!),
    enabled: selectedId !== null,
    refetchInterval: busy ? 3000 : false,
  })
  const criteria = useQuery({ queryKey: ['gbp-check-criteria'], queryFn: getGbpCriteriaMeta })

  const latest = history.data?.[0]
  const items = useQuery({
    queryKey: ['gbp-check-items', latest?.id],
    queryFn: () => getGbpHealthItems(latest!.id),
    enabled: !!latest,
  })

  const removeAnalysis = useMutation({
    mutationFn: () => deleteGbpHealthCheck(latest!.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['gbp-check-history', selectedId] })
      queryClient.invalidateQueries({ queryKey: ['gbp-check-job', selectedId] })
    },
    onError: () => setMutationError('Não foi possível apagar a análise. Tente novamente.'),
  })

  const analyze = useMutation({
    mutationFn: (type: 'collect_and_evaluate' | 'recalculate') => createGbpHealthJob(selectedId!, type, type === 'recalculate' ? latest?.snapshot_id : undefined),
    onMutate: () => setMutationError(null),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['gbp-check-job', selectedId] })
    },
    onError: () => setMutationError('Não foi possível iniciar a análise. Tente novamente.'),
  })

  // Atualizar dados de um perfil externo (doc 19, §5): refaz a coleta pública (tem custo de API).
  const refreshExternal = useMutation({
    mutationFn: async () => {
      if (!placeId) throw new Error('sem place_id')
      const preAnalysisId = await getGbpPreAnalysisIdByPlaceId(placeId)
      if (!preAnalysisId) throw new Error('pré-análise não encontrada')
      return createGbpExternalReport({ preAnalysisId, segmentPreAnalysisId: null })
    },
    onMutate: () => setMutationError(null),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['gbp-check-history', selectedId] })
      queryClient.invalidateQueries({ queryKey: ['gbp-location', selectedId] })
    },
    onError: () => setMutationError('Não foi possível atualizar os dados públicos agora. Tente novamente.'),
  })

  const downloadPdf = useMutation({
    mutationFn: async () => {
      const link = await createGbpShareLink(selectedId!, 30)
      // PDF gerado no servidor a partir do relatório público, pelo link recém-criado.
      const res = await fetch(`/gbp-pdf/pdf?token=${encodeURIComponent(link.token)}`)
      if (!res.ok) throw new Error('pdf')
      const blob = await res.blob()
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = `relatorio-${(selectedLocation?.title ?? 'gbp').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.pdf`
      a.click()
      URL.revokeObjectURL(a.href)
    },
    onError: () => setMutationError('Não foi possível gerar o PDF. Tente novamente.'),
  })

  const blurPref = useQuery({ queryKey: ['gbp-blur-incomplete'], queryFn: getBlurIncompleteItems })
  const toggleBlur = useMutation({
    mutationFn: (value: boolean) => setBlurIncompleteItems(value),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['gbp-blur-incomplete'] }),
  })

  const reviewsPdf = useMutation({
    mutationFn: () => downloadGbpReviewsPdf(selectedId!, `avaliacoes-${(selectedLocation?.title ?? 'gbp').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.pdf`),
    onError: () => setMutationError('Não foi possível gerar o PDF de avaliações. Tente novamente.'),
  })

  const counts = useMemo(() => {
    const list = items.data ?? []
    return {
      weak: list.filter((i) => i.status < 50).length,
      fair: list.filter((i) => i.status >= 50 && i.status < 80).length,
      good: list.filter((i) => i.status >= 80).length,
    }
  }, [items.data])

  const selectedLocation = locations.data?.find((l) => l.id === selectedId)
  const locationDetail = useQuery({ queryKey: ['gbp-location', selectedId], queryFn: () => getGbpLocation(selectedId!), enabled: selectedId !== null })
  const score = latest ? Math.round(latest.score) : null
  const isExternal = locationDetail.data?.is_managed === false
  const itemKeys = new Set((items.data ?? []).map((i) => i.criterion_key))
  const snapshot = useQuery({
    queryKey: ['gbp-snapshot-payload', latest?.snapshot_id],
    queryFn: () => getGbpSnapshotPayload(latest!.snapshot_id),
    enabled: isExternal && !!latest?.snapshot_id,
  })
  const placeId = locationDetail.data?.place_id ?? null
  const publicMode = isExternal && !!snapshot.data?.publicInput
  // "Redes sociais" vem da varredura do site do negócio — sem site cadastrado não tem onde
  // procurar, e pedir acesso ao perfil não resolve isso (não é um dado que exista por trás do
  // login). Mostrar "Solicite acesso" aqui seria prometer algo que o acesso não entrega (pedido
  // Admin 2026-10-29).
  const noWebsite = publicMode && !snapshot.data?.publicInput?.website
  const publicMeta: GbpCriterionMeta[] = Object.entries(PUBLIC_CRITERIA_NAMES).map(([key, name], idx) => ({
    key,
    name,
    why: key === 'social_networks' && noWebsite ? 'Este negócio não tem site cadastrado no Google — sem site não há onde procurar redes sociais.' : '',
    category: '',
    sort_order: idx,
  }))
  const publicNullKeys = publicMode ? new Set(evaluatePublic(snapshot.data!.publicInput!).filter((r) => r.score == null).map((r) => r.key)) : null
  // Fotos 360°, Vídeos e Data da última foto do proprietário nunca têm dado público (o DataForSEO
  // não traz esse tipo/data de foto) — só dá pra ver pedindo acesso ao perfil. Pedido Admin
  // 2026-10-29: tirar da lista em vez de mostrar como pendência, já que a maioria dos perfis
  // externos nunca vai ter esse acesso pedido/concedido.
  const NEVER_SHOW_UNAVAILABLE = new Set(['photos_360', 'videos', 'last_owner_photo_days'])
  const unavailable = (
    publicMode ? publicMeta.filter((m) => publicNullKeys!.has(m.key)) : isExternal && criteria.data ? criteria.data.filter((m) => !itemKeys.has(m.key)) : []
  ).filter((m) => !NEVER_SHOW_UNAVAILABLE.has(m.key))
  const ranking = useQuery({
    queryKey: ['gbp-place-ranking', placeId],
    queryFn: () => getGbpPlaceRanking(placeId!),
    enabled: isExternal && !!placeId,
  })
  const band = score !== null ? bandFromScore(score) : null

  const starCounts = useQuery({
    queryKey: ['gbp-star-counts', selectedId],
    queryFn: () => getGbpStarCounts(selectedId!),
    enabled: !isExternal && selectedId !== null,
  })
  const starDistribution: StarDistribution | null = useMemo(() => {
    if (isExternal) {
      const d = snapshot.data?.businessInfo?.distribution
      if (!d) return null
      return { 1: d['1'] ?? 0, 2: d['2'] ?? 0, 3: d['3'] ?? 0, 4: d['4'] ?? 0, 5: d['5'] ?? 0 }
    }
    if (!starCounts.data) return null
    const dist: StarDistribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }
    for (const r of starCounts.data) {
      if (r.star_rating && r.star_rating >= 1 && r.star_rating <= 5) dist[r.star_rating as 1 | 2 | 3 | 4 | 5]++
    }
    return dist
  }, [isExternal, snapshot.data, starCounts.data])

  return (
    <AppShell title="GBP Check" subtitle="Diagnóstico do perfil de empresa no Google">
      <div className="mb-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <LocationSelectorPill
          pickedName={locationDetail.data?.title ?? selectedLocation?.title ?? null}
          showNewTab={false}
          onPickClient={(c) => { setPickedId(c.id); setMutationError(null) }}
          onPickExternal={(e) => { setPickedId(e.id); setMutationError(null) }}
        />
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <span className="text-xs text-muted-foreground" aria-live="polite">
            {latest ? `Última análise ${formatRelativeTime(latest.created_at)}` : 'Ainda sem análise'}
          </span>
          {!isExternal && (
            <Button size="sm" onClick={() => analyze.mutate('collect_and_evaluate')} disabled={!selectedId || busy || analyze.isPending}>
              <RefreshCw className={`size-3.5 ${busy ? 'animate-spin' : ''}`} aria-hidden />
              {busy ? 'Analisando…' : 'Analisar agora'}
            </Button>
          )}
          {isExternal && placeId && (
            <Button size="sm" variant="outline" onClick={() => refreshExternal.mutate()} disabled={refreshExternal.isPending}>
              <RefreshCw className={`size-3.5 ${refreshExternal.isPending ? 'animate-spin' : ''}`} aria-hidden />
              {refreshExternal.isPending ? 'Atualizando…' : 'Atualizar dados (tem custo)'}
            </Button>
          )}
        </div>
      </div>

      {actionError && (
        <div role="alert" className="mb-4 flex items-start gap-2 rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-800 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200">
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
          {actionError}
        </div>
      )}

      {locations.isLoading && <Skeleton className="h-96 w-full rounded-lg" />}
      {locations.isError && <p className="py-12 text-center text-sm text-red-600">Não foi possível carregar as localizações.</p>}
      {!locations.isLoading && (locations.data ?? []).length === 0 && (
        <p className="py-16 text-center text-sm text-muted-foreground">Nenhuma localização gerenciada. Sincronize os perfis em Google Meu Negócio.</p>
      )}

      {selectedId !== null && (
        <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
          <div className="min-w-0 space-y-6">
            {/* Mapas no topo só na Pré-análise/perfil externo (doc 25, §1.1) — na Análise Completa não aparecem. */}
            {isExternal && locationDetail.data?.place_id && (
              <LocationsHeatTabs
                placeId={locationDetail.data.place_id}
                lat={locationDetail.data.latitude ?? null}
                lng={locationDetail.data.longitude ?? null}
                primaryCategory={locationDetail.data.primary_category}
                targetName={locationDetail.data.title}
                gmbLocationId={null}
              />
            )}
            {history.isLoading && <Skeleton className="h-72 w-full rounded-lg" />}
            {history.isError && <p className="text-sm text-red-600">Não foi possível carregar a análise.</p>}

            {!history.isLoading && !latest && (
              <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed p-10 text-center">
                <Calculator className="size-8 text-muted-foreground" aria-hidden />
                {isExternal ? (
                  <p className="text-sm text-muted-foreground">{busy ? 'Gerando o relatório deste perfil…' : 'Relatório ainda não gerado.'}</p>
                ) : (
                  <>
                    <p className="text-sm text-muted-foreground">Este perfil ainda não foi analisado.</p>
                    <Button onClick={() => analyze.mutate('collect_and_evaluate')} disabled={busy || analyze.isPending}>
                      Analisar agora
                    </Button>
                  </>
                )}
              </div>
            )}

            {latest && score !== null && band && (
              <>
                {history.data && history.data.length >= 2 && Math.round(history.data[0].score) !== Math.round(history.data[1].score) && (
                  <div role="status" className={`rounded-md border p-3 text-sm ${Math.round(history.data[0].score) > Math.round(history.data[1].score) ? 'border-emerald-300 bg-emerald-50 text-emerald-800' : 'border-red-300 bg-red-50 text-red-800'}`}>
                    Alerta de nota: mudou de {Math.round(history.data[1].score)} para {Math.round(history.data[0].score)} desde a análise anterior.
                  </div>
                )}
                <div className={`grid gap-3 md:grid-cols-2 ${BAND_BORDER[band]}`}>
                  <section aria-labelledby="score-title" className="rounded-[32px] border bg-card p-6 text-center shadow-[0_20px_60px_rgba(0,0,0,.1)] md:min-h-[26rem]">
                    <h2 id="score-title" className="text-2xl font-bold text-foreground">Pontuação geral</h2>
                    <p className="mt-1 text-sm text-muted-foreground">Desempenho do negócio</p>
                    <div className="mt-4 flex justify-center">
                      <Gauge score={score} />
                    </div>
                  </section>

                  <section aria-labelledby="score-detail-title" className="rounded-[32px] border bg-card p-6 shadow-[0_20px_60px_rgba(0,0,0,.1)] md:min-h-[26rem]">
                    <h2 id="score-detail-title" className="text-center text-2xl font-bold text-foreground">Pontuação detalhada</h2>
                    <div className="mt-5 space-y-4">
                      {(
                        [
                          { key: 'weak', label: 'Fraco', legend: 'Métricas que precisam de atenção', value: counts.weak, gradient: 'linear-gradient(135deg,#FF6B6B,#EE5A24)' },
                          { key: 'fair', label: 'Razoável', legend: 'Métricas com potencial de melhoria', value: counts.fair, gradient: 'linear-gradient(135deg,#FFD93D,#FFB800)' },
                          { key: 'good', label: 'Bom', legend: 'Métricas em excelente estado', value: counts.good, gradient: 'linear-gradient(135deg,#51CF66,#40C057)' },
                        ] as const
                      ).map((c) => (
                        <div key={c.key} className="flex items-center gap-4 rounded-[20px] border border-[#E2E8F0] p-6">
                          <span className="flex size-11 shrink-0 items-center justify-center rounded-full text-base font-bold text-white shadow" style={{ background: c.gradient }}>
                            {c.value}
                          </span>
                          <div>
                            <div className="text-base font-semibold text-foreground">{c.label}</div>
                            <div className="text-sm" style={{ color: '#718096' }}>{c.legend}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                    <p className="mt-4 text-center text-xs text-muted-foreground">
                      Nota média dos 20 critérios. Faixas: abaixo de 60 fraco, de 60 a 79 razoável, a partir de 80 bom. Faixa atual:{' '}
                      <strong className={BAND_TEXT[band]}>{BAND_LABEL[band]}</strong>.
                    </p>
                  </section>
                </div>

                <div className="flex flex-wrap items-center gap-2 print:hidden">
                  <DropdownMenu>
                    <DropdownMenuTrigger render={
                      <Button variant="outline" size="sm">
                        Ações <ChevronDown className="size-3.5" aria-hidden />
                      </Button>
                    } />
                    <DropdownMenuContent>
                      <DropdownMenuItem onClick={() => downloadPdf.mutate()} disabled={downloadPdf.isPending}>
                        <Printer className="size-3.5" aria-hidden /> Baixar PDF
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => window.print()}>
                        <Printer className="size-3.5" aria-hidden /> Baixar PDF para impressão
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => reviewsPdf.mutate()} disabled={reviewsPdf.isPending}>
                        <Printer className="size-3.5" aria-hidden /> Baixar PDF de avaliações
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => setSimulatorOpen(true)} disabled={!starDistribution}>
                        <Calculator className="size-3.5" aria-hidden /> Simulador de avaliações
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => setShareOpen(true)}>
                        <Share2 className="size-3.5" aria-hidden /> Compartilhar
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      {!isExternal && (
                        <DropdownMenuItem onClick={() => setProtectionOpen(true)}>
                          <ShieldCheck className="size-3.5" aria-hidden /> Proteção do perfil
                        </DropdownMenuItem>
                      )}
                      {!isExternal && (
                        <DropdownMenuItem onClick={() => setLocationOptionsOpen(true)}>
                          <Settings2 className="size-3.5" aria-hidden /> Opções de localização
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuItem onClick={() => toggleBlur.mutate(!blurPref.data)} disabled={toggleBlur.isPending}>
                        <EyeOff className="size-3.5" aria-hidden /> {blurPref.data ? 'Desembaçar itens incompletos' : 'Embaçar itens incompletos'}
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => { criteriaRef.current?.[allExpanded ? 'collapseAll' : 'expandAll'](); setAllExpanded((v) => !v) }}>
                        {allExpanded ? <Minimize2 className="size-3.5" aria-hidden /> : <Maximize2 className="size-3.5" aria-hidden />} {allExpanded ? 'Recolher tudo' : 'Expandir tudo'}
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => analyze.mutate('recalculate')} disabled={busy || analyze.isPending || !latest.snapshot_id}>
                        <RefreshCw className="size-3.5" aria-hidden /> Recalcular com a regra atual
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        variant="destructive"
                        disabled={busy || removeAnalysis.isPending}
                        onClick={() => { if (window.confirm('Apagar esta análise? Essa ação não pode ser desfeita.')) removeAnalysis.mutate() }}
                      >
                        <Trash2 className="size-3.5" aria-hidden /> Apagar análise
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>

                {items.isLoading && <Skeleton className="h-64 w-full rounded-lg" />}
                {publicMode && snapshot.data?.collectedAt && (
                  <p className="text-xs text-muted-foreground">
                    Fonte: dados públicos • coletado em {new Date(snapshot.data.collectedAt).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                  </p>
                )}
                {publicMode && publicMeta.length > 0 && (
                  <p className="text-xs text-muted-foreground">
                    Nota calculada com {publicMeta.length - unavailable.length} de {publicMeta.length} critérios ({unavailable.length} sem dado público)
                  </p>
                )}
                {items.data && (publicMode || criteria.data) && <CriteriaList ref={criteriaRef} items={items.data} meta={publicMode ? publicMeta : criteria.data!} unavailable={unavailable} blur={!!blurPref.data} requestAccessHint={publicMode} />}
                {isExternal && locationDetail.data?.latitude != null && locationDetail.data?.longitude != null && (
                  <section aria-labelledby="map-title" className="space-y-2">
                    <h2 id="map-title" className="text-base font-semibold">Localização</h2>
                    <LocationMap lat={locationDetail.data.latitude} lng={locationDetail.data.longitude} title={locationDetail.data.title} />
                  </section>
                )}
                {isExternal && snapshot.data?.recentReviews && snapshot.data.recentReviews.length > 0 && (
                  <section aria-labelledby="reviews-title" className="space-y-2">
                    <h2 id="reviews-title" className="text-base font-semibold">Avaliações mais relevantes</h2>
                    <ul className="space-y-2">
                      {snapshot.data.recentReviews.map((rv, i) => (
                        <li key={i} className="rounded-lg border bg-card p-3 text-sm">
                          <div className="mb-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                            <span className="flex items-center gap-0.5"><Star className="size-3 fill-amber-400 text-amber-400" aria-hidden /> {rv.rating ?? '—'}</span>
                            <span>{rv.author ?? 'Anônimo'}</span>
                            <span>{rv.when ?? ''}</span>
                          </div>
                          {rv.text ? <p>{rv.text}</p> : <p className="italic text-muted-foreground">Sem texto</p>}
                        </li>
                      ))}
                    </ul>
                    <p className="text-xs text-muted-foreground">A API pública traz no máximo 5 avaliações, sem o histórico completo.</p>
                  </section>
                )}
                {isExternal && snapshot.data?.segment && locationDetail.data && (
                  <SegmentStats
                    candidates={snapshot.data.segment.candidates}
                    keyword={snapshot.data.segment.keyword}
                    client={{ name: locationDetail.data.title, placeId, rating: snapshot.data.reviews.average, review_count: snapshot.data.reviews.total }}
                  />
                )}
                {isExternal && ranking.data && (
                  <section aria-labelledby="heat-title" className="space-y-2">
                    <h2 id="heat-title" className="text-base font-semibold">Mapa de calor: {ranking.data.keyword}</h2>
                    <p className="text-xs text-muted-foreground">
                      Posição do seu cliente em cada ponto da região ({ranking.data.radius_km} km). Verde: no topo. Vermelho: fora do ranking.
                    </p>
                    <RankingMap
                      center={{ lat: ranking.data.center_lat, lng: ranking.data.center_lng }}
                      radiusKm={ranking.data.radius_km}
                      points={ranking.data.points.map((p) => ({ lat: p.lat, lng: p.lng, rank: p.rank, top: p.top }))}
                    />
                  </section>
                )}
              </>
            )}

            {latest && (
              <section aria-labelledby="evo-title" className="rounded-lg border bg-card p-4 sm:p-6 print:hidden">
                <h2 id="evo-title" className="mb-3 text-base font-semibold">
                  Evolução da nota
                </h2>
                <EvolutionChart checks={history.data ?? []} />
              </section>
            )}
          </div>

          <div className="space-y-6">
            {isExternal && locationDetail.data ? (
              <ExternalProfileCard
                title={locationDetail.data.title}
                placeId={placeId}
                locality={locationDetail.data.locality ?? null}
                administrativeArea={locationDetail.data.administrative_area ?? null}
                category={snapshot.data?.profile.primaryCategory ?? null}
                rating={snapshot.data?.reviews.average ?? null}
                reviewCount={snapshot.data?.reviews.total ?? null}
                businessInfo={snapshot.data?.businessInfo ?? null}
                description={locationDetail.data.description}
              />
            ) : (
              <ProfileCard locationId={selectedId} />
            )}
            {selectedId !== null && <ReviewGoal locationId={selectedId} external={isExternal && snapshot.data ? { avgRating: snapshot.data.reviews.average, totalReviews: snapshot.data.reviews.total } : undefined} />}
            {selectedLocation && <p className="text-xs text-muted-foreground">Identificador do local: {selectedLocation.id}</p>}
          </div>
        </div>
      )}
      <ReviewSimulatorModal
        open={simulatorOpen}
        onOpenChange={setSimulatorOpen}
        businessName={selectedLocation?.title ?? null}
        distribution={starDistribution}
      />
      {selectedId !== null && <ShareModal open={shareOpen} onOpenChange={setShareOpen} locationId={selectedId} />}
      {selectedId !== null && !isExternal && <ProfileProtectionModal open={protectionOpen} onOpenChange={setProtectionOpen} locationId={selectedId} />}
      {selectedId !== null && !isExternal && <LocationOptionsModal open={locationOptionsOpen} onOpenChange={setLocationOptionsOpen} locationId={selectedId} />}
    </AppShell>
  )
}
