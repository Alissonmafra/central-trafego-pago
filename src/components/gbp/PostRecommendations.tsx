import { Lightbulb, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAiJob } from '@/hooks/useAiJob'

interface Recommendation {
  title: string
  detail: string
}

// Doc 20 §2 / doc 00-especificacao-telas.md §2.3: "Explicação com IA do que melhorar" — 3 a 5 ações práticas.
export function PostRecommendations({ locationId, payload }: { locationId: number | null; payload: Record<string, unknown> }) {
  const ai = useAiJob()
  const recommendations = (ai.job?.status === 'done' ? (ai.job.result as { recommendations?: Recommendation[] } | null)?.recommendations : null) ?? null

  return (
    <section aria-labelledby="post-ai-title" className="space-y-3 rounded-lg border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="post-ai-title" className="text-sm font-semibold">Recomendações com IA</h2>
        <Button size="sm" variant="outline" disabled={ai.running || locationId === null} onClick={() => locationId !== null && ai.start(locationId, 'post_recommendations', payload)}>
          <Sparkles className={`size-3.5 ${ai.running ? 'animate-pulse' : ''}`} aria-hidden /> {ai.running ? 'Gerando…' : recommendations ? 'Gerar novamente' : 'Gerar recomendações'}
        </Button>
      </div>
      {!recommendations && !ai.running && !ai.error && (
        <p className="text-xs text-muted-foreground">Ações práticas sugeridas pela IA com base nas postagens analisadas: frequência ideal, temas, uso de imagens e ofertas.</p>
      )}
      {ai.error && <p role="alert" className="text-xs text-red-600">{ai.error}</p>}
      {recommendations && recommendations.length > 0 && (
        <ul className="space-y-2">
          {recommendations.map((r, i) => (
            <li key={i} className="flex gap-2.5 rounded-md bg-muted/50 p-3 text-sm">
              <Lightbulb className="mt-0.5 size-4 shrink-0 text-amber-500" aria-hidden />
              <div>
                <p className="font-medium">{r.title}</p>
                <p className="text-muted-foreground">{r.detail}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
