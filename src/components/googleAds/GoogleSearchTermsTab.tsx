import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getGoogleSearchTermDaily } from '@/lib/api'
import { formatMetricValue } from '@/lib/metrics'
import { matchTypeLabel } from '@/lib/googleAds/labels'
import { classifySearchTermStatus, SEARCH_TERM_STATUS_LABEL, type SearchTermStatus } from '@/lib/googleAds/diagnosis'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

const TERM_STATUS_CLASS: Record<SearchTermStatus, string> = {
  OPORTUNIDADE: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  RELEVANTE: 'border-sky-200 bg-sky-50 text-sky-700',
  OBSERVAR: 'border-gray-200 bg-gray-50 text-gray-600',
  POSSIVEL_NEGATIVA: 'border-red-200 bg-red-50 text-red-700',
}
const TERM_STATUS_TOOLTIP: Record<SearchTermStatus, string> = {
  OPORTUNIDADE: 'Este termo apresenta boa eficiência e pode ser avaliado como palavra-chave própria.',
  RELEVANTE: 'Termo com conversão registrada, compatível com a correspondência atual.',
  OBSERVAR: 'Amostra ainda pequena pra concluir algo com confiança.',
  POSSIVEL_NEGATIVA: 'Consumiu gasto relevante sem conversão — avaliar como palavra-chave negativa.',
}

interface Agg {
  key: string
  search_term: string
  campaign_name: string
  ad_group_name: string
  ad_group_id: number
  matched_keyword_text: string | null
  matched_keyword_match_type: string | null
  spend: number
  impressions: number
  clicks: number
  conversions: number
}

type FilterKey = 'all' | 'with_conv' | 'without_conv' | 'spend' | 'clicks' | 'best_cpa' | 'worst_cpa' | 'most_conv'

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: 'all', label: 'Todos' },
  { key: 'with_conv', label: 'Com conversão' },
  { key: 'without_conv', label: 'Sem conversão' },
  { key: 'spend', label: 'Maior gasto' },
  { key: 'clicks', label: 'Mais cliques' },
  { key: 'best_cpa', label: 'Melhor CPA' },
  { key: 'worst_cpa', label: 'Pior CPA' },
  { key: 'most_conv', label: 'Maior conversão' },
]

export function GoogleSearchTermsTab({
  accountId,
  start,
  end,
  currency,
  adGroupId,
}: {
  accountId: number
  start: string
  end: string
  currency?: string
  adGroupId: number | null
}) {
  const { data, isLoading } = useQuery({
    queryKey: ['google-search-term-daily', accountId, start, end],
    queryFn: () => getGoogleSearchTermDaily(accountId, start, end),
  })
  const [filter, setFilter] = useState<FilterKey>('all')

  // mesmo padrão da aba Palavras-chave: inicializa a partir da seleção feita em Grupos de
  // anúncios, mas pode ser trocado direto aqui.
  const [groupFilter, setGroupFilter] = useState<string>('all')
  useEffect(() => {
    setGroupFilter(adGroupId != null ? String(adGroupId) : 'all')
  }, [adGroupId])

  const groupOptions = useMemo(() => {
    const map = new Map<number, string>()
    for (const r of data ?? []) map.set(r.ad_group_id, r.ad_group_name)
    return [...map.entries()].sort((a, b) => a[1].localeCompare(b[1]))
  }, [data])

  const rows = useMemo<Agg[]>(() => {
    const map = new Map<string, Agg>()
    for (const r of data ?? []) {
      if (groupFilter !== 'all' && r.ad_group_id !== Number(groupFilter)) continue
      const key = `${r.ad_group_id}::${r.search_term}::${r.matched_keyword_text ?? ''}`
      const cur = map.get(key) ?? {
        key,
        search_term: r.search_term,
        campaign_name: r.campaign_name,
        ad_group_name: r.ad_group_name,
        ad_group_id: r.ad_group_id,
        matched_keyword_text: r.matched_keyword_text,
        matched_keyword_match_type: r.matched_keyword_match_type,
        spend: 0,
        impressions: 0,
        clicks: 0,
        conversions: 0,
      }
      cur.spend += Number(r.spend) || 0
      cur.impressions += Number(r.impressions) || 0
      cur.clicks += Number(r.clicks) || 0
      cur.conversions += Number(r.conversions) || 0
      map.set(key, cur)
    }
    let list = [...map.values()]
    switch (filter) {
      case 'with_conv':
        list = list.filter((r) => r.conversions > 0)
        break
      case 'without_conv':
        list = list.filter((r) => r.conversions === 0)
        break
      case 'spend':
        list = [...list].sort((a, b) => b.spend - a.spend)
        break
      case 'clicks':
        list = [...list].sort((a, b) => b.clicks - a.clicks)
        break
      case 'best_cpa':
        list = list.filter((r) => r.conversions > 0).sort((a, b) => a.spend / a.conversions - b.spend / b.conversions)
        break
      case 'worst_cpa':
        list = list.filter((r) => r.conversions > 0).sort((a, b) => b.spend / b.conversions - a.spend / a.conversions)
        break
      case 'most_conv':
        list = [...list].sort((a, b) => b.conversions - a.conversions)
        break
      default:
        list = [...list].sort((a, b) => b.spend - a.spend)
    }
    return list
  }, [data, groupFilter, filter])

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Select value={groupFilter} onValueChange={(v) => setGroupFilter(v ?? 'all')}>
          <SelectTrigger className="w-64">
            <SelectValue>
              {(v: string) => (v === 'all' ? 'Todos os grupos' : groupOptions.find(([id]) => String(id) === v)?.[1] ?? 'Grupo selecionado')}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os grupos</SelectItem>
            {groupOptions.map(([id, name]) => (
              <SelectItem key={id} value={String(id)}>
                {name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((f) => (
            <Button key={f.key} size="sm" variant={filter === f.key ? 'default' : 'outline'} onClick={() => setFilter(f.key)}>
              {f.label}
            </Button>
          ))}
        </div>
      </div>

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Termo de pesquisa</TableHead>
              <TableHead>Campanha</TableHead>
              <TableHead>Grupo</TableHead>
              <TableHead>Palavra-chave relacionada</TableHead>
              <TableHead className="text-right">Custo</TableHead>
              <TableHead className="text-right">Conversões</TableHead>
              <TableHead className="text-right">Custo / conv.</TableHead>
              <TableHead className="text-right">Impressões</TableHead>
              <TableHead className="text-right">Cliques</TableHead>
              <TableHead>Sinalização</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading &&
              Array.from({ length: 4 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell colSpan={10}>
                    <Skeleton className="h-6 w-full" />
                  </TableCell>
                </TableRow>
              ))}
            {!isLoading && rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={10} className="py-10 text-center text-sm text-muted-foreground">
                  Sem termos de pesquisa nesse período/filtro.
                </TableCell>
              </TableRow>
            )}
            {!isLoading &&
              rows.map((r) => {
                const costPerConv = r.conversions > 0 ? r.spend / r.conversions : null
                const termStatus = classifySearchTermStatus({
                  clicks: r.clicks,
                  conversions: r.conversions,
                  spend: r.spend,
                  isExactKeywordAlready: r.matched_keyword_match_type === 'EXACT',
                })
                return (
                  <TableRow key={r.key}>
                    <TableCell className="font-medium">{r.search_term}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{r.campaign_name}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{r.ad_group_name}</TableCell>
                    <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                      {r.matched_keyword_text ?? '—'}
                      {r.matched_keyword_match_type ? ` (${matchTypeLabel(r.matched_keyword_match_type)})` : ''}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{formatMetricValue(r.spend, 'currency', currency)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMetricValue(r.conversions, 'decimal')}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMetricValue(costPerConv, 'currency', currency)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMetricValue(r.impressions, 'integer')}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMetricValue(r.clicks, 'integer')}</TableCell>
                    <TableCell className="text-xs">
                      <span
                        className={`inline-flex items-center rounded-full border px-2 py-0.5 font-medium ${TERM_STATUS_CLASS[termStatus]}`}
                        title={TERM_STATUS_TOOLTIP[termStatus]}
                      >
                        {SEARCH_TERM_STATUS_LABEL[termStatus]}
                      </span>
                    </TableCell>
                  </TableRow>
                )
              })}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
