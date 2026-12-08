import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { AppShell } from '@/components/layout/AppShell'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { ArrowLeft, ChevronDown, Printer } from 'lucide-react'
import { getGbpCheckLocations, getGbpHealthHistory } from '@/lib/api'
import { EvolutionChart } from '@/components/gbp-check/EvolutionChart'
import { LocationPicker } from '@/components/gbp-check/LocationPicker'

type Series = 'completa' | 'manual'

// Evolução da análise (doc 25, §8): nota de saúde ao longo das análises, com a chave Completa/Manual.
export default function GbpMetricasEvolucao() {
  const locations = useQuery({ queryKey: ['gbp-check-locations'], queryFn: getGbpCheckLocations })
  const [clientId, setClientId] = useState<number | null>(null)
  const [series, setSeries] = useState<Series>('completa')
  const id = clientId ?? locations.data?.[0]?.id ?? null
  const history = useQuery({ queryKey: ['gbp-check-history', id], queryFn: () => getGbpHealthHistory(id!), enabled: id !== null && series === 'completa' })
  const checks = [...(history.data ?? [])].sort((a, b) => b.created_at.localeCompare(a.created_at))

  return (
    <AppShell title="Evolução da análise" subtitle="Como a nota de saúde do perfil mudou ao longo do tempo">
      <Link to="/gbp" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Google Meu Negócio
      </Link>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <LocationPicker locations={locations.data ?? []} selectedId={id} onSelect={setClientId} />
          <div className="inline-flex rounded-md border p-0.5 text-xs" role="radiogroup" aria-label="Tipo de análise">
            {([['completa', 'Completa'], ['manual', 'Manual']] as const).map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={series === value}
                onClick={() => setSeries(value)}
                className={`rounded px-3 py-1.5 font-medium ${series === value ? 'bg-foreground text-background' : 'text-muted-foreground hover:bg-muted'}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger render={
            <Button variant="outline" size="sm">
              Ações <ChevronDown className="size-3.5" aria-hidden />
            </Button>
          } />
          <DropdownMenuContent>
            <DropdownMenuItem onClick={() => window.print()}>
              <Printer className="size-3.5" aria-hidden /> Baixar PDF
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {series === 'manual' ? (
        <section className="rounded-lg border bg-card p-6 text-center text-sm text-muted-foreground">
          A Análise Manual ainda não guarda um histórico por data — cada resposta só tem o estado atual, sem versões anteriores. Por isso não
          há uma evolução para mostrar aqui ainda; dá pra ver o estado de hoje em Análise Manual.
        </section>
      ) : (
      <>
      {history.isLoading && <Skeleton className="h-64 w-full" />}
      {!history.isLoading && (
        <div className="space-y-6">
          <section className="rounded-lg border bg-card p-4">
            <EvolutionChart checks={history.data ?? []} />
          </section>
          {checks.length > 0 && (
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 text-left text-xs text-muted-foreground">
                  <tr><th className="px-3 py-2 font-medium">Data</th><th className="px-3 py-2 text-right font-medium">Nota</th><th className="px-3 py-2 font-medium">Faixa</th></tr>
                </thead>
                <tbody>
                  {checks.map((c) => (
                    <tr key={c.id} className="border-t">
                      <td className="px-3 py-2">{new Date(c.created_at).toLocaleString('pt-BR')}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{Math.round(c.score)}</td>
                      <td className="px-3 py-2">{c.band}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
      </>
      )}
    </AppShell>
  )
}
