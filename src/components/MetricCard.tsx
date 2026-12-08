import { ArrowDown, ArrowUp, Minus } from 'lucide-react'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'
import { evaluateChange, formatMetricValue, pctChange, type MetricDefinition } from '@/lib/metrics'

interface MetricCardProps {
  definition: MetricDefinition
  value: number | null | undefined
  previousValue?: number | null
  currency?: string
  showComparison?: boolean
}

export function MetricCard({ definition, value, previousValue, currency, showComparison }: MetricCardProps) {
  const delta = showComparison ? pctChange(value, previousValue) : null
  const evaluation = evaluateChange(delta, definition.direction)

  return (
    <Card className="gap-2 py-4">
      <CardHeader className="px-4">
        <Tooltip>
          <TooltipTrigger
            render={
              <span className="w-fit text-xs font-medium text-muted-foreground underline decoration-dotted underline-offset-2" />
            }
          >
            {definition.label}
          </TooltipTrigger>
          <TooltipContent side="top" className="max-w-64">
            {definition.description}
          </TooltipContent>
        </Tooltip>
      </CardHeader>
      <CardContent className="px-4">
        <div className="text-2xl font-semibold tracking-tight">
          {formatMetricValue(value, definition.format, currency)}
        </div>
        {showComparison && (
          <div
            className={cn(
              'mt-1.5 flex items-center gap-1 text-xs font-medium',
              evaluation === 'good' && 'text-emerald-600',
              evaluation === 'bad' && 'text-red-600',
              evaluation === 'neutral' && 'text-muted-foreground',
            )}
          >
            {delta === null ? (
              <span className="text-muted-foreground">sem período anterior</span>
            ) : (
              <>
                {delta > 0.5 ? <ArrowUp className="size-3" /> : delta < -0.5 ? <ArrowDown className="size-3" /> : <Minus className="size-3" />}
                {Math.abs(delta).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%
                <span className="font-normal text-muted-foreground">
                  vs. {formatMetricValue(previousValue, definition.format, currency)} no período anterior
                </span>
              </>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
