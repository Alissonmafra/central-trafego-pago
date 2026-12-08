import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getGoogleAdDaily } from '@/lib/api'
import { formatMetricValue } from '@/lib/metrics'
import { adStrengthBadgeClass, adStrengthLabel, campaignStatusLabel } from '@/lib/googleAds/labels'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { GOOGLE_CAMPAIGN_TAG_CLASS, GOOGLE_CAMPAIGN_TAG_LABEL } from '@/lib/googleAds/campaignTags'
import type { GoogleCampaignTag } from '@/types'

/** Selo somente-leitura — a tag é atribuída na campanha (aba Visão Geral) e só herdada aqui. */
function ReadOnlyTagBadge({ tag }: { tag: GoogleCampaignTag }) {
  if (!tag) return null
  return (
    <span className={`ml-1.5 inline-flex rounded-full border px-1.5 py-0 align-middle text-[10px] font-medium ${GOOGLE_CAMPAIGN_TAG_CLASS[tag]}`}>
      {GOOGLE_CAMPAIGN_TAG_LABEL[tag]}
    </span>
  )
}

interface Agg {
  ad_id: number
  google_ad_id: string
  ad_type: string | null
  status: string | null
  ad_strength: string | null
  campaign_name: string
  ad_group_name: string
  ad_group_id: number
  tag: GoogleCampaignTag
  headlines: { text: string }[] | null
  descriptions: { text: string }[] | null
  final_urls: string[] | null
  path1: string | null
  path2: string | null
  spend: number
  impressions: number
  clicks: number
  conversions: number
  conversions_value: number
}

export function GoogleAdsTab({
  accountId,
  start,
  end,
  currency,
  adGroupId,
  tagFilter = 'all',
}: {
  accountId: number
  start: string
  end: string
  currency?: string
  adGroupId: number | null
  tagFilter?: 'all' | NonNullable<GoogleCampaignTag>
}) {
  const { data, isLoading } = useQuery({
    queryKey: ['google-ad-daily', accountId, start, end],
    queryFn: () => getGoogleAdDaily(accountId, start, end),
  })
  // mesmo limite do nível de grupo de anúncios: só há dado real por tag pra estas 2 colunas.
  const showConvRate = tagFilter === 'search'
  const showEcommerce = tagFilter === 'ecommerce'

  const rows = useMemo<Agg[]>(() => {
    const map = new Map<number, Agg>()
    for (const r of data ?? []) {
      if (adGroupId != null && r.ad_group_id !== adGroupId) continue
      const cur = map.get(r.ad_id) ?? {
        ad_id: r.ad_id,
        google_ad_id: r.google_ad_id,
        ad_type: r.ad_type,
        status: r.status,
        ad_strength: r.ad_strength,
        campaign_name: r.campaign_name,
        ad_group_name: r.ad_group_name,
        ad_group_id: r.ad_group_id,
        tag: r.tag,
        headlines: r.headlines,
        descriptions: r.descriptions,
        final_urls: r.final_urls,
        path1: r.path1,
        path2: r.path2,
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
      map.set(r.ad_id, cur)
    }
    return [...map.values()].sort((a, b) => b.spend - a.spend)
  }, [data, adGroupId])

  return (
    <div className="rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Anúncio</TableHead>
            <TableHead>Campanha</TableHead>
            <TableHead>Grupo</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Força do anúncio</TableHead>
            <TableHead className="text-right">Custo</TableHead>
            <TableHead className="text-right">Conversões</TableHead>
            <TableHead className="text-right">Custo / conv.</TableHead>
            <TableHead className="text-right">Impressões</TableHead>
            <TableHead className="text-right">Cliques</TableHead>
            <TableHead className="text-right">CTR</TableHead>
            <TableHead className="text-right">CPC</TableHead>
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
                <TableCell colSpan={12 + (showConvRate ? 1 : 0) + (showEcommerce ? 2 : 0)}>
                  <Skeleton className="h-6 w-full" />
                </TableCell>
              </TableRow>
            ))}
          {!isLoading && rows.length === 0 && (
            <TableRow>
              <TableCell colSpan={12 + (showConvRate ? 1 : 0) + (showEcommerce ? 2 : 0)} className="py-10 text-center text-sm text-muted-foreground">
                Sem anúncios com dados nesse período.
              </TableCell>
            </TableRow>
          )}
          {!isLoading &&
            rows.map((r) => {
              const ctr = r.impressions > 0 ? (r.clicks / r.impressions) * 100 : null
              const cpc = r.clicks > 0 ? r.spend / r.clicks : null
              const costPerConv = r.conversions > 0 ? r.spend / r.conversions : null
              const convRate = r.clicks > 0 ? (r.conversions / r.clicks) * 100 : null
              const roas = r.conversions_value > 0 && r.spend > 0 ? r.conversions_value / r.spend : null
              const headline = r.headlines?.[0]?.text ?? `Anúncio ${r.google_ad_id}`
              return (
                <Dialog key={r.ad_id}>
                  <TableRow>
                    <TableCell className="max-w-52 truncate font-medium">
                      {r.headlines && r.headlines.length > 0 ? (
                        <DialogTrigger render={<button type="button" className="text-left hover:underline" />}>{headline}</DialogTrigger>
                      ) : (
                        headline
                      )}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {r.campaign_name}
                      <ReadOnlyTagBadge tag={r.tag} />
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">{r.ad_group_name}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{campaignStatusLabel(r.status)}</TableCell>
                    <TableCell>
                      <span
                        className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-medium ${adStrengthBadgeClass(r.ad_strength)}`}
                      >
                        {adStrengthLabel(r.ad_strength)}
                      </span>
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
                  <DialogContent className="max-w-lg">
                    <DialogTitle>Anúncio de pesquisa responsivo</DialogTitle>
                    <div className="space-y-4 text-sm">
                      <div>
                        <p className="mb-1 text-xs font-medium text-muted-foreground">Títulos</p>
                        <ul className="space-y-0.5">
                          {(r.headlines ?? []).map((h, i) => (
                            <li key={i}>{h.text}</li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <p className="mb-1 text-xs font-medium text-muted-foreground">Descrições</p>
                        <ul className="space-y-0.5">
                          {(r.descriptions ?? []).map((d, i) => (
                            <li key={i}>{d.text}</li>
                          ))}
                        </ul>
                      </div>
                      <div className="grid grid-cols-2 gap-3 text-xs text-muted-foreground">
                        <div>
                          <p className="font-medium">URL final</p>
                          <p className="truncate">{r.final_urls?.[0] ?? '—'}</p>
                        </div>
                        <div>
                          <p className="font-medium">Path</p>
                          <p>
                            {r.path1 || '—'}
                            {r.path2 ? ` / ${r.path2}` : ''}
                          </p>
                        </div>
                        <div>
                          <p className="font-medium">Status</p>
                          <p>{campaignStatusLabel(r.status)}</p>
                        </div>
                        <div>
                          <p className="font-medium">Força do anúncio</p>
                          <p>{adStrengthLabel(r.ad_strength)}</p>
                        </div>
                      </div>
                    </div>
                  </DialogContent>
                </Dialog>
              )
            })}
        </TableBody>
      </Table>
    </div>
  )
}
