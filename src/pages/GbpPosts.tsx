import { useCallback, useEffect, useMemo, useState, type ChangeEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { ArrowLeft, CalendarClock, ChevronLeft, ChevronRight, Download, List, Plus, Send, Sparkles, Trash2, X } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { LocationPicker } from '@/components/gbp-check/LocationPicker'
import { MonthCalendar, CalendarLegend, type CalendarEvent } from '@/components/gbp-check/PostCalendar'
import { useAiJob } from '@/hooks/useAiJob'
import { createGbpAction, getGbpCheckLocations, getGbpInstagramImportCandidates, getGbpLocalPosts, getGbpScheduledPosts } from '@/lib/api'
import { formatRelativeTime } from '@/lib/period'
import { GBP_IMAGE_TYPES, importGbpPostFromInstagram, uploadGbpImage } from '@/lib/uploads'

type PostType = 'novidade' | 'oferta' | 'evento'
type CtaKey = 'NONE' | 'BOOK' | 'ORDER' | 'SHOP' | 'LEARN_MORE' | 'SIGN_UP' | 'CALL'

const CTA_LABEL: Record<CtaKey, string> = {
  NONE: 'Sem botão',
  BOOK: 'Reservar',
  ORDER: 'Pedir',
  SHOP: 'Comprar',
  LEARN_MORE: 'Saiba mais',
  SIGN_UP: 'Inscrever-se',
  CALL: 'Ligar',
}
const TYPE_LABEL: Record<PostType, string> = { novidade: 'Novidade', oferta: 'Oferta', evento: 'Evento' }
const LIMIT = 1500
const MONTH_FMT = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' })

function startOfDay(d: Date) {
  const n = new Date(d)
  n.setHours(0, 0, 0, 0)
  return n
}

// Editor de postagem (doc 25, §10): modal com tipo, texto com IA, imagem, CTA e agendamento.
function PostEditorModal({
  open,
  onOpenChange,
  activeId,
  initialDate,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  activeId: number
  initialDate: Date | null
}) {
  const queryClient = useQueryClient()
  const [type, setType] = useState<PostType>('novidade')
  const [text, setText] = useState('')
  const [imageUrl, setImageUrl] = useState('')
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [ctaKey, setCtaKey] = useState<CtaKey>('NONE')
  const [ctaUrl, setCtaUrl] = useState('')
  const [eventTitle, setEventTitle] = useState('')
  const [eventStart, setEventStart] = useState('')
  const [eventEnd, setEventEnd] = useState('')
  const [coupon, setCoupon] = useState('')
  const [offerUrl, setOfferUrl] = useState('')
  const [offerTerms, setOfferTerms] = useState('')
  const [schedule, setSchedule] = useState(() => (initialDate ? `${initialDate.toISOString().slice(0, 10)}T09:00` : ''))
  const [brief, setBrief] = useState('')
  const [ideaFocus, setIdeaFocus] = useState('')
  const [ideas, setIdeas] = useState<{ title: string; text: string }[]>([])
  const [feedback, setFeedback] = useState<string | null>(null)

  // Reseta o formulário sempre que o modal abre: evita que texto/imagem de um cliente fiquem
  // visíveis (e publicáveis por engano) ao abrir "Nova atualização" para outro cliente.
  const resetForm = useCallback((date: Date | null) => {
    setType('novidade')
    setText('')
    setImageUrl('')
    setUploading(false)
    setUploadError(null)
    setCtaKey('NONE')
    setCtaUrl('')
    setEventTitle('')
    setEventStart('')
    setEventEnd('')
    setCoupon('')
    setOfferUrl('')
    setOfferTerms('')
    setSchedule(date ? `${date.toISOString().slice(0, 10)}T09:00` : '')
    setBrief('')
    setIdeaFocus('')
    setIdeas([])
    setFeedback(null)
    setShowInstagramImport(false)
    setImportingPostId(null)
    setImportError(null)
  }, [])

  useEffect(() => {
    if (open) resetForm(initialDate)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, activeId])

  async function handleImageFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setUploadError(null)
    setUploading(true)
    try {
      setImageUrl(await uploadGbpImage(file, activeId))
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Falha no envio da imagem.')
    } finally {
      setUploading(false)
    }
  }

  const [showInstagramImport, setShowInstagramImport] = useState(false)
  const [importingPostId, setImportingPostId] = useState<number | null>(null)
  const [importError, setImportError] = useState<string | null>(null)

  const instagramCandidates = useQuery({
    queryKey: ['gbp-instagram-import-candidates', activeId],
    queryFn: () => getGbpInstagramImportCandidates(activeId),
    enabled: showInstagramImport,
    staleTime: 60_000,
  })

  const aiCaptionSeo = useAiJob((job) => {
    const generated = String((job.result as { text?: string } | null)?.text ?? '')
    if (generated) setText(generated.slice(0, LIMIT))
  })

  async function handleImportInstagramPost(post: { instagram_post_id: number; caption: string | null }) {
    setImportError(null)
    setImportingPostId(post.instagram_post_id)
    try {
      const result = await importGbpPostFromInstagram(activeId, post.instagram_post_id)
      setImageUrl(result.url)
      const rawCaption = (result.caption || post.caption || '').trim()
      // Mostra a legenda original sem hashtags na hora, enquanto a IA termina a versão otimizada para SEO.
      setText(rawCaption.replace(/#\S+/g, '').replace(/\n{3,}/g, '\n\n').trim().slice(0, LIMIT))
      setShowInstagramImport(false)
      if (rawCaption) aiCaptionSeo.start(activeId, 'instagram_caption_seo', { post_type: type, caption: rawCaption })
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Falha ao importar o post.')
    } finally {
      setImportingPostId(null)
    }
  }

  const aiText = useAiJob((job) => {
    const generated = String((job.result as { text?: string } | null)?.text ?? '')
    if (generated) setText(generated.slice(0, LIMIT))
  })
  const aiIdeas = useAiJob((job) => {
    const list = (job.result as { ideas?: { title: string; text: string }[] } | null)?.ideas ?? []
    if (list.length) setIdeas(list)
  })

  const publish = useMutation({
    mutationFn: () =>
      createGbpAction(activeId, 'local_post_create', null, {
        post_type: type,
        summary: text.trim(),
        image_url: imageUrl.trim() || undefined,
        cta_type: ctaKey === 'NONE' ? undefined : ctaKey,
        cta_url: ctaKey === 'NONE' || ctaKey === 'CALL' ? undefined : ctaUrl.trim(),
        event_title: type === 'evento' ? eventTitle.trim() || undefined : undefined,
        event_start: type === 'evento' ? eventStart : undefined,
        event_end: type === 'evento' ? eventEnd : undefined,
        offer_coupon: type === 'oferta' ? coupon.trim() || undefined : undefined,
        offer_url: type === 'oferta' ? offerUrl.trim() || undefined : undefined,
        offer_terms: type === 'oferta' ? offerTerms.trim() || undefined : undefined,
        scheduled_at: schedule ? new Date(schedule).toISOString() : undefined,
      }),
    onSuccess: () => {
      setFeedback(schedule ? 'Postagem agendada. Ela será enviada no horário escolhido.' : 'Postagem enviada para a fila. Publica em até 1 minuto.')
      setText('')
      queryClient.invalidateQueries({ queryKey: ['gbp-scheduled', activeId] })
      window.setTimeout(() => { setFeedback(null); onOpenChange(false) }, 1400)
    },
    onError: () => setFeedback('Não foi possível enviar a postagem. Tente novamente.'),
  })

  const canPublish = text.trim().length > 0 && text.length <= LIMIT && (type !== 'evento' || (eventStart && eventEnd)) && (ctaKey === 'NONE' || ctaKey === 'CALL' || ctaUrl.startsWith('http'))
  const counter = `${text.length}/${LIMIT}`
  const previewCtaLabel = CTA_LABEL[ctaKey]

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Nova atualização</DialogTitle>
        </DialogHeader>
        <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
          <section className="space-y-4">
            <div role="radiogroup" aria-label="Tipo de postagem" className="inline-flex overflow-hidden rounded-md border text-xs">
              {(Object.keys(TYPE_LABEL) as PostType[]).map((t) => (
                <button key={t} type="button" role="radio" aria-checked={type === t} onClick={() => setType(t)}
                  className={`px-3 py-1.5 font-medium ${type === t ? 'bg-foreground text-background' : 'text-muted-foreground hover:bg-muted'}`}>
                  {TYPE_LABEL[t]}
                </button>
              ))}
            </div>

            {type === 'evento' && (
              <div className="grid gap-3 sm:grid-cols-3">
                <Input placeholder="Título do evento" value={eventTitle} onChange={(e) => setEventTitle(e.target.value)} />
                <label className="text-xs text-muted-foreground">Início<Input type="datetime-local" value={eventStart} onChange={(e) => setEventStart(e.target.value)} /></label>
                <label className="text-xs text-muted-foreground">Fim<Input type="datetime-local" value={eventEnd} onChange={(e) => setEventEnd(e.target.value)} /></label>
              </div>
            )}
            {type === 'oferta' && (
              <div className="grid gap-3 sm:grid-cols-3">
                <Input placeholder="Código do cupom (opcional)" value={coupon} onChange={(e) => setCoupon(e.target.value)} />
                <Input placeholder="Link para resgatar (opcional)" value={offerUrl} onChange={(e) => setOfferUrl(e.target.value)} />
                <Input placeholder="Termos (opcional)" value={offerTerms} onChange={(e) => setOfferTerms(e.target.value)} />
              </div>
            )}

            <div className="rounded-lg border p-3">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <Input className="max-w-md" placeholder="O que você quer divulgar? (ex: promoção de terça)" value={brief} onChange={(e) => setBrief(e.target.value)} />
                <Button size="sm" variant="outline" disabled={aiText.running || brief.trim().length < 3}
                  onClick={() => { setText(''); aiText.start(activeId, 'post_text', { post_type: type, brief: brief.trim() }) }}>
                  <Sparkles className="size-3.5" aria-hidden /> {aiText.running ? 'Criando…' : 'Criar texto com IA'}
                </Button>
                <Button size="sm" variant="outline" disabled={aiText.running || text.trim().length < 10}
                  onClick={() => { const current = text; setText(''); aiText.start(activeId, 'post_improve', { text: current }) }}>
                  Melhorar texto
                </Button>
                <Input className="max-w-xs" placeholder="Foco das ideias (opcional)" value={ideaFocus} onChange={(e) => setIdeaFocus(e.target.value)} />
                <Button size="sm" variant="outline" disabled={aiIdeas.running}
                  onClick={() => { setIdeas([]); aiIdeas.start(activeId, 'post_ideas', { count: 5, focus: ideaFocus.trim() || undefined }) }}>
                  Mostrar ideias
                </Button>
              </div>
              {aiText.error && <p role="alert" className="text-xs text-red-600">{aiText.error}</p>}
              {aiIdeas.error && <p role="alert" className="text-xs text-red-600">{aiIdeas.error}</p>}
              {ideas.length > 0 && (
                <ul className="mt-2 space-y-2">
                  {ideas.map((idea, i) => (
                    <li key={i} className="flex items-start justify-between gap-2 rounded-md bg-muted/60 p-2 text-xs">
                      <div><strong>{idea.title}</strong><p className="text-muted-foreground">{idea.text}</p></div>
                      <Button size="sm" variant="ghost" onClick={() => { setText(idea.text.slice(0, LIMIT)); setType('novidade') }}>Usar ideia</Button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <textarea
                className="w-full rounded-md border bg-background p-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                rows={6}
                maxLength={LIMIT}
                placeholder="Texto da postagem"
                value={text}
                onChange={(e) => setText(e.target.value)}
                aria-describedby="post-counter"
              />
              <div id="post-counter" className={`mt-1 text-right text-[11px] ${text.length > LIMIT * 0.95 ? 'text-amber-600' : 'text-muted-foreground'}`}>{counter}</div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <div className="flex flex-wrap gap-2">
                  <Input placeholder="URL da imagem (opcional, https://…)" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} />
                  <label className={`inline-flex h-9 shrink-0 cursor-pointer items-center rounded-md border px-3 text-sm font-medium hover:bg-muted ${uploading ? 'pointer-events-none opacity-60' : ''}`}>
                    {uploading ? 'Enviando…' : 'Enviar imagem'}
                    <input type="file" accept={GBP_IMAGE_TYPES.join(',')} className="sr-only" disabled={uploading} onChange={handleImageFile} aria-label="Enviar imagem da postagem" />
                  </label>
                  <Button type="button" size="sm" variant="outline" className="h-9 shrink-0" onClick={() => setShowInstagramImport((v) => !v)}>
                    <Download className="size-3.5" aria-hidden /> Importar do Instagram
                  </Button>
                </div>
                {uploadError && <p role="alert" className="text-xs text-red-600">{uploadError}</p>}
                {aiCaptionSeo.running && <p className="text-xs text-muted-foreground">Otimizando a legenda para SEO…</p>}
                {aiCaptionSeo.error && <p role="alert" className="text-xs text-red-600">{aiCaptionSeo.error}</p>}
              </div>
              <div className="flex gap-2">
                <select className="h-9 rounded-md border bg-background px-2 text-sm" aria-label="Botão da postagem" value={ctaKey} onChange={(e) => setCtaKey(e.target.value as CtaKey)}>
                  {(Object.keys(CTA_LABEL) as CtaKey[]).map((k) => <option key={k} value={k}>{CTA_LABEL[k]}</option>)}
                </select>
                {ctaKey !== 'NONE' && ctaKey !== 'CALL' && (
                  <Input placeholder="Link do botão (https://…)" value={ctaUrl} onChange={(e) => setCtaUrl(e.target.value)} />
                )}
              </div>
            </div>

            {showInstagramImport && (
              <div className="rounded-lg border p-3">
                <div className="mb-2 flex items-center justify-between">
                  <div className="text-xs font-medium text-muted-foreground">
                    Posts recentes do Instagram do cliente — só fotos (o Google Meu Negócio não aceita vídeo em postagens)
                  </div>
                  <Button type="button" size="sm" variant="ghost" onClick={() => setShowInstagramImport(false)} aria-label="Fechar">
                    <X className="size-3.5" aria-hidden />
                  </Button>
                </div>
                {importError && <p role="alert" className="mb-2 text-xs text-red-600">{importError}</p>}
                {instagramCandidates.isLoading && <p className="text-xs text-muted-foreground">Carregando posts…</p>}
                {instagramCandidates.isError && <p className="text-xs text-red-600">Não foi possível carregar os posts do Instagram.</p>}
                {instagramCandidates.data && instagramCandidates.data.length === 0 && (
                  <p className="text-xs text-muted-foreground">Nenhuma foto encontrada nas contas de Instagram ligadas a este cliente.</p>
                )}
                {instagramCandidates.data && instagramCandidates.data.length > 0 && (
                  <div className="grid max-h-72 grid-cols-3 gap-2 overflow-y-auto sm:grid-cols-4">
                    {instagramCandidates.data.map((post) => (
                      <button
                        key={post.instagram_post_id}
                        type="button"
                        disabled={importingPostId !== null}
                        onClick={() => handleImportInstagramPost(post)}
                        className="group relative aspect-square overflow-hidden rounded-md border hover:ring-2 hover:ring-ring disabled:pointer-events-none disabled:opacity-60"
                        title={post.caption ?? ''}
                      >
                        {(post.thumbnail_url || post.media_url) && (
                          <img src={post.thumbnail_url || post.media_url || ''} alt="" className="h-full w-full object-cover" />
                        )}
                        <div className="absolute inset-0 flex items-center justify-center bg-black/0 opacity-0 transition-opacity group-hover:bg-black/40 group-hover:opacity-100">
                          <span className="text-[11px] font-medium text-white">{importingPostId === post.instagram_post_id ? 'Importando…' : 'Usar este post'}</span>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-end sm:justify-between">
              <label className="text-xs text-muted-foreground">
                <span className="flex items-center gap-1"><CalendarClock className="size-3.5" aria-hidden /> Data e hora</span>
                <Input type="datetime-local" value={schedule} onChange={(e) => setSchedule(e.target.value)} className="mt-1" />
                <span className="mt-0.5 block">Deixe em branco para publicar agora.</span>
              </label>
              <Button disabled={!canPublish || publish.isPending} onClick={() => {
                if (window.confirm(schedule ? 'Agendar esta postagem no perfil do Google?' : 'Publicar esta postagem no perfil do Google agora?')) publish.mutate()
              }}>
                <Send className="size-3.5" aria-hidden /> {schedule ? 'Agendar' : 'Publicar agora'}
              </Button>
            </div>
            {feedback && <p className="text-xs text-muted-foreground" aria-live="polite">{feedback}</p>}
          </section>

          <aside className="rounded-lg border bg-card p-4">
            <div className="mb-2 text-[11px] font-medium uppercase text-muted-foreground">Pré-visualização</div>
            {imageUrl && <img src={imageUrl} alt="" className="mb-2 h-36 w-full rounded-md object-cover" onError={(e) => (e.currentTarget.style.display = 'none')} />}
            <div className="mb-1 text-[11px] text-muted-foreground">{TYPE_LABEL[type]}{type === 'evento' && eventStart ? ` · ${new Date(eventStart).toLocaleString('pt-BR')}` : ''}</div>
            <p className="whitespace-pre-line text-sm">{text || 'Seu texto aparece aqui.'}</p>
            {ctaKey !== 'NONE' && <div className="mt-3 inline-flex rounded-md border px-3 py-1 text-xs font-medium">{previewCtaLabel}</div>}
          </aside>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export default function GbpPosts() {
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const locations = useQuery({ queryKey: ['gbp-check-locations'], queryFn: getGbpCheckLocations })
  const activeId = selectedId ?? locations.data?.[0]?.id ?? null

  const [view, setView] = useState<'calendar' | 'list'>('calendar')
  const [cursor, setCursor] = useState(() => startOfDay(new Date()))
  const [editorOpen, setEditorOpen] = useState(false)
  const [editorDate, setEditorDate] = useState<Date | null>(null)

  const published = useQuery({ queryKey: ['gbp-posts', activeId], queryFn: () => getGbpLocalPosts(activeId!), enabled: activeId !== null })
  const pending = useQuery({ queryKey: ['gbp-scheduled', activeId], queryFn: () => getGbpScheduledPosts(activeId!), enabled: activeId !== null, refetchInterval: 15_000 })

  const queryClient = useQueryClient()
  const remove = useMutation({
    mutationFn: (args: { locationId: number; postName: string }) => createGbpAction(args.locationId, 'local_post_delete', args.postName, {}),
    onSuccess: (_, args) => queryClient.invalidateQueries({ queryKey: ['gbp-actions', args.locationId] }),
  })

  const events: CalendarEvent[] = useMemo(() => {
    const pub: CalendarEvent[] = (published.data ?? [])
      .filter((p) => p.create_time)
      .map((p) => ({ key: `pub-${p.id}`, date: new Date(p.create_time!), status: 'published' as const, label: p.summary?.slice(0, 24) || TYPE_LABEL[(p.topic_type?.toLowerCase() as PostType) ?? 'novidade'] }))
    const pend: CalendarEvent[] = (pending.data ?? []).map((a) => {
      const payload = a.payload as { scheduled_at?: string; summary?: string }
      const date = payload.scheduled_at ? new Date(payload.scheduled_at) : new Date(a.created_at)
      return { key: `act-${a.id}`, date, status: (a.status === 'error' ? 'failed' : 'scheduled') as CalendarEvent['status'], label: payload.summary?.slice(0, 24) || 'Postagem' }
    })
    return [...pub, ...pend]
  }, [published.data, pending.data])

  const monthLabel = MONTH_FMT.format(cursor).replace(/^\w/, (c) => c.toUpperCase())
  const goToday = () => setCursor(startOfDay(new Date()))
  const goPrev = () => setCursor((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1))
  const goNext = () => setCursor((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1))

  const openNew = (date: Date | null) => {
    setEditorDate(date)
    setEditorOpen(true)
  }

  return (
    <AppShell title="Gerenciador de postagens" subtitle="Crie, agende e acompanhe as postagens do perfil">
      <Link to="/gbp" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Google Meu Negócio
      </Link>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <LocationPicker locations={locations.data ?? []} selectedId={activeId} onSelect={setSelectedId} />
        <Button onClick={() => openNew(null)}><Plus className="size-4" aria-hidden /> Nova atualização</Button>
      </div>

      {locations.isLoading && <Skeleton className="h-96 w-full rounded-lg" />}

      {activeId !== null && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Button size="sm" variant="outline" onClick={goPrev} aria-label="Mês anterior"><ChevronLeft className="size-4" aria-hidden /></Button>
              <span className="min-w-40 text-center text-sm font-semibold">{monthLabel}</span>
              <Button size="sm" variant="outline" onClick={goNext} aria-label="Próximo mês"><ChevronRight className="size-4" aria-hidden /></Button>
              <Button size="sm" variant="outline" onClick={goToday}>Hoje</Button>
            </div>
            <div className="inline-flex overflow-hidden rounded-md border">
              <button type="button" className={`flex items-center gap-1 px-3 py-1.5 text-xs font-medium ${view === 'calendar' ? 'bg-foreground text-background' : 'text-muted-foreground hover:bg-muted'}`} onClick={() => setView('calendar')}>
                <CalendarClock className="size-3.5" aria-hidden /> Calendário
              </button>
              <button type="button" className={`flex items-center gap-1 px-3 py-1.5 text-xs font-medium ${view === 'list' ? 'bg-foreground text-background' : 'text-muted-foreground hover:bg-muted'}`} onClick={() => setView('list')}>
                <List className="size-3.5" aria-hidden /> Lista
              </button>
            </div>
          </div>

          <CalendarLegend />

          {view === 'calendar' ? (
            (published.isLoading || pending.isLoading) ? <Skeleton className="h-96 w-full rounded-lg" /> : (
              <MonthCalendar month={cursor} events={events} onDayClick={openNew} />
            )
          ) : (
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="rounded-lg border bg-card p-4">
                <h3 className="mb-2 text-sm font-semibold">Agendadas e na fila</h3>
                {(pending.data ?? []).length === 0 && <p className="text-xs text-muted-foreground">Nada agendado.</p>}
                <ul className="space-y-2 text-xs">
                  {(pending.data ?? []).map((a) => (
                    <li key={a.id} className="rounded-md bg-muted/60 p-2">
                      <div className="flex justify-between gap-2">
                        <span className="font-medium">{(a.payload as { scheduled_at?: string }).scheduled_at ? new Date((a.payload as { scheduled_at: string }).scheduled_at).toLocaleString('pt-BR') : 'Imediata'}</span>
                        <span className={a.status === 'error' ? 'text-red-600' : 'text-muted-foreground'}>{a.status === 'error' ? 'Falhou' : 'Agendada'}</span>
                      </div>
                      <p className="line-clamp-2 text-muted-foreground">{(a.payload as { summary?: string }).summary}</p>
                      {a.error && <p className="text-red-600">{a.error}</p>}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-lg border bg-card p-4">
                <h3 className="mb-2 text-sm font-semibold">Publicadas</h3>
                {remove.variables?.locationId === activeId && remove.isSuccess && (
                  <p className="mb-2 text-xs text-emerald-700 dark:text-emerald-400" aria-live="polite">Exclusão enviada. A postagem sai do Google em alguns minutos e some desta lista na próxima sincronização.</p>
                )}
                {remove.variables?.locationId === activeId && remove.isError && (
                  <p role="alert" className="mb-2 text-xs text-red-600">Não foi possível enviar a exclusão. Tente novamente.</p>
                )}
                {published.isLoading && <Skeleton className="h-20 w-full" />}
                <ul className="max-h-96 space-y-2 overflow-auto text-xs">
                  {(published.data ?? []).map((p) => (
                    <li key={p.id} className="rounded-md border p-2">
                      <div className="mb-1 flex justify-between gap-2 text-muted-foreground">
                        <span>{p.create_time ? formatRelativeTime(p.create_time) : ''} · {p.topic_type ?? 'STANDARD'}</span>
                        <button type="button" aria-label="Excluir postagem" className="text-red-600 hover:underline" onClick={() => { if (window.confirm('Excluir esta postagem do Google?')) remove.mutate({ locationId: activeId, postName: p.google_post_name }) }} disabled={remove.isPending}>
                          <Trash2 className="size-3.5" aria-hidden />
                        </button>
                      </div>
                      <p className="line-clamp-3">{p.summary}</p>
                    </li>
                  ))}
                </ul>
                {(published.data ?? []).length === 0 && !published.isLoading && <p className="text-xs text-muted-foreground">Nenhuma postagem sincronizada.</p>}
              </div>
            </div>
          )}
        </div>
      )}

      {activeId !== null && <PostEditorModal key={activeId} open={editorOpen} onOpenChange={setEditorOpen} activeId={activeId} initialDate={editorDate} />}
    </AppShell>
  )
}
