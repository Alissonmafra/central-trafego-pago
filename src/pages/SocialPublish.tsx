import { useMemo, useState, type ChangeEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarClock, CalendarDays, CheckCircle2, Circle, Clock, Film, ImageIcon, Send, Trash2, XCircle } from 'lucide-react'
import { Link } from 'react-router-dom'
import { AppShell } from '@/components/layout/AppShell'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import PostPreview from '@/components/social/PostPreview'
import VideoCoverPicker from '@/components/social/VideoCoverPicker'
import { cancelSocialPostAction, createSocialPostActions, getReportClients, getSocialPostActions, requestDeleteSocialPost } from '@/lib/api'
import type { NewSocialPost } from '@/lib/api'
import { SOCIAL_MEDIA_TYPES, socialMediaMaxBytes, uploadSocialMedia, validateSocialMedia } from '@/lib/uploads'
import type { ReportClient, SocialContentType, SocialPostAction, SocialPostNetwork } from '@/types'

interface TargetOption {
  key: string
  reportClientId: number
  clientName: string
  facebookPageId: string
  facebookPageName: string | null
  instagramAccountId: number | null
  instagramUsername: string | null
}

function buildTargets(clients: ReportClient[]): TargetOption[] {
  const out: TargetOption[] = []
  for (const c of clients) {
    for (const link of c.report_client_instagram) {
      out.push({
        key: String(link.id),
        reportClientId: c.id,
        clientName: c.name,
        facebookPageId: link.facebook_page_id,
        facebookPageName: link.facebook_page_name,
        instagramAccountId: link.instagram_account_id,
        instagramUsername: link.instagram_accounts?.username ?? null,
      })
    }
  }
  return out.sort((a, b) => a.clientName.localeCompare(b.clientName, 'pt-BR'))
}

function accountLabel(t: TargetOption): string {
  const parts: string[] = []
  if (t.instagramUsername) parts.push(`@${t.instagramUsername}`)
  if (t.facebookPageName) parts.push(t.facebookPageName)
  return parts.length > 0 ? parts.join(' · ') : t.clientName
}

const CONTENT_TYPE_LABEL: Record<SocialContentType, string> = { feed: 'Feed', reels: 'Reels', stories: 'Stories' }
const CONTENT_TYPE_BUTTON_LABEL: Record<SocialContentType, string> = { feed: 'Criar post', reels: 'Criar reel', stories: 'Criar story' }
const CONTENT_TYPE_ICON: Record<SocialContentType, typeof Film> = { feed: ImageIcon, reels: Film, stories: Circle }
const STATUS_LABEL: Record<SocialPostAction['status'], string> = {
  pending: 'Na fila',
  running: 'Publicando…',
  done: 'Publicado',
  error: 'Falhou',
  delete_requested: 'Excluindo…',
  deleting: 'Excluindo…',
  deleted: 'Excluída',
}
const CAPTION_LIMIT = 2200

function minDateTimeLocal(): string {
  const d = new Date(Date.now() + 5 * 60_000)
  d.setSeconds(0, 0)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export default function SocialPublish() {
  const queryClient = useQueryClient()
  const clientsQuery = useQuery({ queryKey: ['report-clients-social'], queryFn: getReportClients })
  const queueQuery = useQuery({ queryKey: ['social-post-actions'], queryFn: () => getSocialPostActions(40), refetchInterval: 15_000 })

  const targets = useMemo(() => buildTargets(clientsQuery.data ?? []), [clientsQuery.data])
  const clientOptions = useMemo(() => {
    const seen = new Map<number, { clientId: number; clientName: string; accountCount: number }>()
    for (const t of targets) {
      const existing = seen.get(t.reportClientId)
      if (existing) existing.accountCount += 1
      else seen.set(t.reportClientId, { clientId: t.reportClientId, clientName: t.clientName, accountCount: 1 })
    }
    return Array.from(seen.values())
  }, [targets])

  const [selectedClientId, setSelectedClientId] = useState<number | null>(null)
  const [selectedTargetKeys, setSelectedTargetKeys] = useState<string[]>([])
  const [previewTargetKey, setPreviewTargetKey] = useState<string | null>(null)
  const clientAccounts = useMemo(() => targets.filter((t) => t.reportClientId === selectedClientId), [targets, selectedClientId])
  const selectedTargets = clientAccounts.filter((t) => selectedTargetKeys.includes(t.key))
  const previewTarget = selectedTargets.find((t) => t.key === previewTargetKey) ?? selectedTargets[0] ?? null

  const [networks, setNetworks] = useState<SocialPostNetwork[]>(['instagram'])
  const [previewNetwork, setPreviewNetwork] = useState<SocialPostNetwork>('instagram')
  const [contentType, setContentType] = useState<SocialContentType>('feed')
  const [caption, setCaption] = useState('')
  const [mediaUrl, setMediaUrl] = useState<string | null>(null)
  const [mediaType, setMediaType] = useState<'image' | 'video' | null>(null)
  // arquivo local — o tamanho é conferido de novo quando a rede/tipo muda, e o vídeo serve para
  // escolher o quadro da capa sem baixar de novo
  const [mediaFile, setMediaFile] = useState<File | null>(null)
  const videoFile = mediaType === 'video' ? mediaFile : null
  const [coverUrl, setCoverUrl] = useState<string | null>(null)
  const [coverBusy, setCoverBusy] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<string | null>(null)
  const [isScheduled, setIsScheduled] = useState(false)
  const [scheduledAt, setScheduledAt] = useState('')

  const canUseInstagram = selectedTargets.some((t) => t.instagramAccountId != null)
  const hasFacebook = networks.includes('facebook')
  const hasInstagram = networks.includes('instagram')
  // Os três tipos ficam sempre visíveis (feed/reels/story), em qualquer combinação de rede — a
  // validação de que reels precisa de vídeo, e de que o Facebook só aceita feed, acontece só na
  // hora de publicar (mensagens abaixo), não escondendo os botões.
  const availableContentTypes: SocialContentType[] = ['feed', 'reels', 'stories']
  const facebookOnlyIncompatible = hasFacebook && !hasInstagram && contentType !== 'feed'
  const facebookSkippedForType = hasFacebook && hasInstagram && contentType !== 'feed'
  const someAccountsLackInstagram = hasInstagram && selectedTargets.some((t) => t.instagramAccountId == null)
  // true se, depois de aplicar as regras de rede×conta, sobrar pelo menos uma publicação real a criar
  const anyPublishable = selectedTargets.some((t) =>
    networks.some((n) => !(n === 'instagram' && t.instagramAccountId == null) && !(n === 'facebook' && contentType !== 'feed')),
  )

  function selectClient(clientIdStr: string) {
    const clientId = Number(clientIdStr)
    setSelectedClientId(clientId)
    const accounts = targets.filter((t) => t.reportClientId === clientId)
    const first = accounts[0] ?? null
    setSelectedTargetKeys(first ? [first.key] : [])
    setPreviewTargetKey(first?.key ?? null)
    const defaultNetwork: SocialPostNetwork = first?.instagramAccountId != null ? 'instagram' : 'facebook'
    setNetworks([defaultNetwork])
    setPreviewNetwork(defaultNetwork)
    setContentType('feed')
    setCaption('')
    setUploadError(null)
    clearMedia()
  }

  function clearMedia() {
    setMediaUrl(null)
    setMediaType(null)
    setMediaFile(null)
    setCoverUrl(null)
    setCoverBusy(false)
  }

  function toggleAccount(key: string) {
    setSelectedTargetKeys((prev) => {
      const next = prev.includes(key) ? prev.filter((x) => x !== key) : [...prev, key]
      if (next.length === 0) return prev // sempre precisa de pelo menos uma conta selecionada
      if (!next.includes(previewTargetKey ?? '')) setPreviewTargetKey(next[0]!)
      return next
    })
  }

  function toggleNetwork(n: SocialPostNetwork) {
    setNetworks((prev) => {
      const next = prev.includes(n) ? prev.filter((x) => x !== n) : [...prev, n]
      if (next.length === 0) return prev // sempre precisa de pelo menos uma rede selecionada
      if (!next.includes(previewNetwork)) setPreviewNetwork(next[0]!)
      return next
    })
  }

  async function handleFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setUploadError(null)
    const mediaContext = { networks, contentType }
    const problem = validateSocialMedia(file, mediaContext)
    if (problem) {
      setUploadError(problem)
      return
    }
    setUploading(true)
    try {
      const { url, mediaType: mt } = await uploadSocialMedia(file, mediaContext)
      setMediaUrl(url)
      setMediaType(mt)
      setMediaFile(file)
      setCoverUrl(null)
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Falha no envio do arquivo.')
    } finally {
      setUploading(false)
    }
  }

  const scheduledDate = isScheduled && scheduledAt ? new Date(scheduledAt) : null
  const scheduleIsValid = !isScheduled || (scheduledDate !== null && scheduledDate.getTime() > Date.now())
  const reelsNeedsVideo = contentType === 'reels' && mediaType !== null && mediaType !== 'video'

  const mediaProblem = mediaFile ? validateSocialMedia(mediaFile, { networks, contentType }) : null

  // Stories não têm capa; imagem também não.
  const coverAllowed = mediaType === 'video' && contentType !== 'stories'
  const activeCoverUrl = coverAllowed ? coverUrl : null

  const publish = useMutation({
    mutationFn: async () => {
      if (selectedTargets.length === 0 || !mediaUrl || !mediaType) throw new Error('faltam dados')
      const list: NewSocialPost[] = []
      for (const t of selectedTargets) {
        for (const n of networks) {
          if (n === 'instagram' && t.instagramAccountId == null) continue // essa conta não tem Instagram vinculado
          if (n === 'facebook' && contentType !== 'feed') continue // Facebook não publica reels/stories — a rede é só pulada para esse tipo
          list.push({
            reportClientId: t.reportClientId,
            instagramAccountId: n === 'instagram' ? t.instagramAccountId : null,
            facebookPageId: n === 'facebook' ? t.facebookPageId : null,
            network: n,
            contentType,
            caption,
            mediaUrl,
            mediaType,
            coverUrl: activeCoverUrl,
            scheduledAt: scheduledDate ? scheduledDate.toISOString() : null,
          })
        }
      }
      await createSocialPostActions(list)
    },
    onSuccess: () => {
      setFeedback(
        scheduledDate
          ? `Agendado para ${scheduledDate.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}.`
          : 'Enviado! A publicação deve ir ao ar em 1 a 2 minutos.',
      )
      setCaption('')
      clearMedia()
      setIsScheduled(false)
      setScheduledAt('')
      queryClient.invalidateQueries({ queryKey: ['social-post-actions'] })
      window.setTimeout(() => setFeedback(null), 5000)
    },
    onError: () => setFeedback('Não foi possível enviar. Nada entrou na fila, pode tentar de novo.'),
  })

  const canPublish =
    selectedTargets.length > 0 &&
    mediaUrl !== null &&
    mediaType !== null &&
    networks.length > 0 &&
    anyPublishable &&
    !reelsNeedsVideo &&
    !mediaProblem &&
    !facebookOnlyIncompatible &&
    !uploading &&
    !coverBusy &&
    scheduleIsValid

  return (
    <AppShell
      title="Nova postagem"
      subtitle="Publique feed, reels ou stories no Instagram e Facebook dos clientes direto do sistema"
      actions={
        <Button variant="outline" render={<Link to="/social/planner" />}>
          <CalendarDays className="size-3.5" aria-hidden /> Ver planner
        </Button>
      }
    >
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <section className="space-y-4 rounded-lg border bg-card p-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">Cliente</label>
            {clientsQuery.isLoading ? (
              <Skeleton className="h-9 w-full" />
            ) : (
              <Select disabled={uploading || coverBusy || publish.isPending} value={selectedClientId !== null ? String(selectedClientId) : undefined} onValueChange={(v) => v && selectClient(v)}>
                <SelectTrigger className="w-full">
                  <SelectValue>
                    {(v: string) => {
                      const c = clientOptions.find((x) => String(x.clientId) === v)
                      return c ? `${c.clientName}${c.accountCount > 1 ? ` (${c.accountCount} contas)` : ''}` : 'Selecione o cliente'
                    }}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {clientOptions.length === 0 && (
                    <div className="px-3 py-2 text-xs text-muted-foreground">Nenhum cliente com Facebook/Instagram vinculado ainda.</div>
                  )}
                  {clientOptions.map((c) => (
                    <SelectItem key={c.clientId} value={String(c.clientId)}>
                      {c.clientName}
                      {c.accountCount > 1 ? ` (${c.accountCount} contas)` : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>

          {clientAccounts.length > 1 && (
            <div className="space-y-1">
              <label className="block text-xs font-medium text-muted-foreground">Contas (pode marcar mais de uma)</label>
              <div className="flex flex-wrap gap-2">
                {clientAccounts.map((t) => {
                  const active = selectedTargetKeys.includes(t.key)
                  return (
                    <button
                      key={t.key}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleAccount(t.key)}
                      className={`rounded-md border px-3 py-1.5 text-xs font-medium ${active ? 'border-primary bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted'}`}
                    >
                      {accountLabel(t)}
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {selectedTargets.length > 0 && (
            <>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-muted-foreground">Postar em (pode marcar os dois)</label>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    aria-pressed={hasInstagram}
                    disabled={!canUseInstagram}
                    onClick={() => toggleNetwork('instagram')}
                    className={`rounded-md border px-3 py-1.5 text-xs font-medium disabled:opacity-40 ${hasInstagram ? 'border-primary bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted'}`}
                  >
                    Instagram
                  </button>
                  <button
                    type="button"
                    aria-pressed={hasFacebook}
                    onClick={() => toggleNetwork('facebook')}
                    className={`rounded-md border px-3 py-1.5 text-xs font-medium ${hasFacebook ? 'border-primary bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted'}`}
                  >
                    Facebook
                  </button>
                </div>
                {facebookOnlyIncompatible && (
                  <p className="text-xs text-red-600">O Facebook só publica Feed. Marque o Instagram também ou escolha Feed.</p>
                )}
                {facebookSkippedForType && !facebookOnlyIncompatible && (
                  <p className="text-[11px] text-muted-foreground">Esse formato só vai para o Instagram — o Facebook não publica Reels/Stories.</p>
                )}
                {someAccountsLackInstagram && (
                  <p className="text-[11px] text-muted-foreground">No Instagram, só vai para as contas selecionadas que têm Instagram vinculado.</p>
                )}
              </div>

              <div role="radiogroup" aria-label="Tipo de publicação" className="flex flex-wrap gap-2">
                {availableContentTypes.map((ct) => {
                  const Icon = CONTENT_TYPE_ICON[ct]
                  const active = contentType === ct
                  return (
                    <button
                      key={ct}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setContentType(ct)}
                      className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-colors ${
                        active ? 'border-primary bg-primary text-primary-foreground' : 'border-input bg-background text-foreground hover:bg-muted'
                      }`}
                    >
                      <Icon className="size-4" aria-hidden />
                      {CONTENT_TYPE_BUTTON_LABEL[ct]}
                    </button>
                  )
                })}
              </div>

              <div>
                <textarea
                  className="w-full rounded-md border bg-background p-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  rows={5}
                  maxLength={CAPTION_LIMIT}
                  placeholder="Legenda (opcional em stories)"
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                />
                <div className="mt-1 text-right text-[11px] text-muted-foreground">{caption.length}/{CAPTION_LIMIT}</div>
              </div>

              <div className="space-y-1">
                <label className={`inline-flex h-9 cursor-pointer items-center gap-2 rounded-md border px-3 text-sm font-medium hover:bg-muted ${uploading || coverBusy ? 'pointer-events-none opacity-60' : ''}`}>
                  <ImageIcon className="size-4" aria-hidden />
                  {uploading ? 'Enviando…' : mediaUrl ? 'Trocar imagem/vídeo' : 'Enviar imagem ou vídeo'}
                  <input type="file" accept={SOCIAL_MEDIA_TYPES.join(',')} className="sr-only" disabled={uploading || coverBusy} onChange={handleFile} aria-label="Enviar mídia da postagem" />
                </label>
                {uploadError && <p role="alert" className="text-xs text-red-600">{uploadError}</p>}
                {mediaProblem && (
                  <p role="alert" className="text-xs text-red-600">{mediaProblem} Envie um arquivo menor ou mude a rede/o tipo para poder publicar.</p>
                )}
                <p className="text-[11px] text-muted-foreground">
                  Imagem até {Math.round(socialMediaMaxBytes(false, { networks, contentType }) / (1024 * 1024))} MB (JPEG/PNG) ou vídeo até{' '}
                  {Math.round(socialMediaMaxBytes(true, { networks, contentType }) / (1024 * 1024))} MB (MP4) para essa combinação de rede/tipo.
                </p>
                {reelsNeedsVideo && <p className="text-xs text-red-600">Reels precisa de um vídeo — envie um vídeo ou escolha Feed/Story.</p>}
              </div>

              {mediaUrl && (
                <div className="overflow-hidden rounded-lg border bg-muted/40">
                  {mediaType === 'video' ? (
                    <video src={mediaUrl} className="max-h-72 w-full" controls />
                  ) : (
                    <img src={mediaUrl} alt="" className="max-h-72 w-full object-contain" />
                  )}
                </div>
              )}

              {coverAllowed && videoFile && (
                <VideoCoverPicker
                  videoFile={videoFile}
                  coverUrl={coverUrl}
                  vertical={contentType === 'reels'}
                  onChange={setCoverUrl}
                  onBusyChange={setCoverBusy}
                />
              )}

              <div className="space-y-2 border-t pt-4">
                <label className="flex items-center gap-2 text-sm font-medium">
                  <input
                    type="checkbox"
                    className="size-4 rounded border-input"
                    checked={isScheduled}
                    onChange={(e) => {
                      setIsScheduled(e.target.checked)
                      if (e.target.checked && !scheduledAt) setScheduledAt(minDateTimeLocal())
                    }}
                  />
                  <CalendarClock className="size-4" aria-hidden /> Programar para mais tarde
                </label>
                {isScheduled && (
                  <input
                    type="datetime-local"
                    className="w-full rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                    min={minDateTimeLocal()}
                    value={scheduledAt}
                    onChange={(e) => setScheduledAt(e.target.value)}
                    aria-label="Data e hora da publicação"
                  />
                )}
                {isScheduled && !scheduleIsValid && (
                  <p className="text-xs text-red-600">Escolha uma data e hora no futuro.</p>
                )}
              </div>

              <div className="flex items-center justify-between border-t pt-4">
                <p className="text-xs text-muted-foreground" aria-live="polite">{feedback}</p>
                <Button disabled={!canPublish || publish.isPending} onClick={() => publish.mutate()}>
                  {isScheduled ? <CalendarClock className="size-3.5" aria-hidden /> : <Send className="size-3.5" aria-hidden />}
                  {publish.isPending ? (isScheduled ? 'Agendando…' : 'Enviando…') : isScheduled ? 'Agendar' : 'Publicar'}
                </Button>
              </div>
            </>
          )}
        </section>

        <aside className="space-y-4">
          {previewTarget && (
            <div className="rounded-lg border bg-card p-4">
              {selectedTargets.length > 1 && (
                <div className="mb-2 flex flex-wrap gap-1">
                  {selectedTargets.map((t) => (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => setPreviewTargetKey(t.key)}
                      className={`rounded px-2 py-0.5 text-[11px] font-medium ${previewTarget.key === t.key ? 'bg-foreground text-background' : 'text-muted-foreground hover:bg-muted'}`}
                    >
                      {accountLabel(t)}
                    </button>
                  ))}
                </div>
              )}
              {networks.length > 1 && (
                <div className="mb-3 inline-flex overflow-hidden rounded-md border text-xs">
                  {networks.map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setPreviewNetwork(n)}
                      className={`px-2.5 py-1 font-medium ${previewNetwork === n ? 'bg-foreground text-background' : 'text-muted-foreground hover:bg-muted'}`}
                    >
                      {n === 'instagram' ? 'Instagram' : 'Facebook'}
                    </button>
                  ))}
                </div>
              )}
              <PostPreview
                network={previewNetwork}
                contentType={previewNetwork === 'facebook' ? 'feed' : contentType}
                name={
                  previewNetwork === 'instagram'
                    ? (previewTarget.instagramUsername ?? previewTarget.clientName)
                    : (previewTarget.facebookPageName ?? previewTarget.clientName)
                }
                caption={caption}
                mediaUrl={mediaUrl}
                mediaType={mediaType}
                coverUrl={activeCoverUrl}
              />
            </div>
          )}

          <div className="rounded-lg border bg-card p-4">
            <h3 className="mb-3 text-sm font-semibold">Publicações recentes</h3>
            <div className="max-h-[50vh] space-y-2 overflow-auto">
              {queueQuery.isLoading && Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-16 w-full" />)}
              {!queueQuery.isLoading && (queueQuery.data ?? []).length === 0 && (
                <p className="py-8 text-center text-xs text-muted-foreground">Nenhuma publicação ainda.</p>
              )}
              {(queueQuery.data ?? []).map((p) => <QueueRow key={p.id} row={p} />)}
            </div>
          </div>
        </aside>
      </div>
    </AppShell>
  )
}

function QueueRow({ row }: { row: SocialPostAction }) {
  const queryClient = useQueryClient()
  const cancel = useMutation({
    mutationFn: () => cancelSocialPostAction(row.id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['social-post-actions'] }),
  })
  const requestDelete = useMutation({
    mutationFn: () => requestDeleteSocialPost(row.id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['social-post-actions'] }),
  })

  const isFutureSchedule = row.status === 'pending' && row.scheduled_at !== null && new Date(row.scheduled_at).getTime() > Date.now()
  const isBusyDeleting = row.status === 'delete_requested' || row.status === 'deleting'
  const icon = isFutureSchedule ? (
    <CalendarClock className="size-3.5 text-sky-600" aria-hidden />
  ) : row.status === 'done' ? (
    <CheckCircle2 className="size-3.5 text-emerald-600" aria-hidden />
  ) : row.status === 'deleted' ? (
    <Trash2 className="size-3.5 text-muted-foreground" aria-hidden />
  ) : row.status === 'error' ? (
    <XCircle className="size-3.5 text-red-600" aria-hidden />
  ) : (
    <Clock className="size-3.5 text-amber-600" aria-hidden />
  )
  return (
    <div className="rounded-md border p-2 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="font-medium">{row.client_name}</span>
        <span className="inline-flex items-center gap-1 text-muted-foreground">
          {icon}
          {isFutureSchedule
            ? new Date(row.scheduled_at!).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
            : STATUS_LABEL[row.status]}
        </span>
      </div>
      <div className="mt-0.5 text-muted-foreground">
        {row.network === 'instagram' ? 'Instagram' : 'Facebook'} · {CONTENT_TYPE_LABEL[row.content_type]} · {row.employee_name ?? '—'}
      </div>
      {row.caption && <p className="mt-1 line-clamp-2 text-muted-foreground">{row.caption}</p>}
      {row.permalink && row.status !== 'deleted' && (
        <a href={row.permalink} target="_blank" rel="noreferrer" className="mt-1 inline-block text-sky-600 hover:underline">
          Ver publicação
        </a>
      )}
      {row.error && <p className="mt-1 text-red-600">{row.error}</p>}
      {row.cover_error && <p className="mt-1 text-amber-700">Publicado, mas a capa não foi aceita: {row.cover_error}</p>}
      {row.delete_error && <p className="mt-1 text-red-600">Não deu pra excluir: {row.delete_error}</p>}

      {row.status === 'pending' && (
        <button
          type="button"
          disabled={cancel.isPending}
          onClick={() => {
            if (window.confirm('Cancelar esta publicação? Ela não vai ao ar.')) cancel.mutate()
          }}
          className="mt-1.5 inline-flex items-center gap-1 text-red-600 hover:underline disabled:opacity-50"
        >
          <Trash2 className="size-3" aria-hidden /> {cancel.isPending ? 'Cancelando…' : 'Cancelar'}
        </button>
      )}
      {row.status === 'done' && (
        <button
          type="button"
          disabled={requestDelete.isPending}
          onClick={() => {
            if (window.confirm('Excluir esta publicação de verdade (remover do Instagram/Facebook)? Essa ação não tem volta.')) requestDelete.mutate()
          }}
          className="mt-1.5 inline-flex items-center gap-1 text-red-600 hover:underline disabled:opacity-50"
        >
          <Trash2 className="size-3" aria-hidden /> {requestDelete.isPending ? 'Enviando…' : 'Excluir publicação'}
        </button>
      )}
      {isBusyDeleting && <p className="mt-1.5 text-muted-foreground">Excluindo da rede social…</p>}
    </div>
  )
}
