import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getGbpReviewsFull } from '@/lib/api'
import type { GbpReviewFull } from '@/types'
import { filterByPeriod, reviewsOverview, type ReviewRow } from '@/lib/relatorio/avaliacoes'

const STATUS_TEXT = {
  excelente: { label: 'Excelente! Bom desempenho', cls: 'text-emerald-700' },
  atencao: { label: 'Atenção', cls: 'text-amber-700' },
  critico: { label: 'Atenção urgente: crítico', cls: 'text-red-700' },
} as const

function Bar({ label, value, max, suffix = '', color = 'bg-emerald-500' }: { label: string; value: number; max: number; suffix?: string; color?: string }) {
  return (
    <div className="grid grid-cols-[4.5rem_1fr_4.5rem] items-center gap-3 text-sm">
      <span className="truncate">{label}</span>
      <div className="h-3 rounded bg-muted"><div className={`h-3 rounded ${color}`} style={{ width: `${max ? Math.round((value / max) * 100) : 0}%` }} /></div>
      <span className="text-right tabular-nums text-muted-foreground">{value}{suffix}</span>
    </div>
  )
}

export function AvaliacoesModulo({ locationId, period, data }: { locationId: number; period: string; data?: GbpReviewFull[] }) {
  const reviews = useQuery({ queryKey: ['gbp-reviews-full', locationId], queryFn: () => getGbpReviewsFull(locationId, 500), enabled: !data && locationId > 0 })
  const source = data ?? reviews.data
  const rows: ReviewRow[] = useMemo(
    () => (source ?? []).map((r) => ({ rating: r.star_rating, text: r.comment_pt || r.comment || null, date: r.review_create_time, reply: !!r.reply_comment })),
    [source],
  )
  const now = useMemo(() => new Date(), [])
  const filtered = useMemo(() => filterByPeriod(rows, period, now), [rows, period, now])
  const o = useMemo(() => reviewsOverview(filtered, now), [filtered, now])
  const maxDist = Math.max(1, ...Object.values(o.distribution))
  const maxMonth = Math.max(1, ...o.monthly.map((m) => m.count))
  const maxCum = Math.max(1, ...o.cumulative.map((m) => m.total))
  const maxWeek = Math.max(1, ...o.weekdays.map((w) => w.count))

  if (reviews.isLoading) return <p className="text-sm text-muted-foreground">Carregando avaliações…</p>
  if (o.total === 0) return <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">Nenhuma avaliação neste período.</p>

  return (
    <div className="space-y-6">
      <div className="rounded-md border border-sky-200 bg-sky-50 p-3 text-xs text-sky-900">
        <strong>ISR (Índice de Saúde da Reputação):</strong> (avaliações positivas − negativas) ÷ total de avaliações × 100. Positivas são 4 e 5 estrelas; negativas, 1 e 2. Exemplo: 35 positivas e 2 negativas em 39 avaliações dão ISR de 84,6.
      </div>

      <section className="grid gap-4 md:grid-cols-2">
        <div className="rounded-lg border bg-card p-4">
          <div className="text-sm font-semibold">Saúde da reputação</div>
          <div className="mt-4 text-center">
            <div className={`text-4xl font-bold tabular-nums ${o.averageColor === 'verde-escuro' || o.averageColor === 'verde' ? 'text-emerald-600' : o.averageColor === 'amarelo' ? 'text-amber-600' : 'text-red-600'}`}>
              {o.average != null ? o.average.toFixed(1).replace('.', ',') : '—'}
            </div>
            <div className="text-xs text-muted-foreground">Estrelas, média geral do negócio</div>
          </div>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <div className="text-sm font-semibold">Métricas</div>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <div className="rounded-md border p-2 text-center"><div className="text-lg font-semibold tabular-nums">{o.total}</div><div className="text-[11px] text-muted-foreground">Total de avaliações</div></div>
            <div className="rounded-md border p-2 text-center"><div className="text-lg font-semibold tabular-nums">{o.isr != null ? `${o.isr.toFixed(1).replace('.', ',')}%` : '—'}</div><div className="text-[11px] text-muted-foreground">ISR</div></div>
            <div className="rounded-md border p-2 text-center"><div className="text-lg font-semibold tabular-nums">{o.replyRate != null ? `${o.replyRate.toFixed(1).replace('.', ',')}%` : '—'}</div><div className="text-[11px] text-muted-foreground">Taxa de resposta</div></div>
            <div className="rounded-md border p-2 text-center"><div className="text-lg font-semibold tabular-nums">{o.commentRate != null ? `${o.commentRate.toFixed(1).replace('.', ',')}%` : '—'}</div><div className="text-[11px] text-muted-foreground">Com comentário</div></div>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center text-sm">
            <div className="rounded-md bg-emerald-50 p-2"><div className="font-semibold text-emerald-700">{o.sentiments.positivas}</div><div className="text-[11px]">Positivas</div></div>
            <div className="rounded-md bg-amber-50 p-2"><div className="font-semibold text-amber-700">{o.sentiments.neutras}</div><div className="text-[11px]">Neutras</div></div>
            <div className="rounded-md bg-red-50 p-2"><div className="font-semibold text-red-700">{o.sentiments.negativas}</div><div className="text-[11px]">Negativas</div></div>
          </div>
        </div>
      </section>

      <section className="space-y-2 rounded-lg border bg-card p-4">
        <h3 className="text-sm font-semibold">Distribuição das avaliações</h3>
        {([5, 4, 3, 2, 1] as const).map((n) => (
          <Bar key={n} label={`${n} ★`} value={o.distribution[n]} max={maxDist} color={n >= 4 ? 'bg-emerald-500' : n === 3 ? 'bg-amber-400' : 'bg-red-500'} />
        ))}
      </section>

      <section className="space-y-2 rounded-lg border bg-card p-4">
        <h3 className="text-sm font-semibold">Crescimento acumulado</h3>
        <div className="flex h-36 items-end gap-1 pt-4">
          {o.cumulative.map((m) => (
            <div key={m.month} className="flex min-w-0 flex-1 flex-col items-center gap-1">
              <span className="text-[10px] tabular-nums text-muted-foreground">{m.total}</span>
              <div className="flex h-24 w-6 items-end"><div className="w-full rounded-t bg-emerald-500" style={{ height: `${Math.max(2, Math.round((m.total / maxCum) * 96))}px` }} /></div>
              <span className="text-[10px] text-muted-foreground">{m.month.slice(2)}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-3 rounded-lg border bg-card p-4">
        <h3 className="text-sm font-semibold">Análise do crescimento</h3>
        <div className="grid gap-3 text-sm sm:grid-cols-3">
          <div className="rounded-md border p-3"><div className="text-xs text-muted-foreground">Média histórica</div><div className="font-semibold">{o.goal.average.toString().replace('.', ',')} por mês</div></div>
          <div className="rounded-md border p-3"><div className="text-xs text-muted-foreground">Meta mensal</div><div className="font-semibold">{o.goal.goal} {o.goal.goal === 1 ? 'avaliação' : 'avaliações'}</div>{o.goal.belowOne && <div className="text-[11px] text-muted-foreground">Média abaixo de 1: a meta mínima é 1.</div>}</div>
          <div className="rounded-md border p-3"><div className="text-xs text-muted-foreground">Melhor mês</div><div className="font-semibold">{o.bestMonth ? `${o.bestMonth.month.slice(5)}/${o.bestMonth.month.slice(0, 4)} (${o.bestMonth.count})` : '—'}</div></div>
        </div>
        <p className={`text-sm font-medium ${STATUS_TEXT[o.lastMonth.status].cls}`}>
          Último mês completo ({o.lastMonth.month.slice(5)}/{o.lastMonth.month.slice(0, 4)}): {o.lastMonth.count} avaliações. {STATUS_TEXT[o.lastMonth.status].label}
        </p>
        {o.stalled && <p className="rounded-md border border-red-300 bg-red-50 p-2 text-sm text-red-800">Perfil parado: a última avaliação tem mais de 3 meses.</p>}
        {o.rhythm && <p className="text-sm text-muted-foreground">Ritmo de crescimento: {({ acelerando: 'acelerando', crescendo: 'crescendo', em_queda: 'em queda', queda_forte: 'queda forte', sem_base: 'sem base de comparação' } as Record<string, string>)[o.rhythm]} (últimos 3 meses contra os 3 anteriores).</p>}
        {o.ratingTrend && <p className="text-sm text-muted-foreground">Tendência da nota: {({ melhorando: 'melhorando', piorando: 'piorando', estavel: 'estável' } as Record<string, string>)[o.ratingTrend]}.</p>}
        <div className="flex h-32 items-end gap-1 pt-4">
          {o.monthly.map((m) => (
            <div key={m.month} className="flex min-w-0 flex-1 flex-col items-center gap-1">
              <span className="text-[10px] tabular-nums text-muted-foreground">{m.count}</span>
              <div className="flex h-20 w-6 items-end"><div className="w-full rounded-t bg-violet-500" style={{ height: `${Math.max(2, Math.round((m.count / maxMonth) * 80))}px` }} /></div>
              <span className="text-[10px] text-muted-foreground">{m.month.slice(2)}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-2 rounded-lg border bg-card p-4">
        <h3 className="text-sm font-semibold">Taxa de resposta por nota</h3>
        {([5, 4, 3, 2, 1] as const).map((n) => (
          <Bar key={n} label={`${n} ★`} value={o.replyByStar[n] ?? 0} max={100} suffix="%" color="bg-sky-500" />
        ))}
      </section>

      <section className="space-y-2 rounded-lg border bg-card p-4">
        <h3 className="text-sm font-semibold">Avaliações por dia da semana</h3>
        {o.weekdays.map((w) => (
          <Bar key={w.name} label={w.name} value={w.count} max={maxWeek} color="bg-amber-500" />
        ))}
      </section>
    </div>
  )
}
