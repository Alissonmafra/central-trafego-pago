import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, CalendarClock, Camera as Instagram, Search, Sparkles } from 'lucide-react'
import { ExternalInstagramDialog, instagramSourceText } from '@/components/gbp/ExternalInstagramDialog'
import { AppShell } from '@/components/layout/AppShell'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { getGbpPostsThisMonth } from '@/lib/api'
import type { GbpPostsMonthRow } from '@/types'

const MONTH_FMT = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' })
const NEXT_RUN_FMT = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })

// Os robôs rodam de segunda a sexta às 9h (regra em sql/gbp_ai_auto_post.sql): preparam postagem
// para quem está abaixo da meta do mês e sem postagem há 6 dias. Com a meta batida, só no mês seguinte.
function nextWeekday9am(from: Date): Date {
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate(), 9, 0, 0, 0)
  while (d <= from || d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1)
  return d
}

function nextAutoPostAt(row: GbpPostsMonthRow, now: Date): Date | null {
  if (!row.auto_post_enabled) return null
  let from = now
  if (row.last_post_at) from = new Date(Math.max(from.getTime(), new Date(row.last_post_at).getTime() + 6 * 86_400_000))
  if (row.posts_this_month >= row.target) from = new Date(Math.max(from.getTime(), new Date(now.getFullYear(), now.getMonth() + 1, 1).getTime()))
  return nextWeekday9am(from)
}

function ProgressBadge({ count, target }: { count: number; target: number }) {
  const pct = target > 0 ? Math.min(100, Math.round((count / target) * 100)) : 0
  const color = count >= target ? 'bg-emerald-500' : count > 0 ? 'bg-amber-500' : 'bg-red-500'
  const textColor = count >= target ? 'text-emerald-700 dark:text-emerald-400' : count > 0 ? 'text-amber-700 dark:text-amber-400' : 'text-red-700 dark:text-red-400'
  return (
    <div className="flex items-center gap-2">
      <div className="h-2 w-24 overflow-hidden rounded-full bg-muted">
        <div className={`h-2 rounded-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
      <span className={`text-sm font-semibold tabular-nums ${textColor}`}>{count}/{target}</span>
    </div>
  )
}

export default function GbpPostsThisMonth() {
  const rows = useQuery({ queryKey: ['gbp-posts-this-month'], queryFn: getGbpPostsThisMonth })
  const [search, setSearch] = useState('')
  const [onlyBelow, setOnlyBelow] = useState(false)
  const [igRowId, setIgRowId] = useState<number | null>(null)

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (rows.data ?? [])
      .filter((r) => !q || r.client_name.toLowerCase().includes(q) || r.location_title.toLowerCase().includes(q))
      .filter((r) => !onlyBelow || r.posts_this_month < r.target)
      .sort((a, b) => a.posts_this_month - b.posts_this_month || a.client_name.localeCompare(b.client_name))
  }, [rows.data, search, onlyBelow])

  const now = useMemo(() => new Date(), [])
  const monthLabel = MONTH_FMT.format(now).replace(/^\w/, (c) => c.toUpperCase())
  const belowCount = (rows.data ?? []).filter((r) => r.posts_this_month < r.target).length

  return (
    <AppShell title="Postagens do mês" subtitle={`Quantas postagens cada cliente teve no Google Meu Negócio em ${monthLabel}, vs a meta`}>
      <Link to="/gbp" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Google Meu Negócio
      </Link>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full max-w-xs">
          <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" aria-hidden />
          <Input className="pl-8" placeholder="Buscar cliente ou local..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          <input type="checkbox" className="size-4" checked={onlyBelow} onChange={(e) => setOnlyBelow(e.target.checked)} />
          Mostrar só quem está abaixo da meta {rows.data ? `(${belowCount})` : ''}
        </label>
      </div>

      {rows.isLoading && <Skeleton className="h-96 w-full rounded-lg" />}
      {rows.isError && <p className="text-sm text-red-600">Não foi possível carregar os dados.</p>}

      {rows.data && (
        <div className="overflow-hidden rounded-lg border">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left text-xs font-medium uppercase text-muted-foreground">
              <tr>
                <th className="px-3 py-2">Cliente</th>
                <th className="px-3 py-2">Local</th>
                <th className="px-3 py-2">Instagram</th>
                <th className="px-3 py-2">Postagens este mês</th>
                <th className="px-3 py-2">Automáticas</th>
                <th className="px-3 py-2">Próxima automática</th>
                <th className="px-3 py-2">Última postagem</th>
                <th className="px-3 py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {filtered.map((r) => (
                <tr key={r.gmb_location_id} className={r.client_is_active ? '' : 'opacity-60'}>
                  <td className="px-3 py-2 font-medium">
                    {r.client_name}
                    {!r.client_is_active && <span className="ml-1.5 text-xs font-normal text-muted-foreground">(inativo)</span>}
                  </td>
                  <td className="px-3 py-2 text-muted-foreground">{r.location_title}</td>
                  <td className="px-3 py-2">
                    {(() => {
                      const ig = instagramSourceText(r)
                      return (
                        <button type="button" className="max-w-[14rem] text-left" onClick={() => setIgRowId(r.gmb_location_id)} title="Vincular ou trocar o Instagram das postagens">
                          <span className={`flex items-center gap-1 truncate text-xs font-medium ${ig.tone === 'muted' && !r.external_instagram ? 'text-muted-foreground' : 'text-foreground'}`}>
                            <Instagram className="size-3.5 shrink-0" aria-hidden /> {ig.label}
                          </span>
                          <span className={`block truncate text-[11px] ${ig.tone === 'error' ? 'text-red-600' : 'text-muted-foreground'}`}>{ig.detail}</span>
                        </button>
                      )
                    })()}
                  </td>
                  <td className="px-3 py-2"><ProgressBadge count={r.posts_this_month} target={r.target} /></td>
                  <td className="px-3 py-2 text-muted-foreground">
                    {r.auto_post_enabled ? (
                      <span className="inline-flex items-center gap-1"><Sparkles className="size-3.5" aria-hidden /> {r.auto_posts_this_month}</span>
                    ) : (
                      'Desligada'
                    )}
                  </td>
                  <td className="px-3 py-2 text-muted-foreground">
                    {(() => {
                      const next = nextAutoPostAt(r, now)
                      if (!next) return <span className="text-xs">Desligada</span>
                      return (
                        <span className="inline-flex items-center gap-1 text-xs">
                          <CalendarClock className="size-3.5" aria-hidden /> {NEXT_RUN_FMT.format(next)}
                        </span>
                      )
                    })()}
                  </td>
                  <td className="px-3 py-2 text-muted-foreground">{r.last_post_at ? new Date(r.last_post_at).toLocaleDateString('pt-BR') : '—'}</td>
                  <td className="px-3 py-2">
                    {r.posts_this_month >= r.target ? (
                      <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">Meta batida</span>
                    ) : (
                      <span className="text-xs font-medium text-amber-700 dark:text-amber-400">Faltam {r.target - r.posts_this_month}</span>
                    )}
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr><td colSpan={8} className="px-3 py-6 text-center text-muted-foreground">Nenhum resultado.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {igRowId !== null && (() => {
        const row = (rows.data ?? []).find((r) => r.gmb_location_id === igRowId)
        return row ? <ExternalInstagramDialog row={row} onClose={() => setIgRowId(null)} /> : null
      })()}
    </AppShell>
  )
}
