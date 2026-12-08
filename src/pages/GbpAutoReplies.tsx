import { useMemo, useState } from 'react'
import { reviewPt } from '@/lib/gbp/text'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { AlertTriangle, ArrowLeft, Bell, CheckCircle2, Send, Star } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { getGbpAutoReplies, saveGbpAutoReply } from '@/lib/api'
import { formatRelativeTime } from '@/lib/period'
import type { GbpAutoReply } from '@/types'

type Filter = 'all' | 'negative' | 'failed' | 'alert_pending'

const FILTER_LABEL: Record<Filter, string> = {
  all: 'Todas',
  negative: 'Negativas (3★ ou menos)',
  failed: 'Não geradas / falhas',
  alert_pending: 'Alerta não enviado',
}

function isNegative(r: GbpAutoReply) {
  return (r.star_rating ?? 5) <= 3 || r.sentiment === 'negative'
}

function ActionBadge({ r }: { r: GbpAutoReply }) {
  if (r.status === 'failed') return <span className="rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-[10px] font-medium text-red-700">Não gerada</span>
  if (r.action_status === 'error')
    return <span className="rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-[10px] font-medium text-red-700" title={r.action_error ?? ''}>Erro ao publicar</span>
  if (r.action_status === 'pending' || r.action_status === 'running')
    return <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-700">Enviando…</span>
  if (r.action_status === 'done' || r.status === 'published')
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700">
        <CheckCircle2 className="size-3" /> Publicada
      </span>
    )
  return <span className="rounded-full border px-2 py-0.5 text-[10px] text-muted-foreground">Na fila</span>
}

function ReplyCard({ r }: { r: GbpAutoReply }) {
  const queryClient = useQueryClient()
  const [text, setText] = useState(r.ai_reply ?? '')
  const [saved, setSaved] = useState(false)
  const negative = isNegative(r)
  const manual = r.status === 'failed'

  const save = useMutation({
    mutationFn: () =>
      saveGbpAutoReply({
        googleReviewId: r.google_review_id,
        locationId: r.gmb_location_id,
        reply: text.trim(),
        markPublished: manual,
      }),
    onSuccess: () => {
      setSaved(true)
      queryClient.invalidateQueries({ queryKey: ['gbp-auto-replies'] })
    },
  })

  return (
    <div className={`rounded-lg border bg-card p-4 ${negative ? 'border-red-200' : ''}`}>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-medium text-foreground">{r.location_name}</span>
          <span className="text-muted-foreground">· {r.reviewer_name ?? 'Anônimo'}</span>
          <span className="flex items-center gap-0.5">
            <Star className={`size-3.5 ${negative ? 'text-red-500' : 'fill-amber-400 text-amber-400'}`} /> {r.star_rating ?? '—'}
          </span>
          <span className="text-muted-foreground">{r.review_create_time ? formatRelativeTime(r.review_create_time) : ''}</span>
        </div>
        <div className="flex items-center gap-2">
          {negative && (
            <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-[10px] font-medium text-red-700">
              <AlertTriangle className="size-3" /> Negativa
            </span>
          )}
          {r.alert_sent && (
            <span className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] text-muted-foreground" title="Alerta enviado no WhatsApp">
              <Bell className="size-3" /> Avisado
            </span>
          )}
          <ActionBadge r={r} />
        </div>
      </div>

      {reviewPt(r) && <p className="mb-3 rounded-md bg-muted/50 p-2 text-sm">“{reviewPt(r)}”</p>}
      {!r.comment && <p className="mb-3 text-xs italic text-muted-foreground">Sem comentário (apenas nota)</p>}

      <div className="mb-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
        {manual ? 'Sua resposta' : 'Resposta publicada pela IA'}
      </div>
      <textarea
        className="w-full rounded-md border bg-background p-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
        rows={3}
        maxLength={4096}
        value={text}
        placeholder={manual ? 'A IA não conseguiu gerar — escreva a resposta aqui' : ''}
        onChange={(e) => {
          setText(e.target.value)
          setSaved(false)
        }}
      />
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          disabled={save.isPending || text.trim().length < 10 || text.trim() === (r.ai_reply ?? '').trim()}
          onClick={() => {
            const msg = manual ? 'Publicar essa resposta no Google agora?' : 'Substituir a resposta publicada pela sua versão no Google?'
            if (!window.confirm(msg)) return
            save.mutate()
          }}
        >
          <Send className="size-3.5" /> {manual ? 'Publicar resposta' : 'Salvar correção no Google'}
        </Button>
        {saved && <span className="text-xs text-muted-foreground">Enviado para a fila — publica em até 1 minuto.</span>}
        {save.isError && <span className="text-xs text-red-600">Não foi possível enviar.</span>}
      </div>
    </div>
  )
}

export default function GbpAutoReplies() {
  const [filter, setFilter] = useState<Filter>('all')
  const [location, setLocation] = useState<string>('all')
  const query = useQuery({ queryKey: ['gbp-auto-replies'], queryFn: getGbpAutoReplies, refetchInterval: 60_000 })
  const rows = query.data ?? []

  const locations = useMemo(() => [...new Set(rows.map((r) => r.location_name))].sort(), [rows])
  const filtered = useMemo(
    () =>
      rows.filter((r) => {
        if (location !== 'all' && r.location_name !== location) return false
        if (filter === 'negative') return isNegative(r)
        if (filter === 'failed') return r.status === 'failed'
        if (filter === 'alert_pending') return isNegative(r) && !r.alert_sent
        return true
      }),
    [rows, filter, location],
  )

  const counts = useMemo(
    () => ({
      negative: rows.filter(isNegative).length,
      failed: rows.filter((r) => r.status === 'failed').length,
      alert_pending: rows.filter((r) => isNegative(r) && !r.alert_sent).length,
    }),
    [rows],
  )

  return (
    <AppShell title="Respostas automáticas" subtitle="O que a IA respondeu às avaliações novas, com alertas das negativas">
      <Link to="/gbp" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Google Meu Negócio
      </Link>

      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Respostas automáticas" value={rows.length} />
        <Stat label="Negativas" value={counts.negative} tone={counts.negative ? 'bad' : undefined} />
        <Stat label="Não geradas" value={counts.failed} tone={counts.failed ? 'bad' : undefined} />
        <Stat label="Alerta pendente" value={counts.alert_pending} tone={counts.alert_pending ? 'bad' : undefined} />
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Select value={filter} onValueChange={(v) => setFilter((v ?? 'all') as Filter)}>
          <SelectTrigger className="w-64">
            <SelectValue>{(v: string) => FILTER_LABEL[v as Filter]}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {(Object.keys(FILTER_LABEL) as Filter[]).map((f) => (
              <SelectItem key={f} value={f}>
                {FILTER_LABEL[f]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={location} onValueChange={(v) => setLocation(v ?? 'all')}>
          <SelectTrigger className="w-72">
            <SelectValue>{(v: string) => (v === 'all' ? 'Todas as localizações' : v)}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas as localizações</SelectItem>
            {locations.map((l) => (
              <SelectItem key={l} value={l}>
                {l}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span className="ml-auto text-xs text-muted-foreground">{filtered.length} resposta(s)</span>
      </div>

      {query.isLoading && (
        <div className="space-y-3">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      )}
      {!query.isLoading && filtered.length === 0 && (
        <p className="py-16 text-center text-sm text-muted-foreground">
          Nenhuma resposta automática ainda. Elas aparecem aqui assim que chegarem avaliações novas.
        </p>
      )}
      <div className="space-y-3">
        {filtered.map((r) => (
          <ReplyCard key={r.google_review_id} r={r} />
        ))}
      </div>
    </AppShell>
  )
}

function Stat({ label, value, tone }: { label: string; value: number; tone?: 'bad' }) {
  return (
    <div className="rounded-lg border bg-card p-3">
      <div className={`text-lg font-semibold tabular-nums ${tone === 'bad' ? 'text-red-600' : ''}`}>{value}</div>
      <div className="text-xs text-muted-foreground">{label}</div>
    </div>
  )
}
