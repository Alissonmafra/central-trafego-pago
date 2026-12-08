import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getGoogleCampaignDaily, getGoogleKeywordDaily } from '@/lib/api'
import { formatMetricValue } from '@/lib/metrics'
import { campaignStatusLabel, matchTypeBadgeClass, matchTypeLabel, qualityComponentLabel } from '@/lib/googleAds/labels'
import { levelForQualityScore, QUALITY_SCORE_LEVEL_LABEL, type QualityScoreLevel } from '@/lib/googleAds/benchmarks'
import { budgetLostShareByCampaign, classifyKeywordStatus, KEYWORD_STATUS_LABEL, type KeywordStatus } from '@/lib/googleAds/diagnosis'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

const QS_LEVEL_CLASS: Record<QualityScoreLevel, string> = {
  muito_bom: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  saudavel: 'border-sky-200 bg-sky-50 text-sky-700',
  atencao: 'border-amber-200 bg-amber-50 text-amber-700',
  critico: 'border-red-200 bg-red-50 text-red-700',
}

const KW_STATUS_CLASS: Record<KeywordStatus, string> = {
  ESCALAR: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  MANTER: 'border-sky-200 bg-sky-50 text-sky-700',
  OBSERVAR: 'border-gray-200 bg-gray-50 text-gray-600',
  REVISAR: 'border-amber-200 bg-amber-50 text-amber-700',
  CANDIDATA_A_PAUSA: 'border-red-200 bg-red-50 text-red-700',
}

interface Agg {
  keyword_id: number
  keyword_text: string
  match_type: string | null
  campaign_id: number
  campaign_name: string
  ad_group_name: string
  ad_group_id: number
  status: string | null
  quality_score: number | null
  creative_quality_score: string | null
  post_click_quality_score: string | null
  search_predicted_ctr: string | null
  spend: number
  impressions: number
  clicks: number
  conversions: number
  conversions_value: number
}

type SortKey = 'spend' | 'clicks' | 'conversions' | 'ctr' | 'best_cpa' | 'worst_cpa'

const SORT_OPTIONS: { key: SortKey; label: string }[] = [
  { key: 'spend', label: 'Maior custo' },
  { key: 'clicks', label: 'Mais cliques' },
  { key: 'conversions', label: 'Mais conversões' },
  { key: 'ctr', label: 'Maior CTR' },
  { key: 'best_cpa', label: 'Melhor CPA' },
  { key: 'worst_cpa', label: 'Pior CPA' },
]

export function GoogleKeywordsTab({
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
    queryKey: ['google-keyword-daily', accountId, start, end],
    queryFn: () => getGoogleKeywordDaily(accountId, start, end),
  })
  const campaignQuery = useQuery({
    queryKey: ['google-campaign-daily', accountId, start, end],
    queryFn: () => getGoogleCampaignDaily(accountId, start, end),
  })
  const budgetLost = useMemo(() => budgetLostShareByCampaign(campaignQuery.data ?? []), [campaignQuery.data])

  // filtro de grupo direto nesta aba — inicializa a partir da seleção feita na aba Grupos de
  // anúncios (clique de linha), mas pode ser trocado aqui sem precisar voltar pra outra aba.
  const [groupFilter, setGroupFilter] = useState<string>('all')
  useEffect(() => {
    setGroupFilter(adGroupId != null ? String(adGroupId) : 'all')
  }, [adGroupId])
  const [sort, setSort] = useState<SortKey>('spend')

  const groupOptions = useMemo(() => {
    const map = new Map<number, string>()
    for (const r of data ?? []) map.set(r.ad_group_id, r.ad_group_name)
    return [...map.entries()].sort((a, b) => a[1].localeCompare(b[1]))
  }, [data])

  const rows = useMemo<Agg[]>(() => {
    const map = new Map<number, Agg>()
    for (const r of data ?? []) {
      if (groupFilter !== 'all' && r.ad_group_id !== Number(groupFilter)) continue
      const cur = map.get(r.keyword_id) ?? {
        keyword_id: r.keyword_id,
        keyword_text: r.keyword_text,
        match_type: r.match_type,
        campaign_id: r.campaign_id,
        campaign_name: r.campaign_name,
        ad_group_name: r.ad_group_name,
        ad_group_id: r.ad_group_id,
        status: r.status,
        quality_score: r.quality_score,
        creative_quality_score: r.creative_quality_score,
        post_click_quality_score: r.post_click_quality_score,
        search_predicted_ctr: r.search_predicted_ctr,
        spend: 0,
        impressions: 0,
        clicks: 0,
        conversions: 0,
        conversions_value: 0,
      }
      cur.spend += Number(r.spend) || 0
      cur.impressions += Number(r.impressions) || 0
      cur.clicks += Number(r.clicks) || 0
      cur.conversions += Number(r.conversions) || 0
      cur.conversions_value += Number(r.conversions_value) || 0
      // quality score é o valor mais recente disponível
      if (r.quality_score != null) cur.quality_score = r.quality_score
      map.set(r.keyword_id, cur)
    }
    const list = [...map.values()]
    switch (sort) {
      case 'clicks':
        return list.sort((a, b) => b.clicks - a.clicks)
      case 'conversions':
        return list.sort((a, b) => b.conversions - a.conversions)
      case 'ctr':
        return list.sort((a, b) => {
          const ctrA = a.impressions > 0 ? a.clicks / a.impressions : -1
          const ctrB = b.impressions > 0 ? b.clicks / b.impressions : -1
          return ctrB - ctrA
        })
      case 'best_cpa':
        return list.filter((k) => k.conversions > 0).sort((a, b) => a.spend / a.conversions - b.spend / b.conversions)
      case 'worst_cpa':
        return list.filter((k) => k.conversions > 0).sort((a, b) => b.spend / b.conversions - a.spend / a.conversions)
      default:
        return list.sort((a, b) => b.spend - a.spend)
    }
  }, [data, groupFilter, sort])

  // CPA médio da conta (só entre keywords com conversão) — referência pra classificar
  // cada keyword por CPA relativo, nunca por um valor fixo arbitrário (seção 22).
  const accountAvgCpa = useMemo(() => {
    const withConv = rows.filter((r) => r.conversions > 0)
    const totalSpend = withConv.reduce((s, r) => s + r.spend, 0)
    const totalConv = withConv.reduce((s, r) => s + r.conversions, 0)
    return totalConv > 0 ? totalSpend / totalConv : null
  }, [rows])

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
          {SORT_OPTIONS.map((o) => (
            <Button key={o.key} size="sm" variant={sort === o.key ? 'default' : 'outline'} onClick={() => setSort(o.key)}>
              {o.label}
            </Button>
          ))}
        </div>
      </div>
      <div className="rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Palavra-chave</TableHead>
            <TableHead>Correspondência</TableHead>
            <TableHead>Campanha</TableHead>
            <TableHead>Grupo</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Classificação</TableHead>
            <TableHead className="text-right">Custo</TableHead>
            <TableHead className="text-right">Conversões</TableHead>
            <TableHead className="text-right">Custo / conv.</TableHead>
            <TableHead className="text-right">Impressões</TableHead>
            <TableHead className="text-right">Cliques</TableHead>
            <TableHead className="text-right">CTR</TableHead>
            <TableHead className="text-right">CPC médio</TableHead>
            <TableHead className="text-right">Taxa de conversão</TableHead>
            <TableHead>Índice de qualidade</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {isLoading &&
            Array.from({ length: 4 }).map((_, i) => (
              <TableRow key={i}>
                <TableCell colSpan={15}>
                  <Skeleton className="h-6 w-full" />
                </TableCell>
              </TableRow>
            ))}
          {!isLoading && rows.length === 0 && (
            <TableRow>
              <TableCell colSpan={15} className="py-10 text-center text-sm text-muted-foreground">
                Sem palavras-chave com dados nesse período.
              </TableCell>
            </TableRow>
          )}
          {!isLoading &&
            rows.map((r) => {
              const ctr = r.impressions > 0 ? (r.clicks / r.impressions) * 100 : null
              const cpc = r.clicks > 0 ? r.spend / r.clicks : null
              const convRate = r.clicks > 0 ? (r.conversions / r.clicks) * 100 : null
              const costPerConv = r.conversions > 0 ? r.spend / r.conversions : null
              const kwStatus = classifyKeywordStatus({
                clicks: r.clicks,
                conversions: r.conversions,
                spend: r.spend,
                costPerConversion: costPerConv,
                accountAvgCostPerConversion: accountAvgCpa,
                campaignBudgetLostShare: budgetLost.get(r.campaign_id) ?? null,
              })
              return (
                <TableRow key={r.keyword_id}>
                  <TableCell className="font-medium">{r.keyword_text}</TableCell>
                  <TableCell>
                    <span
                      className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-medium ${matchTypeBadgeClass(r.match_type)}`}
                    >
                      {matchTypeLabel(r.match_type)}
                    </span>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">{r.campaign_name}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{r.ad_group_name}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{campaignStatusLabel(r.status)}</TableCell>
                  <TableCell>
                    <span
                      className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-medium ${KW_STATUS_CLASS[kwStatus]}`}
                      title={
                        accountAvgCpa != null
                          ? `Comparado ao CPA médio da conta no período (${formatMetricValue(accountAvgCpa, 'currency', currency)})`
                          : 'Amostra insuficiente na conta pra comparar CPA'
                      }
                    >
                      {KEYWORD_STATUS_LABEL[kwStatus]}
                    </span>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{formatMetricValue(r.spend, 'currency', currency)}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatMetricValue(r.conversions, 'decimal')}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatMetricValue(costPerConv, 'currency', currency)}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatMetricValue(r.impressions, 'integer')}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatMetricValue(r.clicks, 'integer')}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatMetricValue(ctr, 'percentage')}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatMetricValue(cpc, 'currency', currency)}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatMetricValue(convRate, 'percentage')}</TableCell>
                  <TableCell className="whitespace-nowrap text-xs">
                    {r.quality_score != null ? (
                      <span
                        className={`inline-flex rounded-full border px-1.5 py-0 font-medium ${QS_LEVEL_CLASS[levelForQualityScore(r.quality_score) ?? 'atencao']}`}
                        title={`${QUALITY_SCORE_LEVEL_LABEL[levelForQualityScore(r.quality_score) ?? 'atencao']} · CTR esperado: ${qualityComponentLabel(r.search_predicted_ctr)} · Relevância: ${qualityComponentLabel(r.creative_quality_score)} · Página: ${qualityComponentLabel(r.post_click_quality_score)}`}
                      >
                        {r.quality_score}/10
                      </span>
                    ) : (
                      '—'
                    )}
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
