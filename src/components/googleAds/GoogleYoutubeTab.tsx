import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Play } from 'lucide-react'
import { getGoogleVideoDaily } from '@/lib/api'
import { formatMetricValue } from '@/lib/metrics'
import { Skeleton } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import type { GoogleVideoDailyRow } from '@/types'

interface VideoAgg {
  ad_id: number
  video_title: string
  youtube_video_id: string | null
  campaign_name: string
  ad_group_name: string
  spend: number
  impressions: number
  clicks: number
  views: number
  conversions: number
  conversions_value: number
  q25: number
  q50: number
  q75: number
  q100: number
  q25Sum: number
  q50Sum: number
  q75Sum: number
  q100Sum: number
  q25Weight: number
}

type SortKey = 'view_rate' | 'cpv' | 'q25' | 'q50' | 'q75' | 'q100' | 'conversions' | 'cpa' | 'roas'

const SORT_OPTIONS: { key: SortKey; label: string }[] = [
  { key: 'view_rate', label: 'Maior View Rate' },
  { key: 'cpv', label: 'Menor CPV' },
  { key: 'q25', label: 'Maior retenção 25%' },
  { key: 'q50', label: 'Maior retenção 50%' },
  { key: 'q75', label: 'Maior retenção 75%' },
  { key: 'q100', label: 'Maior retenção 100%' },
  { key: 'conversions', label: 'Mais conversões' },
  { key: 'cpa', label: 'Menor CPA' },
  { key: 'roas', label: 'Maior ROAS' },
]

function aggregate(rows: GoogleVideoDailyRow[]): VideoAgg[] {
  const map = new Map<number, VideoAgg>()
  for (const r of rows) {
    const cur = map.get(r.ad_id) ?? {
      ad_id: r.ad_id,
      video_title: r.video_title ?? `Vídeo ${r.google_ad_id}`,
      youtube_video_id: r.youtube_video_id,
      campaign_name: r.campaign_name,
      ad_group_name: r.ad_group_name,
      spend: 0,
      impressions: 0,
      clicks: 0,
      views: 0,
      conversions: 0,
      conversions_value: 0,
      q25: 0,
      q50: 0,
      q75: 0,
      q100: 0,
      q25Sum: 0,
      q50Sum: 0,
      q75Sum: 0,
      q100Sum: 0,
      q25Weight: 0,
    }
    cur.spend += Number(r.spend) || 0
    cur.impressions += Number(r.impressions) || 0
    cur.clicks += Number(r.clicks) || 0
    cur.views += Number(r.engagements) || 0
    cur.conversions += Number(r.conversions) || 0
    cur.conversions_value += Number(r.conversions_value) || 0
    const w = Number(r.impressions) || 0
    if (w > 0) {
      cur.q25Sum += (r.video_quartile_p25_rate ?? 0) * w
      cur.q50Sum += (r.video_quartile_p50_rate ?? 0) * w
      cur.q75Sum += (r.video_quartile_p75_rate ?? 0) * w
      cur.q100Sum += (r.video_quartile_p100_rate ?? 0) * w
      cur.q25Weight += w
    }
    map.set(r.ad_id, cur)
  }
  return [...map.values()].map((v) => ({
    ...v,
    q25: v.q25Weight > 0 ? v.q25Sum / v.q25Weight : 0,
    q50: v.q25Weight > 0 ? v.q50Sum / v.q25Weight : 0,
    q75: v.q25Weight > 0 ? v.q75Sum / v.q25Weight : 0,
    q100: v.q25Weight > 0 ? v.q100Sum / v.q25Weight : 0,
  }))
}

function retentionInsight(v: VideoAgg): string | null {
  const drops = [
    { from: 'início', to: '25%', value: 100 - v.q25 },
    { from: '25%', to: '50%', value: v.q25 - v.q50 },
    { from: '50%', to: '75%', value: v.q50 - v.q75 },
    { from: '75%', to: '100%', value: v.q75 - v.q100 },
  ]
  const biggest = [...drops].sort((a, b) => b.value - a.value)[0]
  if (!biggest || biggest.value <= 0) return null
  return `A maior perda de audiência ocorre entre ${biggest.from} e ${biggest.to} do vídeo.`
}

export function GoogleYoutubeTab({ accountId, start, end, currency }: { accountId: number; start: string; end: string; currency?: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ['google-video-daily', accountId, start, end],
    queryFn: () => getGoogleVideoDaily(accountId, start, end),
  })
  const [sort, setSort] = useState<SortKey>('view_rate')

  const videos = useMemo(() => aggregate(data ?? []), [data])

  const sorted = useMemo(() => {
    const list = [...videos]
    switch (sort) {
      case 'view_rate':
        return list.sort((a, b) => (a.impressions > 0 ? b.views / b.impressions - a.views / a.impressions : 0))
      case 'cpv':
        return list.filter((v) => v.views > 0).sort((a, b) => a.spend / a.views - b.spend / b.views)
      case 'q25':
        return list.sort((a, b) => b.q25 - a.q25)
      case 'q50':
        return list.sort((a, b) => b.q50 - a.q50)
      case 'q75':
        return list.sort((a, b) => b.q75 - a.q75)
      case 'q100':
        return list.sort((a, b) => b.q100 - a.q100)
      case 'conversions':
        return list.sort((a, b) => b.conversions - a.conversions)
      case 'cpa':
        return list.filter((v) => v.conversions > 0).sort((a, b) => a.spend / a.conversions - b.spend / b.conversions)
      case 'roas':
        return list.filter((v) => v.conversions_value > 0).sort((a, b) => b.conversions_value / b.spend - a.conversions_value / a.spend)
    }
  }, [videos, sort])

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-64 rounded-xl" />
        ))}
      </div>
    )
  }

  if (videos.length === 0) {
    return <p className="py-12 text-center text-sm text-muted-foreground">Sem campanhas de vídeo/YouTube com dados nesse período.</p>
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-1.5">
        {SORT_OPTIONS.map((s) => (
          <Button key={s.key} size="sm" variant={sort === s.key ? 'default' : 'outline'} onClick={() => setSort(s.key)}>
            {s.label}
          </Button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {sorted.map((v) => {
          const viewRate = v.impressions > 0 ? (v.views / v.impressions) * 100 : null
          const cpv = v.views > 0 ? v.spend / v.views : null
          const insight = retentionInsight(v)
          return (
            <Dialog key={v.ad_id}>
              <div className="overflow-hidden rounded-lg border bg-card">
                <DialogTrigger
                  render={
                    <button
                      type="button"
                      className="group relative block aspect-video w-full bg-muted"
                      disabled={!v.youtube_video_id}
                    />
                  }
                >
                  {v.youtube_video_id ? (
                    <>
                      <img
                        src={`https://img.youtube.com/vi/${v.youtube_video_id}/hqdefault.jpg`}
                        alt={v.video_title}
                        className="size-full object-cover"
                      />
                      <div className="absolute inset-0 flex items-center justify-center bg-black/20 opacity-0 transition-opacity group-hover:opacity-100">
                        <Play className="size-10 fill-white text-white" />
                      </div>
                    </>
                  ) : (
                    <div className="flex size-full items-center justify-center text-xs text-muted-foreground">Prévia não disponível</div>
                  )}
                </DialogTrigger>
                <div className="p-3">
                  <p className="mb-1 truncate text-sm font-medium" title={v.video_title}>
                    {v.video_title}
                  </p>
                  <p className="mb-2 truncate text-xs text-muted-foreground">
                    {v.campaign_name} · {v.ad_group_name}
                  </p>
                  <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                    <span className="text-muted-foreground">Custo</span>
                    <span className="text-right tabular-nums">{formatMetricValue(v.spend, 'currency', currency)}</span>
                    <span className="text-muted-foreground">Views</span>
                    <span className="text-right tabular-nums">{formatMetricValue(v.views, 'integer')}</span>
                    <span className="text-muted-foreground">View Rate</span>
                    <span className="text-right tabular-nums">{formatMetricValue(viewRate, 'percentage')}</span>
                    <span className="text-muted-foreground">CPV</span>
                    <span className="text-right tabular-nums">{formatMetricValue(cpv, 'currency', currency)}</span>
                    <span className="text-muted-foreground">Conversões</span>
                    <span className="text-right tabular-nums">{formatMetricValue(v.conversions, 'decimal')}</span>
                  </div>
                </div>
              </div>

              <DialogContent className="max-w-2xl">
                <DialogTitle className="pr-6">{v.video_title}</DialogTitle>
                <div className="grid gap-4 sm:grid-cols-[1.4fr_1fr]">
                  <div>
                    {v.youtube_video_id ? (
                      <div className="aspect-video overflow-hidden rounded-lg">
                        <iframe
                          className="size-full"
                          src={`https://www.youtube.com/embed/${v.youtube_video_id}`}
                          title={v.video_title}
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                        />
                      </div>
                    ) : (
                      <div className="flex aspect-video items-center justify-center rounded-lg bg-muted text-sm text-muted-foreground">
                        Vídeo não disponível
                      </div>
                    )}
                    <div className="mt-3">
                      <p className="mb-1 text-xs font-medium text-muted-foreground">Retenção</p>
                      <div className="space-y-1">
                        {[
                          { label: '25%', value: v.q25 },
                          { label: '50%', value: v.q50 },
                          { label: '75%', value: v.q75 },
                          { label: '100%', value: v.q100 },
                        ].map((s) => (
                          <div key={s.label} className="flex items-center gap-2 text-xs">
                            <span className="w-10 text-muted-foreground">{s.label}</span>
                            <div className="h-3 flex-1 overflow-hidden rounded bg-muted">
                              <div className="h-full rounded bg-indigo-500" style={{ width: `${Math.min(100, s.value)}%` }} />
                            </div>
                            <span className="w-12 text-right tabular-nums">{s.value.toFixed(0)}%</span>
                          </div>
                        ))}
                      </div>
                      {insight && <p className="mt-2 text-xs text-muted-foreground">{insight}</p>}
                    </div>
                  </div>
                  <div className="space-y-1 text-sm">
                    <MetricRow label="Custo" value={formatMetricValue(v.spend, 'currency', currency)} />
                    <MetricRow label="Impressões" value={formatMetricValue(v.impressions, 'integer')} />
                    <MetricRow label="Views" value={formatMetricValue(v.views, 'integer')} />
                    <MetricRow label="View Rate" value={formatMetricValue(viewRate, 'percentage')} />
                    <MetricRow label="CPV" value={formatMetricValue(cpv, 'currency', currency)} />
                    <MetricRow label="Conversões" value={formatMetricValue(v.conversions, 'decimal')} />
                    <MetricRow
                      label="CPA"
                      value={formatMetricValue(v.conversions > 0 ? v.spend / v.conversions : null, 'currency', currency)}
                    />
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          )
        })}
      </div>
    </div>
  )
}

function MetricRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between border-b py-1.5">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium tabular-nums">{value}</span>
    </div>
  )
}
