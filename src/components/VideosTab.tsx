import { useMemo } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { VideoRetentionChart } from '@/components/VideoRetentionChart'
import { formatMetricValue } from '@/lib/metrics'
import type { AggregatedCreative } from '@/lib/aggregate'

export function VideosTab({
  creatives,
  loading,
  currency,
}: {
  creatives: AggregatedCreative[]
  loading: boolean
  currency?: string
}) {
  const videos = useMemo(
    () => creatives.filter((c) => c.objectType === 'VIDEO' && c.videoPlays > 0).sort((a, b) => b.videoPlays - a.videoPlays),
    [creatives],
  )

  if (loading) {
    return (
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-56 rounded-xl" />
        ))}
      </div>
    )
  }

  if (videos.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-20 text-center">
        <p className="text-sm font-medium">Nenhum vídeo com reprodução nesse período.</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Só entram aqui anúncios em vídeo que tiveram dado de reprodução reportado pela Meta.
        </p>
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
      {videos.map((v) => (
        <Card key={v.adId} className="gap-3 py-4">
          <CardContent className="px-4">
            <div className="mb-3 flex items-start gap-3">
              {v.thumbnailUrl && (
                <img src={v.thumbnailUrl} alt={v.name} className="size-14 shrink-0 rounded-md object-cover" loading="lazy" />
              )}
              <div className="min-w-0">
                <p className="truncate text-sm font-medium" title={v.name}>
                  {v.name}
                </p>
                <p className="truncate text-xs text-muted-foreground">{v.campaignName ?? 'Sem campanha'}</p>
              </div>
            </div>

            <VideoRetentionChart
              impressions={v.impressions}
              videoPlays={v.videoPlays}
              p25={v.videoP25}
              p50={v.videoP50}
              p75={v.videoP75}
              p95={v.videoP95}
              p100={v.videoP100}
              spend={v.spend}
              currency={currency}
            />

            <div className="mt-3 grid grid-cols-3 gap-2 border-t pt-3 text-xs md:grid-cols-5">
              <div>
                <div className="font-semibold tabular-nums">{formatMetricValue(v.videoPlays, 'integer')}</div>
                <div className="text-muted-foreground">Reproduções</div>
              </div>
              <div>
                <div className="font-semibold tabular-nums">{v.hookRate !== null ? v.hookRate.toFixed(1) + '%' : '—'}</div>
                <div className="text-muted-foreground" title="Reprodução do vídeo por no mínimo 3s ÷ impressões">
                  Hook Rate
                </div>
              </div>
              <div>
                <div className="font-semibold tabular-nums">{v.holdRate !== null ? v.holdRate.toFixed(1) + '%' : '—'}</div>
                <div className="text-muted-foreground" title="ThruPlay ÷ reproduções de 3s">
                  Hold Rate
                </div>
              </div>
              <div>
                <div className="font-semibold tabular-nums">
                  {v.retentionRate !== null ? v.retentionRate.toFixed(1) + '%' : '—'}
                </div>
                <div className="text-muted-foreground" title="Reproduções de 100% do vídeo ÷ reproduções de no mínimo 3s">
                  Taxa de retenção
                </div>
              </div>
              <div>
                <div className="font-semibold tabular-nums">
                  {v.avgWatchTimeS !== null ? v.avgWatchTimeS.toFixed(1) + 's' : '—'}
                </div>
                <div className="text-muted-foreground">Tempo médio</div>
              </div>
            </div>
            <div className="mt-2 text-xs text-muted-foreground">
              Gasto: {formatMetricValue(v.spend, 'currency', currency)} · Custo/resultado:{' '}
              {formatMetricValue(v.costPerResult, 'currency', currency)}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
