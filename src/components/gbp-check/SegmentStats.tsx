import { average } from '@/lib/gbp/segment'

export interface SegmentClient {
  name: string | null
  placeId: string | null
  rating: number | null
  review_count: number | null
}

type Row = { placeId: string | null; name: string | null; rating: number | null; review_count: number | null; isClient: boolean }

function ratingText(n: number | null) {
  return n == null ? '—' : n.toFixed(2).replace('.', ',')
}

function ordinal(n: number) {
  return `${n}º`
}

function thousands(n: number | null | undefined) {
  return `(${(n ?? 0).toLocaleString('pt-BR')})`
}

// Linha do "bloco extra" (doc 24, §5.2 ponto 5): nome em 3 colunas, barra azul em gradiente, contagem com separador de milhar.
// A linha do cliente fica verde com "(Você)".
function SegmentRow({ rank, row, max }: { rank: number; row: Row; max: number }) {
  const pct = Math.round(((row.review_count ?? 0) / max) * 100)
  return (
    <li className="grid grid-cols-[minmax(0,180px)_1fr_auto] items-center gap-3 py-1">
      <span className={`truncate text-[13px] font-medium ${row.isClient ? 'font-bold' : ''}`} style={{ color: row.isClient ? '#00AA66' : '#2D3748' }}>
        {rank}. {row.name ?? 'Sem nome'}{row.isClient ? ' (Você)' : ''}
      </span>
      <div className="h-2 rounded-full" style={{ background: '#E2E8F0' }}>
        <div className="h-2 rounded-full" style={{ width: `${pct}%`, background: row.isClient ? '#00AA66' : 'linear-gradient(90deg,#4299E1,#3182CE)' }} />
      </div>
      <span className="text-[13px] font-semibold tabular-nums" style={{ color: row.isClient ? '#00AA66' : '#4A5568' }}>{thousands(row.review_count)}</span>
    </li>
  )
}

function SegmentBox({ title, rows, max }: { title: string; rows: Row[]; max: number }) {
  if (rows.length === 0) return null
  return (
    <div>
      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{title}</h3>
      <ul className="space-y-1 rounded-xl border p-4" style={{ background: '#F7FAFC', borderColor: '#E2E8F0' }}>
        {rows.map((row, i) => <SegmentRow key={`${row.placeId ?? row.name}-${i}`} rank={i + 1} row={row} max={max} />)}
      </ul>
    </div>
  )
}

export interface SegmentCandidate {
  placeId: string | null
  name: string | null
  rating: number | null
  review_count: number | null
}

export function SegmentStats({ candidates, client, keyword }: { candidates: SegmentCandidate[]; client?: SegmentClient | null; keyword?: string | null }) {
  const others: Row[] = candidates
    .filter((c) => !client?.placeId || c.placeId !== client.placeId)
    .map((c) => ({ placeId: c.placeId, name: c.name, rating: c.rating, review_count: c.review_count, isClient: false }))
  const clientRow: Row | null = client && client.review_count != null ? { placeId: client.placeId, name: client.name, rating: client.rating, review_count: client.review_count, isClient: true } : null
  const all = clientRow ? [...others, clientRow] : others

  const byReviews = all.filter((x) => x.review_count != null).sort((a, b) => (b.review_count ?? 0) - (a.review_count ?? 0))
  const byRating = all.filter((x) => x.rating != null).sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))
  const reviewsRank = clientRow ? byReviews.findIndex((x) => x.isClient) + 1 : null
  const ratingRank = clientRow && clientRow.rating != null ? byRating.findIndex((x) => x.isClient) + 1 : null

  const avgRating = average(others.map((c) => c.rating).filter((n): n is number => n != null))
  const avgCount = average(others.map((c) => c.review_count).filter((n): n is number => n != null))

  const top: Row[] = byReviews.slice(0, 10)
  if (clientRow && reviewsRank && reviewsRank > 10) top.push(clientRow)
  const max = Math.max(1, ...byReviews.map((c) => c.review_count ?? 0))

  return (
    <section aria-labelledby="segment-title" className="space-y-4 rounded-lg border bg-card p-4">
      <h2 id="segment-title" className="text-sm font-semibold">
        Comparação com o segmento{keyword ? `: ${keyword}` : ''}
      </h2>
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-md border p-3"><div className="text-lg font-semibold tabular-nums">{others.length}</div><div className="text-xs text-muted-foreground">concorrentes no segmento</div></div>
        <div className="rounded-md border p-3"><div className="text-lg font-semibold tabular-nums">{ratingText(avgRating)}</div><div className="text-xs text-muted-foreground">nota média dos concorrentes</div></div>
        <div className="rounded-md border p-3"><div className="text-lg font-semibold tabular-nums">{avgCount != null ? Math.round(avgCount) : '—'}</div><div className="text-xs text-muted-foreground">avaliações por concorrente (média)</div></div>
      </div>

      {clientRow && (
        <div className="grid gap-3 rounded-md border border-primary/40 bg-primary/5 p-3 sm:grid-cols-2">
          <div>
            <div className="text-xs text-muted-foreground">Posição por quantidade de avaliações</div>
            <div className="text-lg font-semibold tabular-nums">{reviewsRank ? `${ordinal(reviewsRank)} de ${byReviews.length}` : '—'}</div>
          </div>
          <div>
            <div className="text-xs text-muted-foreground">Posição por nota</div>
            <div className="text-lg font-semibold tabular-nums">{ratingRank ? `${ordinal(ratingRank)} de ${byRating.length}` : '—'}</div>
          </div>
          <p className="text-xs text-muted-foreground sm:col-span-2">
            {client?.name ?? 'Seu cliente'}: nota {ratingText(clientRow.rating)} e {clientRow.review_count ?? 0} avaliações, contra a nota média de {ratingText(avgRating)} e {avgCount != null ? Math.round(avgCount) : '—'} avaliações dos concorrentes.
          </p>
        </div>
      )}

      <SegmentBox title="Top 10 do segmento" rows={top} max={max} />
      <SegmentBox title="Avaliações × média do segmento" rows={byReviews.slice(0, 100)} max={max} />
    </section>
  )
}
