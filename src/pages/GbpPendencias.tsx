import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AppShell } from '@/components/layout/AppShell'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ArrowLeft, Sparkles } from 'lucide-react'
import { createGbpAiJob, getGbpAiJobs, getGbpChecklistItems, getGbpChecklistLocations, getGbpPostsSinceAll } from '@/lib/api'

// Meta de postagens por mês, conforme a regra da agência.
const POSTS_TARGET_MONTH = 2
// Etiquetas: categoria principal + adicionais, total de 10.
const CATEGORIES_TARGET = 10

// Itens que a API do Google não expõe ao sistema. Ficam marcados para conferência manual.
const NOT_COLLECTED = [
  'Perfis sociais',
  'Chat com WhatsApp',
  'Coordenadas (geotag)',
  'Serviços ou produtos cadastrados',
]

type PlanResult = {
  posts_needed: number
  mix?: { novidade?: number; oferta?: number; evento?: number }
  priorities?: string[]
  ideas?: { title: string; text: string }[]
}

function monthStartIso() {
  const d = new Date()
  return new Date(d.getFullYear(), d.getMonth(), 1).toISOString()
}

function categoryCount(primary: string | null, additional: unknown) {
  const extra = Array.isArray(additional) ? additional.length : 0
  return (primary ? 1 : 0) + extra
}

export default function GbpPendencias() {
  const locations = useQuery({ queryKey: ['gbp-checklist-locations'], queryFn: getGbpChecklistLocations })
  const items = useQuery({ queryKey: ['gbp-checklist-items'], queryFn: getGbpChecklistItems })
  const since = useMemo(() => monthStartIso(), [])
  const posts = useQuery({ queryKey: ['gbp-posts-month', since], queryFn: () => getGbpPostsSinceAll(since) })

  const rows = useMemo(() => {
    const itemsByLocation = new Map<number, typeof items.data>()
    for (const it of items.data ?? []) {
      const list = itemsByLocation.get(it.gmb_location_id) ?? []
      list.push(it)
      itemsByLocation.set(it.gmb_location_id, list)
    }
    const postsByLocation = new Map<number, number>()
    for (const p of posts.data ?? []) {
      postsByLocation.set(p.gmb_location_id, (postsByLocation.get(p.gmb_location_id) ?? 0) + 1)
    }
    return (locations.data ?? []).map((loc) => {
      const pending = (itemsByLocation.get(loc.id) ?? []).filter((i) => i.level !== 'bom')
      const postsDone = postsByLocation.get(loc.id) ?? 0
      const cats = categoryCount(loc.primary_category, loc.additional_categories)
      return {
        id: loc.id,
        title: loc.title,
        pending,
        postsDone,
        postsMissing: Math.max(0, POSTS_TARGET_MONTH - postsDone),
        cats,
      }
    })
  }, [locations.data, items.data, posts.data])

  const loading = locations.isLoading || items.isLoading || posts.isLoading

  const totals = useMemo(
    () => ({
      pending: rows.reduce((acc, r) => acc + r.pending.length, 0),
      postsMissing: rows.reduce((acc, r) => acc + r.postsMissing, 0),
      catsShort: rows.filter((r) => r.cats < CATEGORIES_TARGET).length,
    }),
    [rows],
  )

  const queryClient = useQueryClient()
  const [planFor, setPlanFor] = useState<number | null>(null)
  const plans = useQuery({
    queryKey: ['gbp-plan-jobs', planFor],
    queryFn: () => getGbpAiJobs(planFor!, 'post_plan'),
    enabled: planFor !== null,
    refetchInterval: (q) => {
      const s = q.state.data?.[0]?.status
      return s === 'pending' || s === 'running' ? 3000 : false
    },
  })
  const latestPlan = plans.data?.[0]
  const plan = useMutation({
    mutationFn: (r: (typeof rows)[number]) =>
      createGbpAiJob(r.id, 'post_plan', {
        target: POSTS_TARGET_MONTH,
        posts_done: r.postsDone,
        posts_missing: r.postsMissing,
        categories: r.cats,
        categories_target: CATEGORIES_TARGET,
        pending: r.pending.map((p) => ({ name: p.name, level: p.level, recommendation: p.recommendation })),
      }),
    onSuccess: (_, r) => {
      setPlanFor(r.id)
      queryClient.invalidateQueries({ queryKey: ['gbp-plan-jobs', r.id] })
    },
  })
  const planTitle = rows.find((r) => r.id === planFor)?.title
  const planResult = latestPlan?.status === 'done' ? (latestPlan.result as PlanResult | null) : null

  return (
    <AppShell title="Pendências por cliente" subtitle="O que falta no perfil de cada cliente gerenciado, e quantas postagens o mês pede">
      <Link to="/gbp" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Google Meu Negócio
      </Link>

      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Summary label="Pendências somadas" value={String(totals.pending)} />
        <Summary label="Postagens que faltam no mês" value={String(totals.postsMissing)} />
        <Summary label="Clientes com menos de 10 etiquetas" value={String(totals.catsShort)} />
      </div>

      {loading && <Skeleton className="h-64 w-full rounded-lg" />}

      {!loading && (
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Cliente</TableHead>
                <TableHead className="text-right">Pendências</TableHead>
                <TableHead className="text-right">Postagens no mês</TableHead>
                <TableHead className="text-right">Etiquetas</TableHead>
                <TableHead className="text-right">Plano</TableHead>
                <TableHead>Principais pendências</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="font-medium">
                    <Link to={`/gbp/${r.id}`} className="hover:underline">{r.title}</Link>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{r.pending.length}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {r.postsDone} de {POSTS_TARGET_MONTH}
                    {r.postsMissing > 0 && <span className="ml-1 text-red-600">(faltam {r.postsMissing})</span>}
                  </TableCell>
                  <TableCell className={`text-right tabular-nums ${r.cats < CATEGORIES_TARGET ? 'text-amber-700' : ''}`}>
                    {r.cats} de {CATEGORIES_TARGET}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button size="sm" variant="outline" onClick={() => plan.mutate(r)} disabled={plan.isPending}>
                      <Sparkles className="size-3.5" aria-hidden /> Planejar com IA
                    </Button>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {r.pending.length === 0 ? (
                      'Nada pendente'
                    ) : (
                      r.pending.slice(0, 4).map((p) => p.name).join(' · ')
                    )}
                  </TableCell>
                </TableRow>
              ))}
              {rows.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="py-10 text-center text-sm text-muted-foreground">
                    Nenhum cliente gerenciado.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      )}

      {planFor !== null && (
        <section aria-label="Plano do mês" className="mt-6 space-y-3 rounded-lg border bg-card p-4">
          <h2 className="text-base font-semibold">Plano do mês · {planTitle}</h2>
          {!latestPlan && <Skeleton className="h-24 w-full" />}
          {latestPlan && (latestPlan.status === 'pending' || latestPlan.status === 'running') && (
            <p className="text-sm text-muted-foreground">A IA está montando o plano…</p>
          )}
          {latestPlan?.status === 'error' && <p role="alert" className="text-sm text-red-600">Falhou: {latestPlan.error}</p>}
          {planResult && (
            <>
              <p className="text-sm">
                <strong>{planResult.posts_needed}</strong> postagens recomendadas este mês
                {' '}({planResult.mix?.novidade ?? 0} novidade, {planResult.mix?.oferta ?? 0} oferta, {planResult.mix?.evento ?? 0} evento).
              </p>
              {(planResult.priorities?.length ?? 0) > 0 && (
                <div>
                  <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Ordem de prioridade</div>
                  <ol className="list-decimal space-y-1 pl-5 text-sm">
                    {(planResult.priorities ?? []).map((p) => <li key={p}>{p}</li>)}
                  </ol>
                </div>
              )}
              {(planResult.ideas?.length ?? 0) > 0 && (
                <div>
                  <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Ideias de postagem</div>
                  <ul className="space-y-2 text-sm">
                    {(planResult.ideas ?? []).map((i) => (
                      <li key={i.title} className="rounded-md border p-3">
                        <div className="font-medium">{i.title}</div>
                        <div className="text-muted-foreground">{i.text}</div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
        </section>
      )}

      <section className="mt-6 rounded-lg border bg-card p-4">
        <h2 className="mb-2 text-sm font-semibold">Conferir manualmente (a API do Google não informa)</h2>
        <ul className="grid gap-1 text-sm text-muted-foreground sm:grid-cols-2">
          {NOT_COLLECTED.map((n) => (
            <li key={n}>• {n}</li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-muted-foreground">
          Essas informações ainda não entram na conta de pendências. Servem de lembrete para conferir no painel do Google de cada cliente.
        </p>
      </section>
    </AppShell>
  )
}

function Summary({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border bg-card p-4">
      <div className="text-2xl font-semibold tabular-nums">{value}</div>
      <div className="text-xs text-muted-foreground">{label}</div>
    </div>
  )
}
