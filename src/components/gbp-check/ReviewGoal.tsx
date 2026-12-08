import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getGbpReviewSummaries } from '@/lib/api'
import { fiveStarsNeeded } from '@/lib/gbp/review-goal'

// Simulador: quantas avaliações de 5 estrelas faltam para o local chegar à meta de nota.
export function ReviewGoal({ locationId, external }: { locationId: number; external?: { avgRating: number | null; totalReviews: number } }) {
  const summaries = useQuery({ queryKey: ['gbp-review-summaries'], queryFn: getGbpReviewSummaries, enabled: !external })
  const externalAvg = external?.avgRating ?? null
  const externalTotal = external?.totalReviews ?? 0
  const row = useMemo(
    () => (external ? { avg_rating: externalAvg, total_reviews: externalTotal } : (summaries.data ?? []).find((r) => r.gmb_location_id === locationId)),
    [external, externalAvg, externalTotal, summaries.data, locationId],
  )
  const [goalText, setGoalText] = useState('4,8')

  const goal = Number(goalText.replace(',', '.'))
  const result = useMemo(() => {
    if (!Number.isFinite(goal) || goal <= 0) return null
    return fiveStarsNeeded(row?.avg_rating ?? null, row?.total_reviews ?? 0, goal)
  }, [row, goal])

  return (
    <section aria-labelledby="goal-title" className="rounded-lg border bg-card p-4 sm:p-5">
      <h2 id="goal-title" className="mb-2 text-sm font-semibold">Quantas avaliações faltam?</h2>
      <label className="mb-3 flex items-center gap-2 text-sm">
        <span className="text-muted-foreground">Meta de nota</span>
        <input
          inputMode="decimal"
          className="h-8 w-20 rounded-md border bg-background px-2 text-right tabular-nums"
          value={goalText}
          onChange={(e) => setGoalText(e.target.value)}
          aria-label="Meta de nota"
        />
      </label>
      {!external && summaries.isLoading && <p className="text-sm text-muted-foreground">Carregando avaliações…</p>}
      {result?.kind === 'no-reviews' && <p className="text-sm text-muted-foreground">Ainda não há avaliações para calcular.</p>}
      {result?.kind === 'reached' && <p className="text-sm text-emerald-700">A média atual já está na meta.</p>}
      {result?.kind === 'impossible' && <p className="text-sm text-muted-foreground">Uma meta de 5 ou mais não é possível só com novas avaliações de 5 estrelas.</p>}
      {result?.kind === 'needed' && (
        <p className="text-sm">
          Faltam <strong className="tabular-nums">{result.count}</strong> avaliações de 5 estrelas para a média chegar a{' '}
          {goal.toString().replace('.', ',')}.
        </p>
      )}
      {result === null && goalText.trim() !== '' && <p className="text-sm text-red-600">Informe uma meta válida, por exemplo 4,8.</p>}
    </section>
  )
}
