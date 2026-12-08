import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getGbpMediaAll, getGbpPostsFull } from '@/lib/api'
import { mediaOverview, type MediaPostRow, type MediaRow } from '@/lib/relatorio/midia'

const fmtDate = (d: Date | null) => (d ? d.toLocaleDateString('pt-BR') : 'Sem data')
const pct = (n: number | null) => (n == null ? '—' : `${n.toFixed(1).replace('.', ',')}%`)

function Gallery({ title, items }: { title: string; items: ReturnType<typeof mediaOverview>['recent'] }) {
  return (
    <div className="space-y-2">
      <h3 className="text-sm font-semibold">{title}</h3>
      {items.length === 0 ? <p className="text-sm text-muted-foreground">Nenhuma mídia com data.</p> : (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
          {items.map((it, i) => (
            <div key={i} className="space-y-1">
              {it.url ? <img src={it.url} alt="" loading="lazy" className="aspect-square w-full rounded object-cover" /> : <div className="aspect-square w-full rounded bg-muted" />}
              <div className="text-[10px] text-muted-foreground">{fmtDate(it.day)}{it.isVideo ? ' · vídeo' : ''}{it.isCustomer ? ' · cliente' : ''}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export function MidiaModulo({ locationId, data, posts }: { locationId: number; data?: MediaRow[]; posts?: MediaPostRow[] }) {
  const q = useQuery({ queryKey: ['gbp-media-all', locationId], queryFn: () => getGbpMediaAll(locationId), enabled: !data && locationId > 0 })
  // fotos das postagens também contam como mídia nova do proprietário (o Google não as lista em mídias)
  const qp = useQuery({ queryKey: ['gbp-posts-full', locationId], queryFn: () => getGbpPostsFull(locationId), enabled: !posts && locationId > 0 })
  const rows: MediaRow[] = useMemo(() => data ?? (q.data ?? []) as MediaRow[], [data, q.data])
  const postRows: MediaPostRow[] = useMemo(() => posts ?? qp.data ?? [], [posts, qp.data])
  const now = useMemo(() => new Date(), [])
  const o = useMemo(() => mediaOverview(rows, now, postRows), [rows, now, postRows])
  const maxMonth = Math.max(1, ...o.monthly.map((m) => m.ownerPhoto + m.ownerVideo + m.customerPhoto + m.customerVideo))
  const maxWeek = Math.max(1, ...o.weekdays.map((w) => w.count))
  const maxCum = Math.max(1, ...o.cumulative.map((c) => c.total))

  if (q.isLoading || qp.isLoading) return <p className="text-sm text-muted-foreground">Carregando mídias…</p>
  if (o.total === 0) return <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">Nenhuma mídia encontrada para este local.</p>

  return (
    <div className="space-y-6">
      {o.lastOwnerAlert && (
        <p className="rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-800">
          Alerta: a última foto ou vídeo publicado pelo proprietário (no perfil ou em postagem) foi há {o.lastOwnerDays} dias. Recomendado: publicar uma nova mídia a cada 60 dias.
        </p>
      )}
      {!o.lastOwnerAlert && o.lastOwnerDate && (
        <p className="text-sm text-muted-foreground">
          Última foto ou vídeo do proprietário: {fmtDate(o.lastOwnerDate)} ({o.lastOwnerDays === 0 ? 'hoje' : `há ${o.lastOwnerDays} dias`}){o.lastOwnerSource === 'postagem' ? ', em uma postagem' : ''}.
        </p>
      )}

      <section className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-lg border bg-card p-3"><div className="text-lg font-semibold tabular-nums">{o.total}</div><div className="text-xs text-muted-foreground">Total de mídias</div></div>
        <div className="rounded-lg border bg-card p-3"><div className="text-lg font-semibold tabular-nums">{o.owner.photos} fotos · {o.owner.videos} vídeos</div><div className="text-xs text-muted-foreground">Do proprietário ({pct(o.owner.pct)})</div></div>
        <div className="rounded-lg border bg-card p-3"><div className="text-lg font-semibold tabular-nums">{o.customers.total ? `${o.customers.photos} fotos · ${o.customers.videos} vídeos` : '—'}</div><div className="text-xs text-muted-foreground">De clientes ({pct(o.customers.pct)})</div></div>
      </section>

      <section className="rounded-lg border bg-card p-4 text-sm">
        <h3 className="text-sm font-semibold">Qualidade por resolução</h3>
        <p className="mt-1 text-muted-foreground">Indisponível: o Google não informa largura e altura das mídias pela API que usamos. A regra é: alta ≥ 1920×1080; média ≥ 1280×720; baixa, abaixo disso.</p>
      </section>

      <section className="space-y-4 rounded-lg border bg-card p-4">
        <Gallery title="Mídias mais recentes" items={o.recent} />
        <Gallery title="Mídias mais antigas" items={o.oldest} />
      </section>

      <section className="space-y-2 rounded-lg border bg-card p-4">
        <h3 className="text-sm font-semibold">Uploads por dia da semana</h3>
        {o.weekdays.map((w) => (
          <div key={w.name} className="grid grid-cols-[4rem_1fr_3rem] items-center gap-3 text-sm">
            <span>{w.name}</span>
            <div className="h-3 rounded bg-muted"><div className="h-3 rounded bg-sky-500" style={{ width: `${Math.round((w.count / maxWeek) * 100)}%` }} /></div>
            <span className="text-right tabular-nums text-muted-foreground">{w.count}</span>
          </div>
        ))}
      </section>

      <section className="space-y-3 rounded-lg border bg-card p-4">
        <h3 className="text-sm font-semibold">Novos uploads por mês</h3>
        <div className="flex items-end gap-1 pt-4">
          {o.monthly.map((m) => {
            const total = m.ownerPhoto + m.ownerVideo + m.customerPhoto + m.customerVideo
            const h = Math.max(2, Math.round((total / maxMonth) * 112))
            return (
              <div key={m.month} className="flex min-w-0 flex-1 flex-col items-center gap-1">
                <span className="text-[10px] tabular-nums text-muted-foreground">{total}</span>
                <div className="flex w-full flex-col-reverse overflow-hidden rounded-t" style={{ height: `${h}px` }}>
                  <div className="bg-emerald-500" style={{ height: `${total ? (m.ownerPhoto / total) * 100 : 0}%` }} />
                  <div className="bg-teal-700" style={{ height: `${total ? (m.ownerVideo / total) * 100 : 0}%` }} />
                  <div className="bg-violet-400" style={{ height: `${total ? (m.customerPhoto / total) * 100 : 0}%` }} />
                  <div className="bg-fuchsia-700" style={{ height: `${total ? (m.customerVideo / total) * 100 : 0}%` }} />
                </div>
                <span className="text-[9px] text-muted-foreground">{m.month.slice(2)}</span>
              </div>
            )
          })}
        </div>
        <p className="text-xs text-muted-foreground">Verde: fotos do proprietário · Azul: vídeos do proprietário · Violeta: fotos de clientes · Roxo: vídeos de clientes.</p>
      </section>

      <section className="space-y-2 rounded-lg border bg-card p-4">
        <h3 className="text-sm font-semibold">Crescimento acumulado</h3>
        <div className="flex items-end gap-1 pt-4">
          {o.cumulative.map((c) => (
            <div key={c.month} className="flex min-w-0 flex-1 flex-col items-center gap-1">
              <span className="text-[10px] tabular-nums text-muted-foreground">{c.total}</span>
              <div className="flex h-24 w-full items-end"><div className="w-full rounded-t bg-emerald-500" style={{ height: `${Math.max(2, Math.round((c.total / maxCum) * 96))}px` }} /></div>
              <span className="text-[9px] text-muted-foreground">{c.month.slice(2)}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
