import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import { AppShell } from '@/components/layout/AppShell'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { getGbpPortfolio, setGmbLocationManaged } from '@/lib/api'
import { formatRelativeTime } from '@/lib/period'
import { BAND_LABEL, bandFromScore } from '@/components/gbp-check/bands'

export default function GbpManagedLocations() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const portfolio = useQuery({ queryKey: ['gbp-portfolio'], queryFn: getGbpPortfolio })
  const remove = useMutation({
    mutationFn: (id: number) => setGmbLocationManaged(id, false),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['gbp-portfolio'] })
      queryClient.invalidateQueries({ queryKey: ['gbp-profile-health'] })
      queryClient.invalidateQueries({ queryKey: ['gbp-check-locations'] })
      queryClient.invalidateQueries({ queryKey: ['gmb-removed-locations'] })
    },
  })
  const rows = (portfolio.data ?? []).filter((r) => r.is_managed)

  return (
    <AppShell title="Gestão de locais" subtitle="Locais acompanhados pela agência, com pendências e alterações">
      <Link to="/gbp-check" className="mb-3 inline-block text-sm text-muted-foreground hover:text-foreground">← GBP Check</Link>

      {portfolio.isLoading && <Skeleton className="h-48 w-full rounded-lg" />}
      {portfolio.isError && <p role="alert" className="text-sm text-red-600">Não foi possível carregar os locais.</p>}

      {!portfolio.isLoading && rows.length === 0 && (
        <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed p-10 text-center">
          <p className="text-sm font-medium">Nenhum local em gestão</p>
          <p className="max-w-md text-xs text-muted-foreground">
            Locais sincronizados entram em gestão automaticamente. Para incluir um local removido, use Google Meu Negócio → Localizações → "Mostrar removidas" → "Reativar".
          </p>
        </div>
      )}

      <div className="grid gap-3 md:grid-cols-2">
        {rows.map((r) => {
          const band = r.score !== null ? bandFromScore(r.score) : null
          const pendencias: string[] = []
          if ((r.unanswered ?? 0) > 0) pendencias.push(`${r.unanswered} avaliação(ões) sem resposta`)
          if (r.days_since_post !== null && r.days_since_post > 30) pendencias.push(`${r.days_since_post} dias sem postagem`)
          if (r.pending_changes > 0) pendencias.push(`${r.pending_changes} alteração(ões) não reconhecida(s)`)
          return (
            <div key={r.gmb_location_id} className="rounded-lg border bg-card p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="truncate font-medium">{r.title}</div>
                  <div className="text-xs text-muted-foreground">{r.locality ?? 'Sem cidade'}</div>
                </div>
                <div className="text-right">
                  <div className="text-xl font-semibold tabular-nums">{r.score !== null ? Math.round(r.score) : '—'}</div>
                  <div className="text-[11px] text-muted-foreground">
                    {band ? `${BAND_LABEL[band]}` : 'Sem análise'}
                    {r.delta !== null && r.delta !== 0 && (
                      <span className={r.delta < 0 ? ' text-red-600' : ' text-emerald-600'}>
                        {' '}({r.delta > 0 ? '+' : ''}{Math.round(r.delta)})
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <div className="mt-2 text-xs text-muted-foreground">
                {r.checked_at ? `Última análise ${formatRelativeTime(r.checked_at)}` : 'Ainda não analisado'}
              </div>
              <ul className="mt-2 space-y-1 text-xs">
                {pendencias.length === 0 && <li className="text-emerald-700 dark:text-emerald-400">Sem pendências.</li>}
                {pendencias.map((p) => (
                  <li key={p} className="text-amber-700 dark:text-amber-400">• {p}</li>
                ))}
              </ul>
              <div className="mt-3 flex gap-2">
                <Button size="sm" variant="outline" onClick={() => navigate(`/gbp-check?loc=${r.gmb_location_id}`)}>Abrir análise</Button>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={remove.isPending}
                  onClick={() => {
                    if (window.confirm(`Remover "${r.title}" da gestão? A sincronização deixa de atualizar este local. Para voltar, use Localizações → Mostrar removidas.`)) remove.mutate(r.gmb_location_id)
                  }}
                >
                  Remover da gestão
                </Button>
              </div>
            </div>
          )
        })}
      </div>
    </AppShell>
  )
}
