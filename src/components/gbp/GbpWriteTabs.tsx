import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Star, Trash2, Pencil, Send, Sparkles, Upload } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { createGbpAction, createGbpImageJob, getGbpActions, getGbpImageJobs, getGbpLocalPosts } from '@/lib/api'
import { formatRelativeTime } from '@/lib/period'
import { useAiJob } from '@/hooks/useAiJob'
import { GBP_IMAGE_TYPES, uploadGbpImage } from '@/lib/uploads'
import type { GbpAction, GbpActionType, GbpLocalPost, GbpLocation, GbpReviewRow } from '@/types'

const ACTION_LABEL: Record<GbpActionType, string> = {
  review_reply: 'Resposta à avaliação',
  review_reply_delete: 'Remoção de resposta',
  local_post_create: 'Nova postagem',
  local_post_delete: 'Exclusão de postagem',
  profile_update: 'Atualização do perfil',
}

const STATUS_LABEL: Record<GbpAction['status'], string> = {
  pending: 'Na fila',
  running: 'Enviando…',
  done: 'Publicado',
  error: 'Erro',
  review: 'Aguardando aprovação',
  rejected: 'Rejeitada',
}

const STATUS_TONE: Record<GbpAction['status'], string> = {
  pending: 'border-amber-200 bg-amber-50 text-amber-700',
  running: 'border-indigo-200 bg-indigo-50 text-indigo-700',
  done: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  error: 'border-red-200 bg-red-50 text-red-700',
  review: 'border-amber-200 bg-amber-50 text-amber-700',
  rejected: 'border-gray-200 bg-gray-50 text-gray-600',
}

function StatusPill({ status }: { status: GbpAction['status'] }) {
  return <span className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-medium ${STATUS_TONE[status]}`}>{STATUS_LABEL[status]}</span>
}

export function useGbpActions(locationId: number) {
  return useQuery({
    queryKey: ['gbp-actions', locationId],
    queryFn: () => getGbpActions(locationId),
    enabled: Number.isFinite(locationId),
    refetchInterval: (q) => (q.state.data?.some((a) => a.status === 'pending' || a.status === 'running') ? 10_000 : false),
  })
}

export function useSendAction(locationId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (args: { type: GbpActionType; target: string | null; payload: Record<string, unknown> }) =>
      createGbpAction(locationId, args.type, args.target, args.payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['gbp-actions', locationId] }),
  })
}

export function ReviewReplyBox({
  review,
  pendingAction,
  onSend,
  sending,
}: {
  review: GbpReviewRow
  pendingAction: GbpAction | undefined
  onSend: (type: GbpActionType, target: string, payload: Record<string, unknown>) => void
  sending: boolean
}) {
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState(review.reply_comment ?? '')
  const busy = !!pendingAction && (pendingAction.status === 'pending' || pendingAction.status === 'running')
  const hasReply = !!review.reply_comment

  if (busy) {
    return (
      <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
        <StatusPill status={pendingAction!.status} /> {ACTION_LABEL[pendingAction!.action_type]} enviada
      </div>
    )
  }

  if (!hasReply || editing) {
    return (
      <div className="mt-2 space-y-2">
        <textarea
          className="w-full rounded-md border bg-background p-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          rows={3}
          maxLength={4096}
          placeholder="Escreva sua resposta pública para essa avaliação…"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            disabled={sending || text.trim().length === 0}
            onClick={() => {
              if (!window.confirm('Publicar essa resposta no perfil do Google? Ela ficará visível para todos.')) return
              onSend('review_reply', review.google_review_id, { comment: text.trim() })
              setEditing(false)
            }}
          >
            <Send className="size-3.5" /> {hasReply ? 'Salvar resposta' : 'Publicar resposta'}
          </Button>
          {editing && (
            <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>
              Cancelar
            </Button>
          )}
        </div>
        {pendingAction?.status === 'error' && <p className="text-xs text-red-600">Último envio falhou: {pendingAction.error}</p>}
      </div>
    )
  }

  return (
    <div className="mt-2 space-y-2">
      {pendingAction?.status === 'error' && <p className="text-xs text-red-600">Último envio falhou: {pendingAction.error}</p>}
      <div className="flex items-center gap-2">
        <Button size="sm" variant="outline" onClick={() => setEditing(true)}>
          <Pencil className="size-3.5" /> Editar resposta
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            if (!window.confirm('Remover sua resposta pública dessa avaliação?')) return
            onSend('review_reply_delete', review.google_review_id, {})
          }}
        >
          <Trash2 className="size-3.5" /> Remover resposta
        </Button>
      </div>
    </div>
  )
}

export function PostsTab({ locationId }: { locationId: number }) {
  const queryClient = useQueryClient()
  const [summary, setSummary] = useState('')
  const [imageUrl, setImageUrl] = useState('')
  const [ctaType, setCtaType] = useState('')
  const [ctaUrl, setCtaUrl] = useState('')
  const [brief, setBrief] = useState('')
  const [artPrompt, setArtPrompt] = useState('')
  const imageJobs = useQuery({ queryKey: ['gbp-image-jobs', locationId], queryFn: () => getGbpImageJobs(locationId), enabled: Number.isFinite(locationId), refetchInterval: 15_000 })
  const artRequest = useMutation({
    mutationFn: () => createGbpImageJob(locationId, artPrompt.trim()),
    onSuccess: () => {
      setArtPrompt('')
      queryClient.invalidateQueries({ queryKey: ['gbp-image-jobs', locationId] })
    },
  })
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const ai = useAiJob()
  const postsQuery = useQuery({ queryKey: ['gbp-posts', locationId], queryFn: () => getGbpLocalPosts(locationId), enabled: Number.isFinite(locationId) })
  const actions = useGbpActions(locationId)
  const send = useSendAction(locationId)

  const canPublish = summary.trim().length > 0 && summary.length <= 1500 && (!ctaType || ctaUrl.startsWith('http'))

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="rounded-lg border bg-card p-4">
        <h3 className="mb-3 text-sm font-semibold">Nova postagem</h3>
        <div className="mb-3 space-y-2 rounded-md border border-dashed p-3">
          <div className="text-xs font-semibold text-muted-foreground">Arte com IA</div>
          <div className="flex gap-2">
            <Input placeholder="Descreva a arte (ex.: carro amarelo em frente a um prédio, sem texto)" value={artPrompt} onChange={(e) => setArtPrompt(e.target.value)} aria-label="Descrição da arte" />
            <Button size="sm" variant="outline" disabled={artRequest.isPending || artPrompt.trim().length < 5} onClick={() => artRequest.mutate()}>
              <Sparkles className="size-3.5" /> Gerar arte
            </Button>
          </div>
          {artRequest.isError && <p role="alert" className="text-xs text-red-600">Não foi possível pedir a arte.</p>}
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {(imageJobs.data ?? []).filter((j) => j.status !== 'error').map((j) => (
              <li key={j.id} className="space-y-1 text-xs">
                {j.status === 'done' && j.result_url ? (
                  <>
                    <img src={j.result_url} alt={j.prompt} className="h-24 w-full rounded-md object-cover" />
                    <Button size="sm" variant="ghost" className="w-full" onClick={() => setImageUrl(j.result_url!)}>Usar esta arte</Button>
                  </>
                ) : (
                  <div className="flex h-24 items-center justify-center rounded-md bg-muted text-muted-foreground">Gerando…</div>
                )}
              </li>
            ))}
          </ul>
        </div>
        <div className="mb-3 space-y-2 rounded-md border border-dashed p-3">
          <div className="text-xs font-semibold text-muted-foreground">Ajuda da IA</div>
          <Input placeholder="O que você quer divulgar? (ex.: promoção de terça)" value={brief} onChange={(e) => setBrief(e.target.value)} aria-label="O que divulgar" />
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" disabled={ai.running || !brief.trim()} onClick={() => ai.start(locationId, 'post_text', { post_type: 'novidade', brief: brief.trim() })}>
              <Sparkles className="size-3.5" /> Criar texto com IA
            </Button>
            <Button size="sm" variant="outline" disabled={ai.running} onClick={() => ai.start(locationId, 'post_ideas', { count: 5, focus: brief.trim() || undefined })}>
              <Sparkles className="size-3.5" /> Gerar ideias
            </Button>
          </div>
          {ai.running && <p className="text-xs text-muted-foreground">A IA está escrevendo…</p>}
          {ai.error && <p role="alert" className="text-xs text-red-600">{ai.error}</p>}
          {ai.job?.status === 'done' && ai.job.result && 'text' in ai.job.result && (
            <Button size="sm" variant="ghost" onClick={() => setSummary(String((ai.job!.result as { text: string }).text))}>Usar este texto</Button>
          )}
          {ai.job?.status === 'done' && ai.job.result && 'ideas' in ai.job.result && (
            <ul className="space-y-2 text-xs">
              {((ai.job.result as { ideas: { title: string; text: string }[] }).ideas ?? []).map((idea) => (
                <li key={idea.title} className="flex items-start justify-between gap-2 rounded-md bg-muted/50 p-2">
                  <span><strong>{idea.title}</strong><br />{idea.text}</span>
                  <Button size="sm" variant="ghost" onClick={() => setSummary(idea.text)}>Usar</Button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <textarea
          className="w-full rounded-md border bg-background p-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          rows={5}
          maxLength={1500}
          placeholder="Texto da postagem (até 1.500 caracteres)"
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
        />
        <div className="mt-1 text-right text-[11px] text-muted-foreground">{summary.length}/1500</div>
        <div className="mt-2 flex gap-2">
          <Input placeholder="URL da imagem (opcional, https://…)" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} />
          <label className={`inline-flex h-9 shrink-0 cursor-pointer items-center gap-1 rounded-md border px-3 text-sm font-medium hover:bg-muted ${uploading ? 'pointer-events-none opacity-60' : ''}`}>
            <Upload className="size-3.5" /> {uploading ? 'Enviando…' : 'Enviar imagem'}
            <input
              type="file"
              accept={GBP_IMAGE_TYPES.join(',')}
              className="sr-only"
              disabled={uploading}
              aria-label="Enviar imagem da postagem"
              onChange={async (e) => {
                const file = e.target.files?.[0]
                e.target.value = ''
                if (!file) return
                setUploadError(null)
                setUploading(true)
                try {
                  setImageUrl(await uploadGbpImage(file, locationId))
                } catch (err) {
                  setUploadError(err instanceof Error ? err.message : 'Falha no envio da imagem.')
                } finally {
                  setUploading(false)
                }
              }}
            />
          </label>
        </div>
        {uploadError && <p role="alert" className="mt-1 text-xs text-red-600">{uploadError}</p>}
        <div className="mt-2 grid grid-cols-2 gap-2">
          <Input placeholder="Botão (ex: LEARN_MORE, CALL, ORDER)" value={ctaType} onChange={(e) => setCtaType(e.target.value.toUpperCase())} />
          <Input placeholder="Link do botão" value={ctaUrl} onChange={(e) => setCtaUrl(e.target.value)} />
        </div>
        <Button
          className="mt-3"
          disabled={!canPublish || send.isPending}
          onClick={() => {
            if (!window.confirm('Publicar essa postagem no perfil do Google agora?')) return
            send.mutate({
              type: 'local_post_create',
              target: null,
              payload: {
                summary: summary.trim(),
                image_url: imageUrl.trim() || undefined,
                cta_type: ctaType.trim() || undefined,
                cta_url: ctaUrl.trim() || undefined,
              },
            })
            setSummary('')
            setImageUrl('')
            setCtaType('')
            setCtaUrl('')
          }}
        >
          <Send className="size-3.5" /> Publicar no Google
        </Button>
        <p className="mt-2 text-[11px] text-muted-foreground">A postagem entra na fila e é enviada em até 1 minuto.</p>
      </div>

      <div className="space-y-2">
        <PostsSummary posts={postsQuery.data ?? []} />
        <h3 className="text-sm font-semibold">Postagens publicadas</h3>
        {postsQuery.isLoading && <Skeleton className="h-16 w-full" />}
        {(postsQuery.data ?? []).map((p) => (
          <div key={p.id} className="rounded-lg border bg-card p-3">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>{p.create_time ? formatRelativeTime(p.create_time) : ''}</span>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  if (!window.confirm('Excluir essa postagem do perfil do Google?')) return
                  send.mutate({ type: 'local_post_delete', target: p.google_post_name, payload: {} })
                }}
              >
                <Trash2 className="size-3.5 text-red-500" /> Excluir
              </Button>
            </div>
            {p.media_url && <img src={p.media_url} alt="" className="mt-2 h-24 w-full rounded-md object-cover" loading="lazy" />}
            <p className="mt-2 whitespace-pre-line text-sm">{p.summary}</p>
            {p.cta_type && (
              <a href={p.cta_url ?? undefined} target="_blank" rel="noreferrer" className="mt-2 inline-block text-xs text-primary hover:underline">
                {p.cta_type}
              </a>
            )}
          </div>
        ))}
        {!postsQuery.isLoading && (postsQuery.data ?? []).length === 0 && (
          <p className="py-6 text-center text-sm text-muted-foreground">Nenhuma postagem sincronizada ainda.</p>
        )}
      </div>

      <div className="lg:col-span-2">
        <ActionsHistory actions={actions.data ?? []} />
      </div>
    </div>
  )
}

export function ProfileTab({ location, locationId }: { location: GbpLocation; locationId: number }) {
  const [description, setDescription] = useState(location.description ?? '')
  const [website, setWebsite] = useState(location.website_uri ?? '')
  const [phone, setPhone] = useState(location.primary_phone ?? '')
  const send = useSendAction(locationId)
  const actions = useGbpActions(locationId)

  const payload: Record<string, unknown> = {}
  if (description !== (location.description ?? '')) payload.description = description
  if (website !== (location.website_uri ?? '')) payload.website_uri = website
  if (phone !== (location.primary_phone ?? '')) payload.primary_phone = phone
  const changed = Object.keys(payload).length > 0
  const valid = description.length <= 750 && (website === '' || website.startsWith('http'))

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="rounded-lg border bg-card p-4">
        <h3 className="mb-3 text-sm font-semibold">Informações do perfil</h3>
        <label className="mb-1 block text-xs text-muted-foreground">Descrição ({description.length}/750)</label>
        <textarea
          className="w-full rounded-md border bg-background p-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          rows={7}
          maxLength={750}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
        <label className="mb-1 mt-3 block text-xs text-muted-foreground">Site</label>
        <Input value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="https://" />
        <label className="mb-1 mt-3 block text-xs text-muted-foreground">Telefone principal</label>
        <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
        <Button
          className="mt-4"
          disabled={!changed || !valid || send.isPending}
          onClick={() => {
            if (!window.confirm('Atualizar essas informações no perfil do Google agora?')) return
            send.mutate({ type: 'profile_update', target: null, payload })
          }}
        >
          <Send className="size-3.5" /> Atualizar no Google
        </Button>
        <p className="mt-2 text-[11px] text-muted-foreground">Só os campos alterados são enviados. Pode levar algumas horas para aparecer no Maps.</p>
      </div>
      <ActionsHistory actions={(actions.data ?? []).filter((a) => a.action_type === 'profile_update')} title="Atualizações anteriores" />
    </div>
  )
}

export function ActionsHistory({ actions, title = 'Histórico de ações' }: { actions: GbpAction[]; title?: string }) {
  return (
    <div className="rounded-lg border bg-card p-4">
      <h3 className="mb-3 text-sm font-semibold">{title}</h3>
      {actions.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma ação registrada.</p>}
      <div className="divide-y">
        {actions.map((a) => (
          <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
            <div className="flex items-center gap-2">
              <StatusPill status={a.status} />
              <span className="font-medium">{ACTION_LABEL[a.action_type]}</span>
              {a.action_type === 'profile_update' && (
                <span className="text-xs text-muted-foreground">({Object.keys(a.payload ?? {}).join(', ')})</span>
              )}
            </div>
            <div className="text-xs text-muted-foreground">
              {formatRelativeTime(a.created_at)}
              {a.status === 'error' && a.error && <div className="max-w-md truncate text-red-600">{a.error}</div>}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export function StarRow({ n }: { n: number | null }) {
  return (
    <div className="flex items-center gap-0.5">
      {Array.from({ length: 5 }).map((_, i) => (
        <Star key={i} className={`size-3.5 ${i < (n ?? 0) ? 'fill-amber-400 text-amber-400' : 'text-gray-300'}`} />
      ))}
    </div>
  )
}

function PostsSummary({ posts }: { posts: GbpLocalPost[] }) {
  const now = Date.now()
  const dated = posts.filter((p) => p.create_time).map((p) => new Date(p.create_time!).getTime())
  const last30 = dated.filter((t) => now - t <= 30 * 86_400_000).length
  const lastTs = dated.length ? Math.max(...dated) : null
  const daysSince = lastTs ? Math.floor((now - lastTs) / 86_400_000) : null
  return (
    <div className="grid grid-cols-3 gap-2 text-center">
      <div className="rounded-md border p-2">
        <div className="text-lg font-semibold tabular-nums">{posts.length}</div>
        <div className="text-[11px] text-muted-foreground">Total</div>
      </div>
      <div className="rounded-md border p-2">
        <div className="text-lg font-semibold tabular-nums">{last30}</div>
        <div className="text-[11px] text-muted-foreground">Últimos 30 dias</div>
      </div>
      <div className="rounded-md border p-2">
        <div className="text-lg font-semibold tabular-nums">{daysSince ?? '—'}</div>
        <div className="text-[11px] text-muted-foreground">Dias desde a última</div>
      </div>
    </div>
  )
}
