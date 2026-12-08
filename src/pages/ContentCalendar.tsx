import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AppShell } from '@/components/layout/AppShell'
import { getEmployees, getInstagramAccountOptions, getReportClients, getSocialActivity, getSocialPostCounts, setPostOwnership } from '@/lib/api'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'
import { formatMetricValue } from '@/lib/metrics'
import { dateInAccountTz } from '@/lib/period'
import type { SocialActivityRow, SocialContentType } from '@/types'

function EmployeePostCounts() {
  const employeesQuery = useQuery({ queryKey: ['employees'], queryFn: getEmployees })
  const clientsQuery = useQuery({ queryKey: ['report-clients-social'], queryFn: getReportClients })
  const countsQuery = useQuery({ queryKey: ['social-post-counts'], queryFn: getSocialPostCounts })

  const rows = useMemo(() => {
    const employeesById = new Map((employeesQuery.data ?? []).map((e) => [e.id, e.name]))
    const clientsById = new Map((clientsQuery.data ?? []).map((c) => [c.id, c.name]))
    const byKey = new Map<string, { employee: string; client: string; total: number; totalDone: number; lastPostedAt: string | null }>()
    for (const c of countsQuery.data ?? []) {
      const key = `${c.employee_id ?? 'sem-funcionario'}-${c.report_client_id}`
      const cur = byKey.get(key) ?? {
        employee: c.employee_id != null ? employeesById.get(c.employee_id) ?? `Funcionário #${c.employee_id}` : '—',
        client: clientsById.get(c.report_client_id) ?? `Cliente #${c.report_client_id}`,
        total: 0,
        totalDone: 0,
        lastPostedAt: null,
      }
      cur.total += c.total
      cur.totalDone += c.total_done
      if (!cur.lastPostedAt || (c.last_posted_at && c.last_posted_at > cur.lastPostedAt)) cur.lastPostedAt = c.last_posted_at
      byKey.set(key, cur)
    }
    return [...byKey.values()].sort((a, b) => b.total - a.total)
  }, [employeesQuery.data, clientsQuery.data, countsQuery.data])

  const loading = employeesQuery.isLoading || clientsQuery.isLoading || countsQuery.isLoading

  return (
    <div className="mb-6 rounded-lg border">
      <div className="border-b px-4 py-2 text-sm font-semibold">Publicado pelo sistema (por funcionário)</div>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Funcionário</TableHead>
            <TableHead>Cliente</TableHead>
            <TableHead className="text-right">Postagens</TableHead>
            <TableHead className="text-right">Publicadas</TableHead>
            <TableHead>Última</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {loading &&
            Array.from({ length: 3 }).map((_, i) => (
              <TableRow key={i}>
                <TableCell colSpan={5}><Skeleton className="h-6 w-full" /></TableCell>
              </TableRow>
            ))}
          {!loading && rows.length === 0 && (
            <TableRow>
              <TableCell colSpan={5} className="py-8 text-center text-sm text-muted-foreground">
                Nenhuma publicação feita pelo sistema ainda — use "Nova postagem" no menu Social Media.
              </TableCell>
            </TableRow>
          )}
          {!loading &&
            rows.map((r, i) => (
              <TableRow key={i}>
                <TableCell className="font-medium">{r.employee}</TableCell>
                <TableCell className="text-muted-foreground">{r.client}</TableCell>
                <TableCell className="text-right tabular-nums">{formatMetricValue(r.total, 'integer')}</TableCell>
                <TableCell className="text-right tabular-nums">{formatMetricValue(r.totalDone, 'integer')}</TableCell>
                <TableCell className="text-xs text-muted-foreground">
                  {r.lastPostedAt ? new Date(r.lastPostedAt).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—'}
                </TableCell>
              </TableRow>
            ))}
        </TableBody>
      </Table>
    </div>
  )
}

const CONTENT_TYPE_LABEL: Record<SocialContentType, string> = {
  feed: 'Feed',
  reels: 'Reels',
  stories: 'Stories',
}

type OwnershipFilter = 'all' | 'unreviewed' | 'team' | 'client'

function addDays(d: Date, days: number): Date {
  const copy = new Date(d)
  copy.setDate(copy.getDate() + days)
  return copy
}

export default function ContentCalendar() {
  const [start, setStart] = useState(() => dateInAccountTz(addDays(new Date(), -14)))
  const [end, setEnd] = useState(() => dateInAccountTz(new Date()))
  const [accountFilter, setAccountFilter] = useState('all')
  const [typeFilter, setTypeFilter] = useState<'all' | SocialContentType>('all')
  const [ownershipFilter, setOwnershipFilter] = useState<OwnershipFilter>('unreviewed')

  const accountsQuery = useQuery({ queryKey: ['instagram-account-options'], queryFn: getInstagramAccountOptions })
  const activityQuery = useQuery({
    queryKey: ['social-activity', start, end],
    queryFn: () => getSocialActivity(start, end),
  })

  const summary = useMemo(() => {
    const list = activityQuery.data ?? []
    return {
      total: list.length,
      team: list.filter((r) => r.posted_by_team === true).length,
      client: list.filter((r) => r.posted_by_team === false).length,
      unreviewed: list.filter((r) => r.posted_by_team === null).length,
    }
  }, [activityQuery.data])

  const rows = useMemo(() => {
    let list = activityQuery.data ?? []
    if (accountFilter !== 'all') list = list.filter((r) => String(r.instagram_account_id) === accountFilter)
    if (typeFilter !== 'all') list = list.filter((r) => r.content_type === typeFilter)
    if (ownershipFilter === 'unreviewed') list = list.filter((r) => r.posted_by_team === null)
    if (ownershipFilter === 'team') list = list.filter((r) => r.posted_by_team === true)
    if (ownershipFilter === 'client') list = list.filter((r) => r.posted_by_team === false)
    return list
  }, [activityQuery.data, accountFilter, typeFilter, ownershipFilter])

  return (
    <AppShell
      title="Postagens Orgânicas"
      subtitle="Revise o que já foi publicado no Instagram e marque o que sua equipe postou pelo Meta Business Suite — o que o cliente posta direto pelo app fica de fora."
    >
      <EmployeePostCounts />

      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <SummaryCard label="No período" value={summary.total} />
        <SummaryCard label="Feito pela equipe" value={summary.team} className="text-emerald-700" />
        <SummaryCard label="Feito pelo cliente" value={summary.client} className="text-sky-700" />
        <SummaryCard label="Não revisado" value={summary.unreviewed} className="text-amber-700" />
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2 text-sm">
          <Input type="date" value={start} onChange={(e) => setStart(e.target.value)} className="w-40" />
          <span className="text-muted-foreground">até</span>
          <Input type="date" value={end} onChange={(e) => setEnd(e.target.value)} className="w-40" />
        </div>
        <Select value={accountFilter} onValueChange={(v) => setAccountFilter(v ?? 'all')}>
          <SelectTrigger className="w-56">
            <SelectValue>
              {(v: string) =>
                v === 'all' ? 'Todas as contas' : (accountsQuery.data?.find((a) => String(a.id) === v)?.username ?? v)
              }
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas as contas</SelectItem>
            {accountsQuery.data?.map((a) => (
              <SelectItem key={a.id} value={String(a.id)}>
                {a.username ?? `Conta ${a.id}`}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={typeFilter} onValueChange={(v) => setTypeFilter((v as typeof typeFilter) ?? 'all')}>
          <SelectTrigger className="w-40">
            <SelectValue>{(v: string) => (v === 'all' ? 'Todos os tipos' : CONTENT_TYPE_LABEL[v as SocialContentType])}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os tipos</SelectItem>
            <SelectItem value="feed">Feed</SelectItem>
            <SelectItem value="reels">Reels</SelectItem>
            <SelectItem value="stories">Stories</SelectItem>
          </SelectContent>
        </Select>
        <Select value={ownershipFilter} onValueChange={(v) => setOwnershipFilter((v as OwnershipFilter) ?? 'all')}>
          <SelectTrigger className="w-48">
            <SelectValue>
              {(v: OwnershipFilter) =>
                ({ all: 'Todas', unreviewed: 'Não revisadas', team: 'Da equipe', client: 'Do cliente' })[v]
              }
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="unreviewed">Não revisadas</SelectItem>
            <SelectItem value="team">Da equipe</SelectItem>
            <SelectItem value="client">Do cliente</SelectItem>
            <SelectItem value="all">Todas</SelectItem>
          </SelectContent>
        </Select>
        <span className="ml-auto text-xs text-muted-foreground">{rows.length} publicação(ões)</span>
      </div>

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Publicação</TableHead>
              <TableHead>Conta</TableHead>
              <TableHead>Tipo</TableHead>
              <TableHead>Data</TableHead>
              <TableHead className="text-right">Interações</TableHead>
              <TableHead>Quem publicou?</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {activityQuery.isLoading &&
              Array.from({ length: 6 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell colSpan={6}>
                    <Skeleton className="h-6 w-full" />
                  </TableCell>
                </TableRow>
              ))}
            {!activityQuery.isLoading && rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="py-10 text-center text-sm text-muted-foreground">
                  Nada por aqui nesse período/filtro.
                </TableCell>
              </TableRow>
            )}
            {!activityQuery.isLoading &&
              rows.map((r) => (
                <ActivityRow key={`${r.source}-${r.record_id}`} row={r} />
              ))}
          </TableBody>
        </Table>
      </div>
    </AppShell>
  )
}

function SummaryCard({ label, value, className }: { label: string; value: number; className?: string }) {
  return (
    <div className="rounded-lg border bg-card p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={`mt-1 text-2xl font-semibold tabular-nums ${className ?? ''}`}>{formatMetricValue(value, 'integer')}</p>
    </div>
  )
}

function ActivityRow({ row }: { row: SocialActivityRow }) {
  const queryClient = useQueryClient()
  const mutation = useMutation({
    mutationFn: (value: boolean | null) => setPostOwnership(row.record_id, row.source, value),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['social-activity'] }),
  })

  return (
    <TableRow>
      <TableCell>
        {row.permalink ? (
          <a href={row.permalink} target="_blank" rel="noreferrer" className="flex max-w-56 items-center gap-2 hover:underline">
            {row.thumbnail_url && <img src={row.thumbnail_url} alt="" className="size-9 shrink-0 rounded-md object-cover" loading="lazy" />}
            <span className="truncate text-xs text-muted-foreground">Ver no Instagram</span>
          </a>
        ) : row.thumbnail_url ? (
          <img src={row.thumbnail_url} alt="" className="size-9 shrink-0 rounded-md object-cover" loading="lazy" />
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        )}
      </TableCell>
      <TableCell className="text-sm text-muted-foreground">{row.username ?? '—'}</TableCell>
      <TableCell className="text-sm">{CONTENT_TYPE_LABEL[row.content_type]}</TableCell>
      <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
        {new Date(row.posted_at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
      </TableCell>
      <TableCell className="text-right tabular-nums text-sm">{formatMetricValue(row.total_interactions, 'integer')}</TableCell>
      <TableCell>
        <div className="inline-flex overflow-hidden rounded-md border text-xs">
          <button
            type="button"
            disabled={mutation.isPending}
            onClick={() => mutation.mutate(true)}
            className={`px-2 py-1 font-medium transition-colors ${
              row.posted_by_team === true ? 'bg-emerald-600 text-white' : 'bg-transparent text-muted-foreground hover:bg-muted'
            }`}
          >
            Equipe
          </button>
          <button
            type="button"
            disabled={mutation.isPending}
            onClick={() => mutation.mutate(false)}
            className={`border-l px-2 py-1 font-medium transition-colors ${
              row.posted_by_team === false ? 'bg-sky-600 text-white' : 'bg-transparent text-muted-foreground hover:bg-muted'
            }`}
          >
            Cliente
          </button>
        </div>
      </TableCell>
    </TableRow>
  )
}
