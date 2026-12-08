import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { createGbpTrendJob, getGbpTrendJobs } from '@/lib/api'

// Teto mensal de gasto com o Google Trends (DataForSEO), aprovado pela agência.
const TRENDS_MONTHLY_CAP_USD = 5

// Interesse de busca: média de 0 a 100 de cada termo nos últimos 12 meses, no Brasil.
export function TrendsPanel() {
  const queryClient = useQueryClient()
  const jobs = useQuery({ queryKey: ['gbp-trend-jobs'], queryFn: getGbpTrendJobs, refetchInterval: 15_000 })
  const [text, setText] = useState('')
  const [error, setError] = useState<string | null>(null)

  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime()
  const spent = (jobs.data ?? []).filter((j) => new Date(j.requested_at).getTime() >= monthStart).reduce((a, j) => a + Number(j.cost_usd || 0), 0)

  const create = useMutation({
    mutationFn: () => {
      const terms = text.split(',').map((t) => t.trim()).filter(Boolean)
      if (terms.length === 0) throw new Error('Informe pelo menos um termo.')
      if (terms.length > 5) throw new Error('Use no máximo 5 termos por consulta.')
      if (spent >= TRENDS_MONTHLY_CAP_USD) throw new Error('O teto mensal de consultas de interesse foi atingido.')
      return createGbpTrendJob(terms)
    },
    onMutate: () => setError(null),
    onSuccess: () => {
      setText('')
      queryClient.invalidateQueries({ queryKey: ['gbp-trend-jobs'] })
    },
    onError: (e: Error) => setError(e.message),
  })

  return (
    <section aria-labelledby="trends-title" className="space-y-3 rounded-lg border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="trends-title" className="text-sm font-semibold">Interesse de busca no Brasil</h2>
        <span className="text-xs text-muted-foreground">Gasto no mês: <strong className="tabular-nums">US$ {spent.toFixed(3).replace('.', ',')}</strong> de US$ {TRENDS_MONTHLY_CAP_USD}</span>
      </div>
      <form
        className="flex flex-wrap items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          create.mutate()
        }}
      >
        <Input className="max-w-xl" placeholder="Até 5 termos, separados por vírgula (ex.: padaria, hotel, ótica)" value={text} onChange={(e) => setText(e.target.value)} aria-label="Termos para consultar" />
        <Button type="submit" size="sm" disabled={create.isPending}>Consultar interesse</Button>
      </form>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      {(jobs.data ?? []).length === 0 && !jobs.isLoading && <p className="text-xs text-muted-foreground">Nenhuma consulta ainda.</p>}
      <ul className="space-y-2 text-sm">
        {(jobs.data ?? []).slice(0, 6).map((j) => (
          <li key={j.id} className="rounded-md border p-3">
            <div className="text-xs text-muted-foreground">{j.keywords.join(', ')} · {new Date(j.requested_at).toLocaleDateString('pt-BR')}</div>
            {j.status === 'done' && j.result && (
              <div className="mt-1 flex flex-wrap gap-3">
                {j.result.averages.map((a) => (
                  <span key={a.keyword} className="tabular-nums"><strong>{a.average ?? '—'}</strong> <span className="text-muted-foreground">{a.keyword}</span></span>
                ))}
              </div>
            )}
            {(j.status === 'pending' || j.status === 'running') && <div className="mt-1 text-muted-foreground">Consultando…</div>}
            {j.status === 'error' && <div className="mt-1 text-red-600">Falhou: {j.error}</div>}
          </li>
        ))}
      </ul>
    </section>
  )
}
