import { useMemo, useState } from 'react'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { CreativeCard } from '@/components/CreativeCard'
import { RankingHighlight } from '@/components/RankingHighlight'
import { FollowerGrowthCard } from '@/components/FollowerGrowthCard'
import { rankEntities } from '@/lib/analysis/rankingAnalysis'
import { groupCreativesByName, type AggregatedCreative } from '@/lib/aggregate'

type RankKey = 'spend' | 'results' | 'cost_per_result' | 'ctr' | 'hook_rate' | 'hold_rate'

const RANK_OPTIONS: { value: RankKey; label: string }[] = [
  { value: 'spend', label: 'Maior investimento' },
  { value: 'results', label: 'Mais resultados' },
  { value: 'cost_per_result', label: 'Menor custo por resultado' },
  { value: 'ctr', label: 'Maior CTR' },
  { value: 'hook_rate', label: 'Maior Hook Rate' },
  { value: 'hold_rate', label: 'Maior Hold Rate' },
]

export function CreativesTab({
  creatives,
  loading,
  currency,
  metaAccountId,
  accountId,
  start,
  end,
}: {
  creatives: AggregatedCreative[]
  loading: boolean
  currency?: string
  metaAccountId: string
  /** Id interno da conta + período selecionado — usados só pro card de Seguidores (Instagram),
   * que é por conta/perfil, não por criativo. */
  accountId: number
  start: string
  end: string
}) {
  const [rank, setRank] = useState<RankKey>('spend')
  // "Somado por nome": o mesmo anúncio (ex: "AD10 - ...") aparece duplicado em vários conjuntos
  // pra teste/escala — cada cópia é um ad_id próprio na Meta, então por padrão o mesmo criativo
  // fica fragmentado em vários cards. Esse modo soma tudo numa linha só por nome do anúncio.
  const [groupByName, setGroupByName] = useState(false)

  const displayed = useMemo(() => (groupByName ? groupCreativesByName(creatives) : creatives), [creatives, groupByName])

  const conversionCreatives = useMemo(() => displayed.filter((c) => c.channel !== null), [displayed])
  const brandingCreatives = useMemo(() => displayed.filter((c) => c.channel === null), [displayed])
  const rankableOf = (list: AggregatedCreative[]) =>
    list.map((c) => ({ key: c.adId, name: c.name, spend: c.spend, results: c.results, engagement: c.engagement }))
  const conversionRanking = useMemo(
    () => rankEntities(rankableOf(conversionCreatives), { label: 'resultado' }),
    [conversionCreatives],
  )
  const brandingRanking = useMemo(
    () => rankEntities(rankableOf(brandingCreatives), { useEngagement: true, label: 'engajamento' }),
    [brandingCreatives],
  )

  const sortFn = (rank: RankKey) => (a: AggregatedCreative, b: AggregatedCreative) => {
    switch (rank) {
      case 'spend':
        return b.spend - a.spend
      case 'results':
        return b.results - a.results
      case 'cost_per_result':
        return (a.costPerResult ?? Infinity) - (b.costPerResult ?? Infinity)
      case 'ctr':
        return (b.ctr ?? -1) - (a.ctr ?? -1)
      case 'hook_rate':
        return (b.hookRate ?? -1) - (a.hookRate ?? -1)
      case 'hold_rate':
        return (b.holdRate ?? -1) - (a.holdRate ?? -1)
    }
  }

  const sorted = useMemo(() => [...displayed].sort(sortFn(rank)), [displayed, rank])

  // Agrupado por objetivo da campanha — custo por resultado de um criativo de Engajamento é
  // sempre mais barato que um de Leads/Vendas (o "resultado" é outra coisa), então comparar os
  // dois numa lista só distorce o ranking. Cada grupo ordena só entre si (pedido Admin 2026-10-29).
  const byObjective = useMemo(() => {
    const groups: { key: AggregatedCreative['channel']; label: string; items: AggregatedCreative[] }[] = [
      { key: 'vendas', label: 'Vendas', items: [] },
      { key: 'leads', label: 'Leads', items: [] },
      { key: 'whatsapp', label: 'WhatsApp', items: [] },
      { key: null, label: 'Engajamento / outros', items: [] },
    ]
    const byKey = new Map(groups.map((g) => [g.key, g]))
    for (const c of displayed) byKey.get(c.channel)!.items.push(c)
    for (const g of groups) g.items.sort(sortFn(rank))
    return groups.filter((g) => g.items.length > 0)
  }, [displayed, rank])

  return (
    <div>
      <FollowerGrowthCard accountId={accountId} start={start} end={end} currency={currency} />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          {sorted.length} {groupByName ? 'anúncio(s) (somados por nome)' : 'criativo(s)'} com gasto no período. Custo por
          resultado, CPA por tipo de conversão e ROAS detalhados chegam quando o rastreamento de conversões por tipo for
          implementado.
        </p>
        <div className="flex items-center gap-2">
          <div className="inline-flex overflow-hidden rounded-md border text-xs">
            <button
              type="button"
              onClick={() => setGroupByName(false)}
              className={`px-2.5 py-1.5 font-medium transition-colors ${
                !groupByName ? 'bg-foreground text-background' : 'bg-transparent text-muted-foreground hover:bg-muted'
              }`}
            >
              Por anúncio
            </button>
            <button
              type="button"
              onClick={() => setGroupByName(true)}
              title="Soma o mesmo anúncio quando ele está em mais de um conjunto de anúncios"
              className={`border-l px-2.5 py-1.5 font-medium transition-colors ${
                groupByName ? 'bg-foreground text-background' : 'bg-transparent text-muted-foreground hover:bg-muted'
              }`}
            >
              Somado por nome
            </button>
          </div>
          <Select value={rank} onValueChange={(v) => setRank((v ?? 'spend') as RankKey)}>
            <SelectTrigger className="w-56 shrink-0">
              <SelectValue>{(v: RankKey) => RANK_OPTIONS.find((o) => o.value === v)?.label}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {RANK_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <RankingHighlight outcome={conversionRanking} />
      <RankingHighlight outcome={brandingRanking} />

      {loading ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {Array.from({ length: 10 }).map((_, i) => (
            <Skeleton key={i} className="aspect-[3/4] rounded-xl" />
          ))}
        </div>
      ) : sorted.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-20 text-center">
          <p className="text-sm font-medium">Nenhum criativo com gasto nesse período.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {byObjective.map((group) => (
            <div key={group.label}>
              <h3 className="mb-2 text-sm font-semibold text-muted-foreground">
                {group.label} <span className="font-normal">({group.items.length})</span>
              </h3>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {group.items.map((c) => (
                  <CreativeCard key={c.adId} creative={c} currency={currency} metaAccountId={metaAccountId} />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
