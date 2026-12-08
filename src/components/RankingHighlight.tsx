import { Trophy, TrendingDown, TrendingUp } from 'lucide-react'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import type { RankingOutcome, RankableRow } from '@/lib/analysis/rankingAnalysis'

export function RankingHighlight<T extends RankableRow>({ outcome }: { outcome: RankingOutcome<T> }) {
  if (!outcome.bestEfficiency && !outcome.mostVolume && !outcome.insufficientSampleNote) return null

  return (
    <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
      {outcome.bestEfficiency && (
        <Tooltip>
          <TooltipTrigger
            render={
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700" />
            }
          >
            <Trophy className="size-3" /> Melhor: {outcome.bestEfficiency.row.name}
          </TooltipTrigger>
          <TooltipContent side="top">{outcome.bestEfficiency.reason}</TooltipContent>
        </Tooltip>
      )}
      {outcome.mostVolume && outcome.mostVolume.row.key !== outcome.bestEfficiency?.row.key && (
        <Tooltip>
          <TooltipTrigger
            render={
              <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 font-medium text-indigo-700" />
            }
          >
            <TrendingUp className="size-3" /> Maior volume: {outcome.mostVolume.row.name}
          </TooltipTrigger>
          <TooltipContent side="top">{outcome.mostVolume.reason}</TooltipContent>
        </Tooltip>
      )}
      {outcome.worstEfficiency && (
        <Tooltip>
          <TooltipTrigger
            render={
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 font-medium text-amber-700" />
            }
          >
            <TrendingDown className="size-3" /> Pior eficiência: {outcome.worstEfficiency.row.name}
          </TooltipTrigger>
          <TooltipContent side="top">{outcome.worstEfficiency.reason}</TooltipContent>
        </Tooltip>
      )}
      {outcome.insufficientSampleNote && <span className="text-muted-foreground">{outcome.insufficientSampleNote}</span>}
    </div>
  )
}
