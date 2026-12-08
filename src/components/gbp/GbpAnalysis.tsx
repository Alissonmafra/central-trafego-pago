import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { AlertTriangle, CheckCircle2, CircleDashed, MinusCircle } from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'
import { getGbpAnalysisItems, getGbpMediaThumbs } from '@/lib/api'
import type { GbpAnalysisItem, GbpItemLevel, GbpLocation } from '@/types'
import { GbpProfileChanges } from '@/components/gbp/GbpProfileChanges'
import { Gauge } from '@/components/gbp-check/Gauge'

const LEVEL_LABEL: Record<GbpItemLevel, string> = { fraco: 'Fraco', razoavel: 'Razoável', bom: 'Bom', nd: 'Não disponível' }

function levelColor(level: GbpItemLevel) {
  if (level === 'bom') return { text: 'text-emerald-600', bg: 'bg-emerald-500', ring: 'border-emerald-200' }
  if (level === 'razoavel') return { text: 'text-amber-500', bg: 'bg-amber-400', ring: 'border-amber-200' }
  if (level === 'fraco') return { text: 'text-red-500', bg: 'bg-red-500', ring: 'border-red-200' }
  return { text: 'text-gray-400', bg: 'bg-gray-300', ring: 'border-gray-200' }
}

function LevelIcon({ level }: { level: GbpItemLevel }) {
  const c = levelColor(level).text
  if (level === 'bom') return <CheckCircle2 className={`size-5 ${c}`} />
  if (level === 'razoavel') return <AlertTriangle className={`size-5 ${c}`} />
  if (level === 'fraco') return <MinusCircle className={`size-5 ${c}`} />
  return <CircleDashed className={`size-5 ${c}`} />
}

function ItemCard({ item }: { item: GbpAnalysisItem }) {
  const c = levelColor(item.level)
  const segments: { key: GbpItemLevel; w: string }[] = [
    { key: 'fraco', w: 'w-1/3' },
    { key: 'razoavel', w: 'w-1/3' },
    { key: 'bom', w: 'w-1/3' },
  ]
  const fill = item.level === 'bom' ? 100 : item.level === 'razoavel' ? 50 : item.level === 'fraco' ? 0 : null
  return (
    <div className={`rounded-lg border bg-card p-4 ${c.ring}`}>
      <div className="flex items-start gap-3">
        <LevelIcon level={item.level} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm font-semibold">{item.name}</div>
            <div className="text-xs text-muted-foreground">
              <span className={`font-medium ${c.text}`}>{LEVEL_LABEL[item.level]}</span> · {item.value}
            </div>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">{item.description}</p>

          {fill !== null ? (
            <div className="mt-3">
              <div className="flex h-2 w-full overflow-hidden rounded-full bg-muted">
                {segments.map((s) => (
                  <div key={s.key} className={`${s.w} border-r last:border-r-0 bg-muted`}>
                    {s.key === item.level && <div className={`h-full ${c.bg}`} style={{ width: '100%' }} />}
                  </div>
                ))}
              </div>
              <div className="mt-1 flex justify-between text-[10px] text-muted-foreground">
                <span>Fraco</span>
                <span>Razoável</span>
                <span>Bom</span>
              </div>
            </div>
          ) : (
            <div className="mt-2 text-[11px] text-muted-foreground">Dado indisponível pela API do Google.</div>
          )}

          <div className="mt-2 text-[11px] text-muted-foreground">Referência: {item.thresholds}</div>
          {item.level !== 'bom' && item.level !== 'nd' && (
            <div className="mt-2 rounded-md bg-muted/60 p-2 text-xs">
              <span className="font-medium">Como melhorar: </span>
              {item.recommendation}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export function GbpAnalysis({ locationId, location }: { locationId: number; location: GbpLocation }) {
  const itemsQuery = useQuery({ queryKey: ['gbp-analysis-items', locationId], queryFn: () => getGbpAnalysisItems(locationId), enabled: Number.isFinite(locationId) })
  const items = itemsQuery.data ?? []

  const media = useQuery({ queryKey: ['gbp-media-thumbs', locationId], queryFn: () => getGbpMediaThumbs(locationId) })
  const coverUrl = media.data?.find((m) => m.category === 'COVER')?.thumbnail_url ?? null
  const logoUrl = media.data?.find((m) => m.category === 'LOGO' || m.category === 'PROFILE')?.thumbnail_url ?? null

  const { overall, counts, scored } = useMemo(() => {
    const scoredItems = items.filter((i) => i.score !== null)
    const overallScore = scoredItems.length ? scoredItems.reduce((a, i) => a + (i.score ?? 0), 0) / scoredItems.length : 0
    return {
      overall: overallScore,
      scored: scoredItems.length,
      counts: {
        bom: items.filter((i) => i.level === 'bom').length,
        razoavel: items.filter((i) => i.level === 'razoavel' || i.level === 'nd').length,
        fraco: items.filter((i) => i.level === 'fraco').length,
        nd: items.filter((i) => i.level === 'nd').length,
      },
    }
  }, [items])

  if (itemsQuery.isLoading) return <Skeleton className="h-96 w-full" />

  const order: GbpItemLevel[] = ['fraco', 'razoavel', 'bom', 'nd']
  const sorted = [...items].sort((a, b) => order.indexOf(a.level) - order.indexOf(b.level))
  const hours = Array.isArray((location.regular_hours as { periods?: unknown[] } | null)?.periods)
    ? new Set(((location.regular_hours as { periods: { openDay: string }[] }).periods).map((p) => p.openDay)).size
    : 0

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="space-y-6">
        <GbpProfileChanges locationId={locationId} />
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-lg border bg-card p-6">
            <div className="mb-2 text-center text-sm font-semibold">Pontuação geral</div>
            <Gauge score={overall} />
            <p className="mt-3 text-center text-[11px] text-muted-foreground">
              Média dos {scored} critérios (itens sem dado contam como 50%)
            </p>
          </div>
          <div className="rounded-lg border bg-card p-6">
            <div className="mb-3 text-sm font-semibold">Pontuação detalhada</div>
            <div className="space-y-3">
              {(['fraco', 'razoavel', 'bom'] as GbpItemLevel[]).map((lvl) => (
                <div key={lvl} className="flex items-center gap-3 rounded-md border p-3">
                  <div className={`flex size-9 items-center justify-center rounded-full text-sm font-bold text-white ${levelColor(lvl).bg}`}>
                    {counts[lvl]}
                  </div>
                  <div>
                    <div className="text-sm font-medium">{LEVEL_LABEL[lvl]}</div>
                    <div className="text-xs text-muted-foreground">
                      {lvl === 'fraco' ? 'Melhorias de maior impacto' : lvl === 'razoavel' ? 'Pode ser melhorado' : 'Está bem configurado'}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-3">
          {sorted.map((item) => (
            <ItemCard key={item.key} item={item} />
          ))}
          {items.length === 0 && <p className="py-10 text-center text-sm text-muted-foreground">Sem dados de análise para essa localização.</p>}
        </div>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-4 lg:self-start">
        <div className="overflow-hidden rounded-lg border bg-card">
          <div className="relative">
            {coverUrl ? (
              <img src={coverUrl} alt={`Foto de capa de ${location.title}`} className="h-28 w-full object-cover" />
            ) : (
              <div className="flex h-28 items-center justify-center bg-gradient-to-br from-slate-700 to-slate-900 text-xs text-white/70">
                {location.title}
              </div>
            )}
            {logoUrl && (
              <img src={logoUrl} alt={`Logo de ${location.title}`} className="absolute -bottom-6 left-4 size-14 rounded-full border-4 border-card bg-card object-cover" />
            )}
          </div>
          <div className="p-4 pt-9">
            <div className="text-base font-semibold">{location.title}</div>
            <div className="text-xs text-muted-foreground">{location.primary_category ?? 'Sem categoria'}</div>
            <p className="mt-2 line-clamp-4 text-xs text-muted-foreground">{location.description ?? 'Sem descrição'}</p>
          </div>
        </div>
        <div className="space-y-3 rounded-lg border bg-card p-4 text-xs">
          <div>
            <div className="text-muted-foreground">Endereço</div>
            <div className="font-medium">{location.address_lines ?? '—'}</div>
          </div>
          <div>
            <div className="text-muted-foreground">Telefone</div>
            <div className="font-medium">{location.primary_phone ?? '—'}</div>
          </div>
          <div>
            <div className="text-muted-foreground">Site</div>
            <div className="truncate font-medium">{location.website_uri ?? '—'}</div>
          </div>
          <div>
            <div className="text-muted-foreground">Horário</div>
            <div className="font-medium">{hours > 0 ? `${hours} dias com horário` : 'Não informado'}</div>
          </div>
        </div>
      </aside>
    </div>
  )
}
