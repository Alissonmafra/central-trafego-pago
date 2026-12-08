import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarClock, CheckCircle2, ChevronLeft, ChevronRight, Clock, Plus, Trash2, XCircle } from 'lucide-react'
import { Link } from 'react-router-dom'
import { AppShell } from '@/components/layout/AppShell'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import PostPreview from '@/components/social/PostPreview'
import { cancelSocialPostAction, getReportClients, getSocialPostActionsRange, requestDeleteSocialPost } from '@/lib/api'
import type { SocialContentType, SocialPostAction } from '@/types'

const CONTENT_TYPE_LABEL: Record<SocialContentType, string> = { feed: 'Feed', reels: 'Reels', stories: 'Stories' }
const WEEKDAY_LABEL = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
const MONTH_LABEL = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
]

function atMidnight(d: Date): Date {
  const out = new Date(d)
  out.setHours(0, 0, 0, 0)
  return out
}

function addDays(d: Date, n: number): Date {
  const out = new Date(d)
  out.setDate(out.getDate() + n)
  return out
}

function startOfWeek(d: Date): Date {
  const out = atMidnight(d)
  out.setDate(out.getDate() - out.getDay())
  return out
}

function startOfMonth(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), 1)
}

function dateKey(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function isSameDay(a: Date, b: Date): boolean {
  return dateKey(a) === dateKey(b)
}

type ViewMode = 'week' | 'month'

export default function SocialPlanner() {
  const queryClient = useQueryClient()
  const [view, setView] = useState<ViewMode>('week')
  const [anchor, setAnchor] = useState(() => new Date())
  const [clientFilter, setClientFilter] = useState<string>('all')
  const [selectedId, setSelectedId] = useState<number | null>(null)

  const clientsQuery = useQuery({ queryKey: ['report-clients-planner'], queryFn: getReportClients })
  const invalidatePosts = () => queryClient.invalidateQueries({ queryKey: ['social-planner-posts'] })
  const cancel = useMutation({ mutationFn: (id: number) => cancelSocialPostAction(id), onSuccess: invalidatePosts })
  const requestDelete = useMutation({ mutationFn: (id: number) => requestDeleteSocialPost(id), onSuccess: invalidatePosts })

  const { rangeStart, rangeEnd, days } = useMemo(() => {
    if (view === 'week') {
      const start = startOfWeek(anchor)
      const end = addDays(start, 7)
      return { rangeStart: start, rangeEnd: end, days: Array.from({ length: 7 }, (_, i) => addDays(start, i)) }
    }
    const monthStart = startOfMonth(anchor)
    const gridStart = startOfWeek(monthStart)
    const gridDays = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i))
    return { rangeStart: gridStart, rangeEnd: addDays(gridStart, 42), days: gridDays }
  }, [view, anchor])

  const postsQuery = useQuery({
    queryKey: ['social-planner-posts', rangeStart.toISOString(), rangeEnd.toISOString()],
    queryFn: () => getSocialPostActionsRange(rangeStart.toISOString(), rangeEnd.toISOString()),
    refetchInterval: 30_000,
  })

  const filteredPosts = useMemo(() => {
    const all = postsQuery.data ?? []
    if (clientFilter === 'all') return all
    return all.filter((p) => String(p.report_client_id) === clientFilter)
  }, [postsQuery.data, clientFilter])

  const postsByDay = useMemo(() => {
    const map = new Map<string, SocialPostAction[]>()
    for (const p of filteredPosts) {
      const key = dateKey(new Date(p.display_at))
      const list = map.get(key) ?? []
      list.push(p)
      map.set(key, list)
    }
    for (const list of map.values()) list.sort((a, b) => a.display_at.localeCompare(b.display_at))
    return map
  }, [filteredPosts])

  const selectedPost = filteredPosts.find((p) => p.id === selectedId) ?? null

  function navigate(dir: -1 | 1) {
    setAnchor((prev) => (view === 'week' ? addDays(prev, dir * 7) : new Date(prev.getFullYear(), prev.getMonth() + dir, 1)))
  }

  const rangeLabel =
    view === 'week'
      ? `${startOfWeek(anchor).getDate()} a ${addDays(startOfWeek(anchor), 6).getDate()} de ${MONTH_LABEL[addDays(startOfWeek(anchor), 6).getMonth()]} ${addDays(startOfWeek(anchor), 6).getFullYear()}`
      : `${MONTH_LABEL[anchor.getMonth()]} ${anchor.getFullYear()}`

  return (
    <AppShell
      title="Planner"
      subtitle="Conteúdo programado e publicado no Instagram e Facebook dos clientes"
      actions={
        <Button render={<Link to="/social/nova-postagem" />}>
          <Plus className="size-3.5" aria-hidden /> Nova postagem
        </Button>
      }
    >
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card p-3">
            <div className="flex items-center gap-2">
              <div className="inline-flex overflow-hidden rounded-md border text-xs">
                <button
                  type="button"
                  onClick={() => setView('week')}
                  className={`px-3 py-1.5 font-medium ${view === 'week' ? 'bg-foreground text-background' : 'text-muted-foreground hover:bg-muted'}`}
                >
                  Semana
                </button>
                <button
                  type="button"
                  onClick={() => setView('month')}
                  className={`border-l px-3 py-1.5 font-medium ${view === 'month' ? 'bg-foreground text-background' : 'text-muted-foreground hover:bg-muted'}`}
                >
                  Mês
                </button>
              </div>
              <Button variant="outline" size="sm" onClick={() => navigate(-1)} aria-label="Período anterior">
                <ChevronLeft className="size-3.5" aria-hidden />
              </Button>
              <Button variant="outline" size="sm" onClick={() => setAnchor(new Date())}>
                Hoje
              </Button>
              <Button variant="outline" size="sm" onClick={() => navigate(1)} aria-label="Próximo período">
                <ChevronRight className="size-3.5" aria-hidden />
              </Button>
              <span className="text-sm font-medium capitalize">{rangeLabel}</span>
            </div>

            <Select value={clientFilter} onValueChange={(v) => v && setClientFilter(v)}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Todos os clientes">
                  {(v: string) => (v === 'all' ? 'Todos os clientes' : (clientsQuery.data ?? []).find((c) => String(c.id) === v)?.name ?? v)}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os clientes</SelectItem>
                {(clientsQuery.data ?? []).map((c) => (
                  <SelectItem key={c.id} value={String(c.id)}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {postsQuery.isLoading ? (
            <Skeleton className="h-96 w-full" />
          ) : view === 'week' ? (
            <WeekGrid days={days} postsByDay={postsByDay} selectedId={selectedId} onSelect={setSelectedId} />
          ) : (
            <MonthGrid days={days} anchor={anchor} postsByDay={postsByDay} selectedId={selectedId} onSelect={setSelectedId} />
          )}
        </section>

        <aside className="space-y-4">
          <div className="rounded-lg border bg-card p-4">
            {selectedPost ? (
              <div className="space-y-3">
                <PostPreview
                  network={selectedPost.network}
                  contentType={selectedPost.content_type}
                  name={
                    selectedPost.network === 'instagram'
                      ? (selectedPost.instagram_username ?? selectedPost.client_name)
                      : (selectedPost.facebook_page_name ?? selectedPost.client_name)
                  }
                  caption={selectedPost.caption ?? ''}
                  mediaUrl={selectedPost.media_url}
                  coverUrl={selectedPost.cover_url}
                  mediaType={selectedPost.media_type}
                />
                <div className="space-y-1 border-t pt-3 text-xs">
                  <p className="font-medium">{selectedPost.client_name}</p>
                  <p className="text-muted-foreground">
                    {selectedPost.network === 'instagram' ? 'Instagram' : 'Facebook'} · {CONTENT_TYPE_LABEL[selectedPost.content_type]} ·{' '}
                    {selectedPost.employee_name ?? '—'}
                  </p>
                  <p className="text-muted-foreground">
                    {selectedPost.scheduled_at && new Date(selectedPost.scheduled_at).getTime() > Date.now()
                      ? `Programado para ${new Date(selectedPost.scheduled_at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}`
                      : new Date(selectedPost.display_at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}
                  </p>
                  {selectedPost.permalink && selectedPost.status !== 'deleted' && (
                    <a href={selectedPost.permalink} target="_blank" rel="noreferrer" className="inline-block text-sky-600 hover:underline">
                      Ver publicação
                    </a>
                  )}
                  {selectedPost.error && <p className="text-red-600">{selectedPost.error}</p>}
                  {selectedPost.cover_error && <p className="text-amber-700">Publicado, mas a capa não foi aceita: {selectedPost.cover_error}</p>}
                  {selectedPost.delete_error && <p className="text-red-600">Não deu pra excluir: {selectedPost.delete_error}</p>}

                  {selectedPost.status === 'pending' && (
                    <button
                      type="button"
                      disabled={cancel.isPending}
                      onClick={() => {
                        if (window.confirm('Cancelar esta publicação? Ela não vai ao ar.')) cancel.mutate(selectedPost.id)
                      }}
                      className="inline-flex items-center gap-1 text-red-600 hover:underline disabled:opacity-50"
                    >
                      <Trash2 className="size-3" aria-hidden /> {cancel.isPending ? 'Cancelando…' : 'Cancelar'}
                    </button>
                  )}
                  {selectedPost.status === 'done' && (
                    <button
                      type="button"
                      disabled={requestDelete.isPending}
                      onClick={() => {
                        if (window.confirm('Excluir esta publicação de verdade (remover do Instagram/Facebook)? Essa ação não tem volta.'))
                          requestDelete.mutate(selectedPost.id)
                      }}
                      className="inline-flex items-center gap-1 text-red-600 hover:underline disabled:opacity-50"
                    >
                      <Trash2 className="size-3" aria-hidden /> {requestDelete.isPending ? 'Enviando…' : 'Excluir publicação'}
                    </button>
                  )}
                  {(selectedPost.status === 'delete_requested' || selectedPost.status === 'deleting') && (
                    <p className="text-muted-foreground">Excluindo da rede social…</p>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex h-64 flex-col items-center justify-center gap-2 text-center text-xs text-muted-foreground">
                <CalendarClock className="size-6" aria-hidden />
                Selecione um conteúdo no calendário para ver a prévia.
              </div>
            )}
          </div>
        </aside>
      </div>
    </AppShell>
  )
}

function StatusDot({ post }: { post: SocialPostAction }) {
  const isFuture = post.status === 'pending' && post.scheduled_at !== null && new Date(post.scheduled_at).getTime() > Date.now()
  if (isFuture) return <CalendarClock className="size-3 text-sky-600" aria-hidden />
  if (post.status === 'done') return <CheckCircle2 className="size-3 text-emerald-600" aria-hidden />
  if (post.status === 'deleted') return <Trash2 className="size-3 text-muted-foreground" aria-hidden />
  if (post.status === 'error') return <XCircle className="size-3 text-red-600" aria-hidden />
  if (post.status === 'delete_requested' || post.status === 'deleting') return <Trash2 className="size-3 text-amber-600" aria-hidden />
  return <Clock className="size-3 text-amber-600" aria-hidden />
}

function PostCard({ post, selected, onSelect }: { post: SocialPostAction; selected: boolean; onSelect: () => void }) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`w-full overflow-hidden rounded-md border text-left text-[11px] transition-colors ${selected ? 'border-primary ring-1 ring-primary' : 'hover:bg-muted'}`}
    >
      <div className="flex items-center justify-between gap-1 px-1.5 pt-1">
        <span className="font-medium text-muted-foreground">
          {new Date(post.display_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
        </span>
        <StatusDot post={post} />
      </div>
      <div className="aspect-square w-full bg-muted">
        {post.media_type === 'video' ? (
          <video src={post.media_url} poster={post.cover_url ?? undefined} preload={post.cover_url ? 'none' : 'metadata'} className="h-full w-full object-cover" muted />
        ) : (
          <img src={post.media_url} alt="" className="h-full w-full object-cover" />
        )}
      </div>
      <p className="truncate px-1.5 py-1">{post.client_name}</p>
    </button>
  )
}

function WeekGrid({
  days,
  postsByDay,
  selectedId,
  onSelect,
}: {
  days: Date[]
  postsByDay: Map<string, SocialPostAction[]>
  selectedId: number | null
  onSelect: (id: number) => void
}) {
  const today = new Date()
  return (
    <div className="overflow-x-auto rounded-lg border bg-card">
      <div className="grid min-w-[700px] grid-cols-7 divide-x">
        {days.map((d) => {
          const key = dateKey(d)
          const posts = postsByDay.get(key) ?? []
          return (
            <div key={key} className="flex min-h-[320px] flex-col">
              <div className={`sticky top-0 border-b p-2 text-center text-xs font-medium ${isSameDay(d, today) ? 'bg-primary/10 text-primary' : ''}`}>
                {WEEKDAY_LABEL[d.getDay()]} {d.getDate()}
              </div>
              <div className="flex-1 space-y-1.5 p-1.5">
                {posts.length === 0 && <p className="pt-4 text-center text-[11px] text-muted-foreground">—</p>}
                {posts.map((p) => (
                  <PostCard key={p.id} post={p} selected={p.id === selectedId} onSelect={() => onSelect(p.id)} />
                ))}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function MonthGrid({
  days,
  anchor,
  postsByDay,
  selectedId,
  onSelect,
}: {
  days: Date[]
  anchor: Date
  postsByDay: Map<string, SocialPostAction[]>
  selectedId: number | null
  onSelect: (id: number) => void
}) {
  const today = new Date()
  const [expandedDay, setExpandedDay] = useState<string | null>(null)
  return (
    <div className="overflow-hidden rounded-lg border bg-card">
      <div className="grid grid-cols-7 border-b text-center text-xs font-medium text-muted-foreground">
        {WEEKDAY_LABEL.map((w) => (
          <div key={w} className="p-2">
            {w}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7 divide-x divide-y">
        {days.map((d) => {
          const key = dateKey(d)
          const posts = postsByDay.get(key) ?? []
          const inMonth = d.getMonth() === anchor.getMonth()
          const extra = posts.length - 3
          const expanded = expandedDay === key
          return (
            <div key={key} className={`min-h-[96px] p-1.5 ${inMonth ? '' : 'bg-muted/30'}`}>
              <p className={`mb-1 text-[11px] font-medium ${isSameDay(d, today) ? 'text-primary' : inMonth ? 'text-foreground' : 'text-muted-foreground'}`}>
                {d.getDate()}
              </p>
              <div className="flex flex-wrap gap-1">
                {(expanded ? posts : posts.slice(0, 3)).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onSelect(p.id)}
                    className={`size-6 overflow-hidden rounded border ${p.id === selectedId ? 'border-primary ring-1 ring-primary' : ''}`}
                    title={`${p.client_name} · ${new Date(p.display_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`}
                  >
                    {p.media_type === 'video' ? (
                      <video src={p.media_url} poster={p.cover_url ?? undefined} preload={p.cover_url ? 'none' : 'metadata'} className="h-full w-full object-cover" muted />
                    ) : (
                      <img src={p.media_url} alt="" className="h-full w-full object-cover" />
                    )}
                  </button>
                ))}
                {extra > 0 && (
                  <button
                    type="button"
                    aria-expanded={expanded}
                    onClick={() => setExpandedDay(expanded ? null : key)}
                    className="flex size-6 items-center justify-center rounded border text-[10px] text-muted-foreground hover:bg-muted"
                    title={expanded ? 'Mostrar menos' : `Mostrar mais ${extra}`}
                  >
                    {expanded ? '−' : `+${extra}`}
                  </button>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
