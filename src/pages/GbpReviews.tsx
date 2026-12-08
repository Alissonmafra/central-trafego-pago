import { useEffect, useMemo, useState } from 'react'
import { reviewPt } from '@/lib/gbp/text'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { ArrowLeft, Star, Sparkles, Send, Trash2, Pencil } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { LocationPicker } from '@/components/gbp-check/LocationPicker'
import { useAiJob } from '@/hooks/useAiJob'
import {
  applyGbpReplySettingsToAll,
  createGbpAction,
  deleteGbpReplyDraft,
  getGbpAiJobs,
  getGbpCheckLocations,
  getGbpLocationSettings,
  getGbpReplyDrafts,
  getGbpReviewsFull,
  saveGbpLocationSettings,
} from '@/lib/api'
import { useGbpActions } from '@/components/gbp/GbpWriteTabs'
import { formatRelativeTime } from '@/lib/period'
import type { GbpLocationSettings, GbpReviewFull } from '@/types'

type Tab = 'all' | 'replied' | 'unanswered' | 'awaiting'
const PAGE = 20

const TAB_LABEL: Record<Tab, string> = { all: 'Todas', replied: 'Respondidas', unanswered: 'Não respondidas', awaiting: 'Aguardando confirmação' }
const TONE_LABEL: Record<GbpLocationSettings['reply_tone'], string> = { automatico: 'Automático', amigavel: 'Amigável', serio: 'Sério', persuasivo: 'Persuasivo' }

function Stars({ n }: { n: number | null }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${n ?? 0} de 5 estrelas`}>
      {Array.from({ length: 5 }).map((_, i) => (
        <Star key={i} className={`size-3.5 ${i < (n ?? 0) ? 'fill-amber-400 text-amber-400' : 'text-gray-300'}`} aria-hidden />
      ))}
    </span>
  )
}

function ReviewItem({
  review,
  draft,
  busyAction,
  generating,
  onGenerate,
  onPublishDraft,
  onDiscardDraft,
  onSaveEdit,
  onDeleteReply,
}: {
  review: GbpReviewFull
  draft: string | null
  busyAction: { status: string; error: string | null } | undefined
  generating: boolean
  onGenerate: () => void
  onPublishDraft: (text: string) => void
  onDiscardDraft: () => void
  onSaveEdit: (text: string) => void
  onDeleteReply: () => void
}) {
  const [text, setText] = useState(draft ?? review.reply_comment ?? '')
  const [editing, setEditing] = useState(false)
  // Rascunho novo da IA entra na caixa; se a pessoa já mexeu no texto, ele é oferecido sem apagar nada.
  const [lastDraft, setLastDraft] = useState(draft)
  const [newDraft, setNewDraft] = useState<string | null>(null)
  if (draft !== lastDraft) {
    setLastDraft(draft)
    setNewDraft(null)
    if (!editing) {
      const untouched = text.trim() === '' || text === (lastDraft ?? review.reply_comment ?? '')
      if (draft === null || untouched) setText(draft ?? review.reply_comment ?? '')
      else if (draft !== text) setNewDraft(draft)
    }
  }
  const busy = busyAction?.status === 'pending' || busyAction?.status === 'running'
  const edited = review.review_update_time && review.review_create_time && review.review_update_time !== review.review_create_time

  return (
    <article className="rounded-lg border bg-card p-4" aria-label={`Avaliação de ${review.reviewer_display_name ?? 'anônimo'}`}>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium text-foreground">{review.reviewer_display_name ?? 'Anônimo'}</span>
          <Stars n={review.star_rating} />
          <span className="text-muted-foreground">{formatRelativeTime(review.review_create_time)}</span>
          {edited && <span className="rounded border px-1.5 py-0.5 text-[10px] text-muted-foreground">editada</span>}
        </div>
        {busy && <span className="text-amber-700 dark:text-amber-400">{busyAction?.status === 'pending' ? 'Na fila' : 'Enviando…'}</span>}
        {busyAction?.status === 'error' && <span className="text-red-600">Erro: {busyAction.error}</span>}
      </div>

      {reviewPt(review) ? <p className="mt-2 text-sm">{reviewPt(review)}</p> : <p className="mt-2 text-xs italic text-muted-foreground">Sem comentário</p>}

      {review.reply_comment && !editing && !draft && (
        <div className="mt-3 rounded-md bg-muted/60 p-3 text-sm">
          <div className="mb-1 text-[11px] font-medium uppercase text-muted-foreground">Sua resposta publicada</div>
          {review.reply_comment}
          <div className="mt-2 flex gap-2">
            <Button size="sm" variant="outline" disabled={busy} onClick={() => { setText(review.reply_comment ?? ''); setEditing(true) }}>
              <Pencil className="size-3.5" aria-hidden /> Editar
            </Button>
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => { if (window.confirm('Apagar a resposta publicada?')) onDeleteReply() }}>
              <Trash2 className="size-3.5" aria-hidden /> Apagar resposta
            </Button>
          </div>
        </div>
      )}

      {editing && (
        <div className="mt-3 space-y-2">
          <textarea className="w-full rounded-md border bg-background p-2 text-sm" rows={3} maxLength={4096} value={text} onChange={(e) => setText(e.target.value)} aria-label="Editar resposta" />
          <div className="flex gap-2">
            <Button size="sm" disabled={text.trim().length < 2} onClick={() => { if (window.confirm('Substituir a resposta publicada?')) { onSaveEdit(text.trim()); setEditing(false) } }}>
              <Send className="size-3.5" aria-hidden /> Salvar no Google
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>Cancelar</Button>
          </div>
        </div>
      )}

      {draft && !review.reply_comment && (
        <div className="mt-3 space-y-2 rounded-md border border-dashed p-3">
          <div className="flex items-center gap-1 text-[11px] font-medium uppercase text-muted-foreground">
            <Sparkles className="size-3" aria-hidden /> Sugestão da IA, aguardando sua confirmação
          </div>
          <textarea className="w-full rounded-md border bg-background p-2 text-sm" rows={3} maxLength={4096} value={text} onChange={(e) => setText(e.target.value)} aria-label="Rascunho da resposta" />
          {newDraft && (
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground" aria-live="polite">
              Chegou uma nova sugestão da IA. O texto que você editou foi mantido.
              <Button size="sm" variant="outline" onClick={() => { setText(newDraft); setNewDraft(null) }}>Usar nova sugestão</Button>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <Button size="sm" disabled={busy || text.trim().length < 2} onClick={() => { if (window.confirm('Publicar esta resposta no Google?')) onPublishDraft(text.trim()) }}>
              <Send className="size-3.5" aria-hidden /> Publicar resposta
            </Button>
            <Button size="sm" variant="outline" disabled={generating} onClick={onGenerate}>Gerar outra</Button>
            <Button size="sm" variant="ghost" onClick={onDiscardDraft}>Descartar</Button>
          </div>
        </div>
      )}

      {!draft && !review.reply_comment && !generating && (
        <div className="mt-3">
          <Button size="sm" variant="outline" onClick={onGenerate}>
            <Sparkles className="size-3.5" aria-hidden /> Gerar resposta com IA
          </Button>
        </div>
      )}
      {generating && <p className="mt-3 text-xs text-muted-foreground" aria-live="polite">Gerando sugestão…</p>}
    </article>
  )
}

export default function GbpReviews() {
  const queryClient = useQueryClient()
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [tab, setTab] = useState<Tab>('all')
  const [stars, setStars] = useState<Set<number>>(new Set())
  const [dateStart, setDateStart] = useState('')
  const [dateEnd, setDateEnd] = useState('')
  const [onlyEdited, setOnlyEdited] = useState(false)
  const [applyToAllFeedback, setApplyToAllFeedback] = useState<string | null>(null)
  const [sort, setSort] = useState<'recent' | 'old' | 'high' | 'low'>('recent')
  const [page, setPage] = useState(0)
  const [generatingFor, setGeneratingFor] = useState<string | null>(null)
  const ai = useAiJob()

  const locations = useQuery({ queryKey: ['gbp-check-locations'], queryFn: getGbpCheckLocations })
  const activeId = selectedId ?? locations.data?.[0]?.id ?? null

  const reviews = useQuery({ queryKey: ['gbp-reviews-full', activeId], queryFn: () => getGbpReviewsFull(activeId!), enabled: activeId !== null })
  const drafts = useQuery({ queryKey: ['gbp-reply-drafts', activeId], queryFn: () => getGbpReplyDrafts(activeId!), enabled: activeId !== null })
  const actions = useGbpActions(activeId ?? 0)
  const settings = useQuery({ queryKey: ['gbp-location-settings', activeId], queryFn: () => getGbpLocationSettings(activeId!), enabled: activeId !== null })
  const aiJobs = useQuery({ queryKey: ['gbp-ai-review-jobs', activeId], queryFn: () => getGbpAiJobs(activeId!, 'review_reply'), enabled: activeId !== null, refetchInterval: 4000 })

  const saveSettings = useMutation({
    mutationFn: (s: GbpLocationSettings) => saveGbpLocationSettings(s),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['gbp-location-settings', activeId] }),
  })

  const applyAll = useMutation({
    mutationFn: () => applyGbpReplySettingsToAll((locations.data ?? []).map((l) => l.id), defaults.reply_language, defaults.reply_tone),
    onSuccess: () => {
      setApplyToAllFeedback(`Aplicado a ${(locations.data ?? []).length} localização(ões).`)
      window.setTimeout(() => setApplyToAllFeedback(null), 4000)
      queryClient.invalidateQueries({ queryKey: ['gbp-location-settings'] })
    },
  })

  const draftByReview = useMemo(() => new Map((drafts.data ?? []).map((d) => [d.google_review_id, d.draft])), [drafts.data])
  const actionByTarget = useMemo(() => {
    const m = new Map<string, { status: string; error: string | null }>()
    for (const a of actions.data ?? []) if (a.target) m.set(a.target, { status: a.status, error: a.error })
    return m
  }, [actions.data])
  const pendingGen = useMemo(() => new Set((aiJobs.data ?? []).filter((j) => j.status === 'pending' || j.status === 'running').map((j) => String(j.payload.google_review_id))), [aiJobs.data])
  // Quando um pedido de IA termina, recarrega os rascunhos para a sugestão aparecer sem F5.
  const finishedGen = useMemo(() => (aiJobs.data ?? []).filter((j) => j.status === 'done').map((j) => j.id).join(','), [aiJobs.data])
  useEffect(() => {
    if (finishedGen) queryClient.invalidateQueries({ queryKey: ['gbp-reply-drafts', activeId] })
  }, [finishedGen, activeId, queryClient])

  const filtered = useMemo(() => {
    const rows = (reviews.data ?? []).filter((r) => {
      if (tab === 'replied' && !r.reply_comment) return false
      if (tab === 'unanswered' && (r.reply_comment || draftByReview.has(r.google_review_id))) return false
      if (tab === 'awaiting' && !draftByReview.has(r.google_review_id)) return false
      if (stars.size > 0 && !stars.has(r.star_rating ?? -1)) return false
      if (dateStart && r.review_create_time < dateStart) return false
      if (dateEnd && r.review_create_time > `${dateEnd}T23:59:59`) return false
      if (onlyEdited && !(r.review_update_time && r.review_update_time !== r.review_create_time)) return false
      return true
    })
    rows.sort((a, b) => {
      if (sort === 'old') return a.review_create_time.localeCompare(b.review_create_time)
      if (sort === 'high') return (b.star_rating ?? 0) - (a.star_rating ?? 0)
      if (sort === 'low') return (a.star_rating ?? 0) - (b.star_rating ?? 0)
      return b.review_create_time.localeCompare(a.review_create_time)
    })
    return rows
  }, [reviews.data, tab, stars, dateStart, dateEnd, onlyEdited, sort, draftByReview])

  const pageRows = filtered.slice(page * PAGE, page * PAGE + PAGE)
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE))
  const total = reviews.data?.length ?? 0
  const replied = (reviews.data ?? []).filter((r) => r.reply_comment).length
  const avg = total ? ((reviews.data ?? []).reduce((a, r) => a + (r.star_rating ?? 0), 0) / total).toFixed(2).replace('.', ',') : '—'

  async function generate(review: GbpReviewFull) {
    setGeneratingFor(review.google_review_id)
    await ai.start(activeId!, 'review_reply', {
      google_review_id: review.google_review_id,
      star_rating: review.star_rating,
      reviewer_name: review.reviewer_display_name,
      comment: review.comment,
    })
    await queryClient.invalidateQueries({ queryKey: ['gbp-reply-drafts', activeId] })
    setGeneratingFor(null)
  }

  const publish = useMutation({
    mutationFn: async (args: { review: GbpReviewFull; text: string; kind: 'draft' | 'edit' }) => {
      await createGbpAction(activeId!, 'review_reply', args.review.google_review_id, { comment: args.text })
      if (args.kind === 'draft') await deleteGbpReplyDraft(args.review.google_review_id)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['gbp-reply-drafts', activeId] })
      queryClient.invalidateQueries({ queryKey: ['gbp-actions', activeId] })
    },
  })
  const removeReply = useMutation({
    mutationFn: (review: GbpReviewFull) => createGbpAction(activeId!, 'review_reply_delete', review.google_review_id, {}),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['gbp-actions', activeId] }),
  })
  const discard = useMutation({
    mutationFn: (googleReviewId: string) => deleteGbpReplyDraft(googleReviewId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['gbp-reply-drafts', activeId] }),
  })

  const s = settings.data
  const defaults: GbpLocationSettings = s ?? {
    gmb_location_id: activeId ?? 0, reply_language: 'pt-BR', reply_tone: 'amigavel', post_tone: 'amigavel', use_emojis: true, use_hashtags: false,
    post_length: 'medio', auto_reindex: false, periodic_report: false, included_in_management: true,
  }

  return (
    <AppShell title="Gerenciador de avaliações" subtitle="Responda, edite e acompanhe as avaliações dos perfis">
      <Link to="/gbp" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Google Meu Negócio
      </Link>

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <LocationPicker locations={locations.data ?? []} selectedId={activeId} onSelect={(id) => { setSelectedId(id); setPage(0) }} />
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <label className="flex items-center gap-1">
            Idioma das respostas
            <select className="h-8 rounded-md border bg-background px-2" value={defaults.reply_language} onChange={(e) => saveSettings.mutate({ ...defaults, reply_language: e.target.value })}>
              <option value="pt-BR">Português (Brasil)</option>
              <option value="en-US">Inglês</option>
              <option value="es-ES">Espanhol</option>
              <option value="it">Italiano</option>
            </select>
          </label>
          <label className="flex items-center gap-1">
            Tom
            <select className="h-8 rounded-md border bg-background px-2" value={defaults.reply_tone} onChange={(e) => saveSettings.mutate({ ...defaults, reply_tone: e.target.value as GbpLocationSettings['reply_tone'] })}>
              {Object.entries(TONE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <Button
            size="sm"
            variant="outline"
            disabled={applyAll.isPending || (locations.data ?? []).length === 0}
            onClick={() => {
              if (!window.confirm('Usar este idioma e tom de resposta para todas as localizações?')) return
              applyAll.mutate()
            }}
          >
            {applyAll.isPending ? 'Aplicando…' : 'Usar para todas as localizações'}
          </Button>
          {applyToAllFeedback && <span className="text-muted-foreground">{applyToAllFeedback}</span>}
        </div>
      </div>

      {activeId !== null && (
        <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
          <Kpi label="Avaliações" value={String(total)} />
          <Kpi label="Média" value={avg} />
          <Kpi label="Respondidas" value={total ? `${Math.round((replied / total) * 100)}%` : '—'} />
          <Kpi label="Aguardando confirmação" value={String(drafts.data?.length ?? 0)} />
        </div>
      )}

      <div role="tablist" aria-label="Filtro de avaliações" className="mb-3 flex flex-wrap gap-1">
        {(Object.keys(TAB_LABEL) as Tab[]).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => { setTab(t); setPage(0) }}
            className={`rounded-md px-3 py-1.5 text-xs font-medium ${tab === t ? 'bg-foreground text-background' : 'border text-muted-foreground hover:bg-muted'}`}>
            {TAB_LABEL[t]}
          </button>
        ))}
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-3 text-xs">
        <div className="flex items-center gap-1" role="group" aria-label="Filtrar por estrelas">
          <span className="text-muted-foreground">Estrelas:</span>
          {[5, 4, 3, 2, 1].map((n) => (
            <label key={n} className={`flex items-center gap-1 rounded-md border px-2 py-1 ${stars.has(n) ? 'border-amber-400 bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300' : ''}`}>
              <input
                type="checkbox"
                className="size-3"
                checked={stars.has(n)}
                onChange={() => {
                  setStars((prev) => {
                    const next = new Set(prev)
                    if (next.has(n)) next.delete(n)
                    else next.add(n)
                    return next
                  })
                  setPage(0)
                }}
              />
              {n}
            </label>
          ))}
        </div>
        <label className="flex items-center gap-1">
          De
          <input type="date" className="h-8 rounded-md border bg-background px-1.5" value={dateStart} max={dateEnd || undefined} onChange={(e) => { setDateStart(e.target.value); setPage(0) }} />
        </label>
        <label className="flex items-center gap-1">
          até
          <input type="date" className="h-8 rounded-md border bg-background px-1.5" value={dateEnd} min={dateStart || undefined} onChange={(e) => { setDateEnd(e.target.value); setPage(0) }} />
        </label>
        <label className="flex items-center gap-1"><input type="checkbox" checked={onlyEdited} onChange={(e) => { setOnlyEdited(e.target.checked); setPage(0) }} /> Só editadas</label>
        <select className="h-8 rounded-md border bg-background px-2" aria-label="Ordenar" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}>
          <option value="recent">Mais recentes</option>
          <option value="old">Mais antigas</option>
          <option value="high">Maior nota</option>
          <option value="low">Menor nota</option>
        </select>
        <span className="ml-auto text-muted-foreground">{filtered.length} avaliação(ões)</span>
      </div>

      {(reviews.isLoading || locations.isLoading) && <Skeleton className="h-64 w-full rounded-lg" />}
      {reviews.isError && <p role="alert" className="text-sm text-red-600">Não foi possível carregar as avaliações.</p>}
      {!reviews.isLoading && activeId !== null && filtered.length === 0 && (
        <p className="py-16 text-center text-sm text-muted-foreground">Nenhuma avaliação nesse filtro.</p>
      )}
      {ai.error && <p role="alert" className="mb-3 text-sm text-red-600">{ai.error}</p>}

      <div className="space-y-3">
        {pageRows.map((r) => (
          <ReviewItem
            key={r.google_review_id}
            review={r}
            draft={draftByReview.get(r.google_review_id) ?? null}
            busyAction={actionByTarget.get(r.google_review_id)}
            generating={generatingFor === r.google_review_id || pendingGen.has(r.google_review_id) || (ai.running && generatingFor === r.google_review_id)}
            onGenerate={() => generate(r)}
            onPublishDraft={(text) => publish.mutate({ review: r, text, kind: 'draft' })}
            onDiscardDraft={() => discard.mutate(r.google_review_id)}
            onSaveEdit={(text) => publish.mutate({ review: r, text, kind: 'edit' })}
            onDeleteReply={() => removeReply.mutate(r)}
          />
        ))}
      </div>

      {pages > 1 && (
        <div className="mt-4 flex items-center justify-end gap-2 text-sm">
          <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>Anterior</Button>
          <span className="text-xs text-muted-foreground">Página {page + 1} de {pages}</span>
          <Button variant="outline" size="sm" disabled={page >= pages - 1} onClick={() => setPage((p) => p + 1)}>Próxima</Button>
        </div>
      )}
    </AppShell>
  )
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border bg-card p-3">
      <div className="text-lg font-semibold tabular-nums">{value}</div>
      <div className="text-xs text-muted-foreground">{label}</div>
    </div>
  )
}
