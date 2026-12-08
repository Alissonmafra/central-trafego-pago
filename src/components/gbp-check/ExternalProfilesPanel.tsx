import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { createGbpPreAnalysis, getGbpPreAnalyses } from '@/lib/api'

// Perfis externos: analisa um negócio qualquer pelo nome e cidade, com dados públicos do Google.
export function ExternalProfilesPanel() {
  const queryClient = useQueryClient()
  const [text, setText] = useState('')
  const analyses = useQuery({ queryKey: ['gbp-pre-analyses'], queryFn: getGbpPreAnalyses, refetchInterval: (q) => (q.state.data?.some((a) => a.status === 'pending' || a.status === 'running') ? 15_000 : false) })
  const create = useMutation({
    mutationFn: (q: string) => createGbpPreAnalysis(q),
    onSuccess: () => {
      setText('')
      queryClient.invalidateQueries({ queryKey: ['gbp-pre-analyses'] })
    },
  })
  const done = (analyses.data ?? []).filter((a) => a.status === 'done' && a.result)

  return (
    <div className="space-y-6">
      <form
        className="flex flex-wrap items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (text.trim().length >= 3) create.mutate(text.trim())
        }}
      >
        <Input className="max-w-xl" placeholder="Nome do negócio + cidade (ex.: Sushi Lounge Cidade Exemplo MG)" value={text} onChange={(e) => setText(e.target.value)} aria-label="Negócio para analisar" />
        <Button type="submit" disabled={create.isPending || text.trim().length < 3}>Analisar perfil externo</Button>
      </form>
      <p className="text-xs text-muted-foreground">Usa dados públicos do Google. Não traz a conferência manual nem os dados que só o dono do perfil vê.</p>

      {analyses.isLoading && <Skeleton className="h-40 w-full" />}
      {!analyses.isLoading && done.length === 0 && <p className="py-10 text-center text-sm text-muted-foreground">Nenhum perfil externo analisado ainda.</p>}
      <ul className="grid gap-3 sm:grid-cols-2">
        {done.map((a) => (
          <li key={a.id} className="rounded-lg border bg-card p-4 text-sm">
            <div className="font-semibold">{a.result?.name ?? a.query}</div>
            <div className="text-xs text-muted-foreground">{a.result?.address}</div>
            <div className="mt-2 text-xs">Nota {a.result?.rating ?? '—'} · {a.result?.review_count ?? 0} avaliações</div>
            <Link to="/gbp/pre-analise" className="mt-2 inline-block text-xs text-primary hover:underline">Ver análise completa</Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
