import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getGoogleAdDaily, getGoogleAdGroupDaily, getGoogleKeywordDaily } from '@/lib/api'
import { formatMetricValue } from '@/lib/metrics'
import { computeAdCoherence, detectMixedThemeAdGroup } from '@/lib/googleAds/diagnosis'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { Input } from '@/components/ui/input'
import { GOOGLE_CAMPAIGN_TAG_CLASS, GOOGLE_CAMPAIGN_TAG_LABEL } from '@/lib/googleAds/campaignTags'
import { campaignStatusLabel } from '@/lib/googleAds/labels'
import type { GoogleCampaignTag } from '@/types'
import { Search, X } from 'lucide-react'

interface Agg {
  ad_group_id: number
  ad_group_name: string
  campaign_name: string
  status: string | null
  tag: GoogleCampaignTag
  spend: number
  impressions: number
  clicks: number
  conversions: number
  conversions_value: number
  mixedTheme: boolean
  adCoherence: number | null
}

/** Selo somente-leitura — a tag é atribuída na tela "Campanhas" (todas as contas) e só herdada aqui. */
function ReadOnlyTagBadge({ tag }: { tag: GoogleCampaignTag }) {
  if (!tag) return null
  return (
    <span className={`ml-1.5 inline-flex rounded-full border px-1.5 py-0 align-middle text-[10px] font-medium ${GOOGLE_CAMPAIGN_TAG_CLASS[tag]}`}>
      {GOOGLE_CAMPAIGN_TAG_LABEL[tag]}
    </span>
  )
}

// coerência abaixo disso é sinalizada — poucas palavras da keyword aparecem no anúncio
const LOW_COHERENCE_THRESHOLD = 25

export function GoogleAdGroupsTab({
  accountId,
  start,
  end,
  currency,
  selectedAdGroupId,
  onSelectAdGroup,
  tagFilter = 'all',
}: {
  accountId: number
  start: string
  end: string
  currency?: string
  selectedAdGroupId: number | null
  onSelectAdGroup: (id: number | null) => void
  tagFilter?: 'all' | NonNullable<GoogleCampaignTag>
}) {
  // participação de impressão e métricas de vídeo só existem no nível de campanha — não
  // dá pra reproduzir aqui sem inventar dado. As únicas colunas extras que fazem sentido
  // por tag neste nível, com dado real disponível, são estas duas.
  const showConvRate = tagFilter === 'search'
  const showEcommerce = tagFilter === 'ecommerce'
  const [search, setSearch] = useState('')
  const { data, isLoading } = useQuery({
    queryKey: ['google-ad-group-daily', accountId, start, end],
    queryFn: () => getGoogleAdGroupDaily(accountId, start, end),
  })
  // cache compartilhado com as abas Palavras-chave e Anúncios — usado só pra estrutura
  // temática (seção 28) e coerência keyword→anúncio (seção 31), não pra métrica.
  const keywordQ = useQuery({ queryKey: ['google-keyword-daily', accountId, start, end], queryFn: () => getGoogleKeywordDaily(accountId, start, end) })
  const adQ = useQuery({ queryKey: ['google-ad-daily', accountId, start, end], queryFn: () => getGoogleAdDaily(accountId, start, end) })

  const rows = useMemo<Agg[]>(() => {
    const map = new Map<number, Omit<Agg, 'mixedTheme' | 'adCoherence'>>()
    for (const r of data ?? []) {
      const cur = map.get(r.ad_group_id) ?? {
        ad_group_id: r.ad_group_id,
        ad_group_name: r.ad_group_name,
        campaign_name: r.campaign_name,
        status: r.status,
        tag: r.tag,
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
      map.set(r.ad_group_id, cur)
    }

    const keywordsByGroup = new Map<number, string[]>()
    for (const k of keywordQ.data ?? []) {
      const list = keywordsByGroup.get(k.ad_group_id) ?? []
      list.push(k.keyword_text)
      keywordsByGroup.set(k.ad_group_id, list)
    }
    const adTextsByGroup = new Map<number, string[]>()
    for (const a of adQ.data ?? []) {
      const texts = [...(a.headlines ?? []).map((h) => h.text), ...(a.descriptions ?? []).map((d) => d.text)]
      const list = adTextsByGroup.get(a.ad_group_id) ?? []
      list.push(...texts)
      adTextsByGroup.set(a.ad_group_id, list)
    }

    return [...map.values()]
      .map((c) => {
        const kwTexts = [...new Set(keywordsByGroup.get(c.ad_group_id) ?? [])]
        const adTexts = [...new Set(adTextsByGroup.get(c.ad_group_id) ?? [])]
        return {
          ...c,
          mixedTheme: detectMixedThemeAdGroup(kwTexts),
          adCoherence: computeAdCoherence(kwTexts, adTexts),
        }
      })
      .sort((a, b) => b.spend - a.spend)
  }, [data, keywordQ.data, adQ.data])

  const filteredRows = search.trim()
    ? rows.filter((r) => {
        const q = search.trim().toLowerCase()
        return r.ad_group_name.toLowerCase().includes(q) || r.campaign_name.toLowerCase().includes(q)
      })
    : rows

  return (
    <div>
      <div className="relative mb-3 w-72">
        <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
        <Input
          placeholder="Buscar grupo ou campanha..."
          className="pl-8"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>
      {selectedAdGroupId != null && (
        <button
          onClick={() => onSelectAdGroup(null)}
          className="mb-3 inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700"
        >
          Filtrando por grupo selecionado <X className="size-3" />
        </button>
      )}
      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Grupo de anúncios</TableHead>
              <TableHead>Campanha</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Estrutura</TableHead>
              <TableHead className="text-right">Custo</TableHead>
              <TableHead className="text-right">Conversões</TableHead>
              <TableHead className="text-right">Custo / conv.</TableHead>
              <TableHead className="text-right">Impressões</TableHead>
              <TableHead className="text-right">Cliques</TableHead>
              <TableHead className="text-right">CTR</TableHead>
              <TableHead className="text-right">CPC médio</TableHead>
              {showConvRate && <TableHead className="text-right">Taxa de conv. (cliques)</TableHead>}
              {showEcommerce && (
                <>
                  <TableHead className="text-right">Valor de conversão</TableHead>
                  <TableHead className="text-right">ROAS</TableHead>
                </>
              )}
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading &&
              Array.from({ length: 4 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell colSpan={11 + (showConvRate ? 1 : 0) + (showEcommerce ? 2 : 0)}>
                    <Skeleton className="h-6 w-full" />
                  </TableCell>
                </TableRow>
              ))}
            {!isLoading && filteredRows.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={11 + (showConvRate ? 1 : 0) + (showEcommerce ? 2 : 0)}
                  className="py-10 text-center text-sm text-muted-foreground"
                >
                  {search.trim() ? 'Nenhum grupo encontrado para essa busca.' : 'Sem grupos de anúncios com dados nesse período.'}
                </TableCell>
              </TableRow>
            )}
            {!isLoading &&
              filteredRows.map((r) => {
                const ctr = r.impressions > 0 ? (r.clicks / r.impressions) * 100 : null
                const cpc = r.clicks > 0 ? r.spend / r.clicks : null
                const costPerConv = r.conversions > 0 ? r.spend / r.conversions : null
                const convRate = r.clicks > 0 ? (r.conversions / r.clicks) * 100 : null
                const roas = r.conversions_value > 0 && r.spend > 0 ? r.conversions_value / r.spend : null
                const isSelected = selectedAdGroupId === r.ad_group_id
                return (
                  <TableRow
                    key={r.ad_group_id}
                    className={`cursor-pointer ${isSelected ? 'bg-indigo-50/60' : ''}`}
                    onClick={() => onSelectAdGroup(isSelected ? null : r.ad_group_id)}
                  >
                    <TableCell className="font-medium">
                      {r.ad_group_name}
                      <ReadOnlyTagBadge tag={r.tag} />
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">{r.campaign_name}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{campaignStatusLabel(r.status)}</TableCell>
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      {r.mixedTheme && (
                        <Tooltip>
                          <TooltipTrigger
                            render={
                              <span className="mr-1 inline-flex cursor-default rounded-full border border-amber-200 bg-amber-50 px-1.5 py-0 text-[10px] font-medium text-amber-700" />
                            }
                          >
                            Temas dispersos
                          </TooltipTrigger>
                          <TooltipContent side="top" className="max-w-64">
                            O grupo reúne palavras-chave com pouca sobreposição de vocabulário — pode reunir intenções
                            diferentes. Avaliar segmentação temática pra melhorar alinhamento entre palavra-chave, anúncio
                            e página de destino.
                          </TooltipContent>
                        </Tooltip>
                      )}
                      {r.adCoherence != null && r.adCoherence < LOW_COHERENCE_THRESHOLD && (
                        <Tooltip>
                          <TooltipTrigger
                            render={
                              <span className="inline-flex cursor-default rounded-full border border-red-200 bg-red-50 px-1.5 py-0 text-[10px] font-medium text-red-700" />
                            }
                          >
                            Baixa coerência c/ anúncio
                          </TooltipTrigger>
                          <TooltipContent side="top" className="max-w-64">
                            Só {r.adCoherence.toFixed(0)}% das palavras das keywords deste grupo aparecem nos anúncios —
                            avaliar se o anúncio reflete bem o que foi pesquisado.
                          </TooltipContent>
                        </Tooltip>
                      )}
                      {!r.mixedTheme && (r.adCoherence == null || r.adCoherence >= LOW_COHERENCE_THRESHOLD) && (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{formatMetricValue(r.spend, 'currency', currency)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMetricValue(r.conversions, 'decimal')}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMetricValue(costPerConv, 'currency', currency)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMetricValue(r.impressions, 'integer')}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMetricValue(r.clicks, 'integer')}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMetricValue(ctr, 'percentage')}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMetricValue(cpc, 'currency', currency)}</TableCell>
                    {showConvRate && <TableCell className="text-right tabular-nums">{formatMetricValue(convRate, 'percentage')}</TableCell>}
                    {showEcommerce && (
                      <>
                        <TableCell className="text-right tabular-nums">
                          {r.conversions_value > 0 ? formatMetricValue(r.conversions_value, 'currency', currency) : '—'}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">{roas != null ? formatMetricValue(roas, 'decimal') : '—'}</TableCell>
                      </>
                    )}
                  </TableRow>
                )
              })}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
