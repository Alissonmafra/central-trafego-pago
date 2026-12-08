import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getGbpPostsFull, type GbpPostFull } from '@/lib/api'
import { postsOverview } from '@/lib/relatorio/postagens'

const STATUS: Record<string, { label: string; cls: string }> = {
  muito_ativo: { label: 'Muito ativo', cls: 'bg-emerald-100 text-emerald-800' },
  ativo: { label: 'Ativo', cls: 'bg-sky-100 text-sky-800' },
  baixa_atividade: { label: 'Baixa atividade', cls: 'bg-amber-100 text-amber-800' },
  inativo: { label: 'Inativo', cls: 'bg-red-100 text-red-800' },
}
const CONSISTENCY_CLS = (score: number) => (score >= 80 ? 'text-emerald-700' : score >= 60 ? 'text-sky-700' : score >= 40 ? 'text-amber-700' : 'text-red-700')
const TYPE_BAR = 'bg-violet-500'
const dateLabel = (d: Date) => d.toLocaleDateString('pt-BR')

/** periodLabel: relatório de um período fechado (envio mensal). lastBefore: última postagem antes do período, se houver. */
export function PostagensModulo({ locationId, data, periodLabel, lastBefore }: { locationId: number; data?: GbpPostFull[]; periodLabel?: string; lastBefore?: string | null }) {
  const q = useQuery({ queryKey: ['gbp-posts-full', locationId], queryFn: () => getGbpPostsFull(locationId), enabled: !data && locationId > 0 })
  const rows = useMemo(() => data ?? q.data ?? [], [data, q.data])
  const now = useMemo(() => new Date(), [])
  const o = useMemo(() => postsOverview(rows, now), [rows, now])

  if (q.isLoading) return <p className="text-sm text-muted-foreground">Carregando postagens…</p>
  if (o.total === 0) return (
    <div className="rounded-lg border border-dashed p-8 text-center">
      <div className="text-base font-semibold">{periodLabel ? `Nenhuma postagem em ${periodLabel}` : 'Nenhuma postagem encontrada'}</div>
      <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
        {periodLabel
          ? `O perfil não publicou novidades neste mês.${lastBefore ? ` A última postagem antes dele foi em ${new Date(lastBefore).toLocaleDateString('pt-BR')}.` : ''} Posts são fundamentais para manter o perfil engajado e atrair mais clientes.`
          : 'Este negócio ainda não possui postagens ativas. Posts são fundamentais para manter o perfil engajado e atrair mais clientes.'}
      </p>
      <div className="mx-auto mt-4 max-w-sm rounded-md bg-muted/50 p-4 text-left text-sm">
        <div className="font-semibold">Comece agora mesmo:</div>
        <ul className="mt-2 space-y-1">
          <li>→ Crie posts regulares sobre produtos e serviços</li>
          <li>→ Compartilhe novidades e promoções</li>
          <li>→ Use imagens atrativas e textos concisos</li>
          <li>→ Inclua chamadas para ação para gerar mais conversões</li>
        </ul>
      </div>
    </div>
  )

  const st = STATUS[o.status]
  const maxMonth = Math.max(1, ...o.perMonth.map((m) => m.count))
  const maxType = Math.max(1, ...Object.values(o.types))

  return (
    <div className="space-y-6">
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border bg-card p-3"><div className="text-lg font-semibold tabular-nums">{o.total}</div><div className="text-xs text-muted-foreground">Total de postagens</div></div>
        <div className="rounded-lg border bg-card p-3"><span className={`inline-block rounded px-2 py-0.5 text-sm font-semibold ${st.cls}`}>{st.label}</span><div className="mt-1 text-xs text-muted-foreground">Status pelo último post</div></div>
        <div className="rounded-lg border bg-card p-3"><div className="text-lg font-semibold tabular-nums">{o.lastDate ? dateLabel(o.lastDate) : '—'}</div><div className="text-xs text-muted-foreground">Último post{o.daysSince != null ? ` · há ${o.daysSince} dias` : ''}</div></div>
        <div className="rounded-lg border bg-card p-3"><div className="text-lg font-semibold tabular-nums">{o.avgInterval != null ? `${o.avgInterval.toString().replace('.', ',')} dias` : '—'}</div><div className="text-xs text-muted-foreground">Intervalo médio entre posts</div></div>
        <div className="rounded-lg border bg-card p-3"><div className="text-lg font-semibold tabular-nums">{o.pctText}%</div><div className="text-xs text-muted-foreground">Com texto</div></div>
        <div className="rounded-lg border bg-card p-3"><div className="text-lg font-semibold tabular-nums">{o.pctMedia}%</div><div className="text-xs text-muted-foreground">Com mídia</div></div>
        <div className="rounded-lg border bg-card p-3"><div className="text-lg font-semibold tabular-nums">{o.pctCta}%</div><div className="text-xs text-muted-foreground">Com botão de ação</div></div>
        <div className="rounded-lg border bg-card p-3"><div className="text-lg font-semibold tabular-nums">{o.avgChars}</div><div className="text-xs text-muted-foreground">Caracteres por texto (média)</div></div>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <div className="rounded-lg border bg-card p-4">
          <h3 className="text-sm font-semibold">Qualidade do conteúdo</h3>
          <div className="mt-2 text-3xl font-bold tabular-nums">{o.quality}<span className="text-base text-muted-foreground"> / 100</span></div>
          <p className="text-xs text-muted-foreground">40% texto, 30% mídia e 30% botão de ação.</p>
          <div className="mt-3 text-sm">Curtos: {o.buckets.curto} · Médios: {o.buckets.medio} · Longos: {o.buckets.longo}</div>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <h3 className="text-sm font-semibold">Consistência</h3>
          {o.consistency ? (
            <>
              <div className={`mt-2 text-3xl font-bold tabular-nums ${CONSISTENCY_CLS(o.consistency.score)}`}>{o.consistency.score}<span className="text-base text-muted-foreground"> / 100</span></div>
              <div className="text-sm font-medium">{o.consistency.label}</div>
              <p className="mt-2 text-xs text-muted-foreground">Lacunas acima de 7 dias: {o.gaps.length ? o.gaps.map((g) => `${Math.round(g)} dias`).join(', ') : 'nenhuma'}.</p>
              {o.bestSequence && <p className="text-xs text-muted-foreground">Melhor sequência regular: {o.bestSequence.posts} posts, de {dateLabel(o.bestSequence.from)} a {dateLabel(o.bestSequence.to)}.</p>}
            </>
          ) : <p className="mt-2 text-sm text-muted-foreground">Com menos de 2 posts não dá para medir a consistência.</p>}
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2 rounded-lg border bg-card p-4">
          <h3 className="text-sm font-semibold">Análise temporal</h3>
          {[['Últimos 30 dias', o.windows.d30], ['Últimos 90 dias', o.windows.d90], ['Últimos 6 meses', o.windows.m6], ['Últimos 12 meses', o.windows.m12], ['Mais antigos', o.windows.older]].map(([label, v]) => (
            <div key={label as string} className="flex justify-between text-sm"><span>{label}</span><span className="tabular-nums text-muted-foreground">{v}</span></div>
          ))}
        </div>
        <div className="space-y-2 rounded-lg border bg-card p-4">
          <h3 className="text-sm font-semibold">Tipos de postagem</h3>
          {Object.entries(o.types).map(([label, v]) => (
            <div key={label} className="grid grid-cols-[6rem_1fr_2rem] items-center gap-3 text-sm">
              <span>{label}</span>
              <div className="h-3 rounded bg-muted"><div className={`h-3 rounded ${TYPE_BAR}`} style={{ width: `${Math.round((v / maxType) * 100)}%` }} /></div>
              <span className="text-right tabular-nums text-muted-foreground">{v}</span>
            </div>
          ))}
          {Object.keys(o.ctas).length > 0 && <div className="pt-2 text-xs text-muted-foreground">Botões usados: {Object.entries(o.ctas).map(([k, v]) => `${k} (${v})`).join(', ')}</div>}
        </div>
      </section>

      <section className="space-y-2 rounded-lg border bg-card p-4">
        <h3 className="text-sm font-semibold">Frequência por mês</h3>
        <div className="flex h-32 items-end gap-1 pt-4">
          {o.perMonth.map((m) => (
            <div key={m.month} className="flex min-w-0 flex-1 flex-col items-center gap-1">
              <span className="text-[10px] tabular-nums text-muted-foreground">{m.count}</span>
              <div className="flex h-20 w-6 items-end"><div className="w-full rounded-t bg-violet-500" style={{ height: `${Math.max(2, Math.round((m.count / maxMonth) * 80))}px` }} /></div>
              <span className="text-[10px] text-muted-foreground">{m.month.slice(5)}/{m.month.slice(2, 4)}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-3 rounded-lg border bg-card p-4">
        <h3 className="text-sm font-semibold">Posts recentes</h3>
        <ul className="divide-y">
          {o.recent.map((p, i) => (
            <li key={i} className="flex gap-3 py-2 text-sm">
              {p.media_url ? <img src={p.media_url} alt="" loading="lazy" className="size-12 rounded object-cover" /> : <div className="size-12 rounded bg-muted" />}
              <div className="min-w-0 flex-1">
                <div className="text-xs text-muted-foreground">{dateLabel(p.t)} · {({ STANDARD: 'Novidade', OFFER: 'Oferta', EVENT: 'Evento' } as Record<string, string>)[p.topic_type ?? 'STANDARD'] ?? p.topic_type}{p.cta_type && p.cta_type !== 'NONE' ? ` · ${p.cta_type}` : ''}</div>
                <p className="line-clamp-2">{p.summary ?? 'Sem texto'}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
