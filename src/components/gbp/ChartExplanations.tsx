import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { createGbpAiJob, getGbpAiJobs } from '@/lib/api'
import type { AiJobType } from '@/types'

export type ChartExplanationsMap = Record<string, string>

// Gera as explicações numa chamada só e guarda o resultado; nenhum clique no "Explique" chama a IA de novo.
export function useChartExplanations(locationId: number | null, payload: Record<string, unknown>, jobType: AiJobType = 'review_charts_explain') {
  const queryClient = useQueryClient()
  const jobs = useQuery({
    queryKey: ['gbp-chart-explain-jobs', jobType, locationId],
    queryFn: () => getGbpAiJobs(locationId!, jobType),
    enabled: locationId != null,
    refetchInterval: (q) => {
      const s = q.state.data?.[0]?.status
      return s === 'pending' || s === 'running' ? 3000 : false
    },
  })
  const latest = jobs.data?.[0]
  const explanations = latest?.status === 'done' ? (latest.result as ChartExplanationsMap | null) : null
  const start = useMutation({
    mutationFn: () => createGbpAiJob(locationId!, jobType, payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['gbp-chart-explain-jobs', jobType, locationId] }),
  })
  const busy = latest?.status === 'pending' || latest?.status === 'running' || start.isPending
  return { explanations, busy, hasError: latest?.status === 'error', error: latest?.error, generate: () => start.mutate(), generated: !!explanations }
}

export function ExplainTrigger({ busy, generated, onGenerate }: { busy: boolean; generated: boolean; onGenerate: () => void }) {
  return (
    <Button size="sm" variant="outline" onClick={onGenerate} disabled={busy}>
      <Sparkles className="size-3.5" aria-hidden /> {busy ? 'Gerando explicações…' : generated ? 'Atualizar explicações com IA' : 'Gerar explicações dos gráficos com IA'}
    </Button>
  )
}

function TypedText({ text }: { text: string }) {
  const [shown, setShown] = useState('')
  useEffect(() => {
    setShown('')
    let i = 0
    const id = setInterval(() => {
      i += 2
      setShown(text.slice(0, i))
      if (i >= text.length) clearInterval(id)
    }, 12)
    return () => clearInterval(id)
  }, [text])
  return <p className="text-sm text-muted-foreground">{shown}</p>
}

export function ExplainButton({ chartKey, explanations }: { chartKey: string; explanations: ChartExplanationsMap | null }) {
  const [open, setOpen] = useState(false)
  const text = explanations?.[chartKey]
  if (!text) return null
  return (
    <div className="mt-2">
      <button type="button" className="inline-flex items-center gap-1 text-xs text-primary hover:underline" onClick={() => setOpen((v) => !v)}>
        <Sparkles className="size-3" aria-hidden /> Explique
      </button>
      {open && (
        <div className="mt-1.5 rounded-md bg-muted/50 p-2.5">
          <TypedText text={text} />
        </div>
      )}
    </div>
  )
}
