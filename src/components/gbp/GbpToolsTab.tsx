import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Camera, FileText } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { getGbpSnapshots, saveGbpSnapshot } from '@/lib/api'
import { formatRelativeTime } from '@/lib/period'
import { formatMetricValue } from '@/lib/metrics'

export function GbpToolsTab({ locationId, locationName }: { locationId: number; locationName: string }) {
  const queryClient = useQueryClient()
  const [feedback, setFeedback] = useState<string | null>(null)
  const snapshotsQuery = useQuery({
    queryKey: ['gbp-snapshots', locationId],
    queryFn: () => getGbpSnapshots(locationId),
    enabled: Number.isFinite(locationId),
  })

  const save = useMutation({
    mutationFn: () => saveGbpSnapshot(locationId),
    onSuccess: () => {
      setFeedback('Análise salva no histórico.')
      queryClient.invalidateQueries({ queryKey: ['gbp-snapshots', locationId] })
    },
    onError: () => setFeedback('Não foi possível salvar a análise agora.'),
  })

  const snapshots = snapshotsQuery.data ?? []

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-lg border bg-card p-4">
          <div className="mb-2 flex items-center gap-2 text-sm font-semibold">
            <Camera className="size-4" /> Salvar análise
          </div>
          <p className="mb-3 text-xs text-muted-foreground">
            Grava uma foto da saúde do perfil, avaliações, desempenho dos últimos 30 dias e palavras-chave. Assim você acompanha a evolução
            ao longo do tempo.
          </p>
          <Button size="sm" disabled={save.isPending} onClick={() => save.mutate()}>
            {save.isPending ? 'Salvando…' : 'Salvar análise agora'}
          </Button>
          {feedback && <p className="mt-2 text-xs text-muted-foreground">{feedback}</p>}
        </div>

        <div className="rounded-lg border bg-card p-4">
          <div className="mb-2 flex items-center gap-2 text-sm font-semibold">
            <FileText className="size-4" /> Relatório avançado
          </div>
          <p className="mb-3 text-xs text-muted-foreground">
            Versão para cliente, com saúde do perfil, desempenho, palavras-chave e evolução desde a análise anterior. Use &quot;Imprimir / salvar
            PDF&quot; na tela do relatório.
          </p>
          <Link to={`/gbp/${locationId}/relatorio`} className="text-sm font-medium text-primary hover:underline">
            Abrir relatório de {locationName} →
          </Link>
        </div>
      </div>

      <div>
        <h3 className="mb-2 text-sm font-semibold">Histórico de análises</h3>
        {snapshotsQuery.isLoading && <Skeleton className="h-24 w-full" />}
        {!snapshotsQuery.isLoading && snapshots.length === 0 && (
          <p className="py-6 text-center text-sm text-muted-foreground">Nenhuma análise salva ainda.</p>
        )}
        {snapshots.length > 0 && (
          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Data</TableHead>
                  <TableHead className="text-right">Saúde do perfil</TableHead>
                  <TableHead className="text-right">Avaliações</TableHead>
                  <TableHead className="text-right">Nota média</TableHead>
                  <TableHead className="text-right">Sem resposta</TableHead>
                  <TableHead className="text-right">Visualizações (30d)</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {snapshots.map((s, i) => {
                  const prev = snapshots[i + 1]
                  const scoreDelta = prev && s.profile_score != null && prev.profile_score != null ? Math.round(s.profile_score - prev.profile_score) : null
                  return (
                    <TableRow key={s.id}>
                      <TableCell className="text-xs">
                        {new Date(s.created_at).toLocaleString('pt-BR')} <span className="text-muted-foreground">({formatRelativeTime(s.created_at)})</span>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {s.profile_score != null ? `${Math.round(s.profile_score)}%` : '—'}
                        {scoreDelta != null && scoreDelta !== 0 && (
                          <span className={`ml-1 text-xs ${scoreDelta > 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                            {scoreDelta > 0 ? '+' : ''}
                            {scoreDelta}
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{formatMetricValue(s.reviews.total_reviews, 'integer')}</TableCell>
                      <TableCell className="text-right tabular-nums">{s.reviews.avg_rating != null ? s.reviews.avg_rating.toFixed(2).replace('.', ',') : '—'}</TableCell>
                      <TableCell className="text-right tabular-nums">{s.reviews.unanswered}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatMetricValue(s.metrics_30d.views, 'integer')}</TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </div>
    </div>
  )
}
