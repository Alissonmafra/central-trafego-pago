import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getAccountAgeGenderPeriod, getAccountPlatformPositionPeriod } from '@/lib/api'
import { formatMetricValue } from '@/lib/metrics'
import { genderLabel, platformLabel, positionLabel } from '@/lib/breakdownLabels'
import { analyzeBreakdown } from '@/lib/analysis/breakdownAnalysis'
import { Sparkles } from 'lucide-react'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'
import type { AgeGenderRow, PlatformPositionRow } from '@/types'

interface AudienceTabProps {
  accountId: number
  start: string
  end: string
  currency?: string
  resultsLabel?: string
  costPerResultLabel?: string
}

interface AggRow {
  key: string
  label: string
  spend: number
  impressions: number
  clicks: number
  results: number
  engagement: number
}

function aggregate<T>(
  rows: T[],
  keyFn: (r: T) => string,
  labelFn: (r: T) => string,
  get: (r: T) => { spend: number; impressions: number; clicks: number; results: number; engagement?: number },
): AggRow[] {
  const map = new Map<string, AggRow>()
  for (const r of rows) {
    const key = keyFn(r)
    const g = get(r)
    const existing = map.get(key)
    if (existing) {
      existing.spend += g.spend
      existing.impressions += g.impressions
      existing.clicks += g.clicks
      existing.results += g.results
      existing.engagement += g.engagement ?? 0
    } else {
      map.set(key, { key, label: labelFn(r), spend: g.spend, impressions: g.impressions, clicks: g.clicks, results: g.results, engagement: g.engagement ?? 0 })
    }
  }
  return [...map.values()].sort((a, b) => b.spend - a.spend)
}

function BreakdownTable({
  title,
  rows,
  loading,
  currency,
  resultsLabel,
  costPerResultLabel,
}: {
  title: string
  rows: AggRow[]
  loading: boolean
  currency?: string
  resultsLabel: string
  costPerResultLabel: string
}) {
  const total = rows.reduce((s, r) => s + r.spend, 0)
  return (
    <div>
      <h3 className="mb-2 text-sm font-semibold text-muted-foreground">{title}</h3>
      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{title}</TableHead>
              <TableHead className="text-right">Gasto</TableHead>
              <TableHead className="text-right">% do gasto</TableHead>
              <TableHead className="text-right">CTR</TableHead>
              <TableHead className="text-right">{resultsLabel}</TableHead>
              <TableHead className="text-right">{costPerResultLabel}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading &&
              Array.from({ length: 3 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell colSpan={6}>
                    <Skeleton className="h-6 w-full" />
                  </TableCell>
                </TableRow>
              ))}
            {!loading && rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="py-8 text-center text-sm text-muted-foreground">
                  Sem dados nesse período.
                </TableCell>
              </TableRow>
            )}
            {!loading &&
              rows.map((r) => {
                const ctr = r.impressions > 0 ? (r.clicks / r.impressions) * 100 : null
                const costPerResult = r.results > 0 ? r.spend / r.results : null
                const pct = total > 0 ? (r.spend / total) * 100 : 0
                return (
                  <TableRow key={r.key}>
                    <TableCell className="font-medium">{r.label}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMetricValue(r.spend, 'currency', currency)}</TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">{pct.toFixed(1)}%</TableCell>
                    <TableCell className="text-right tabular-nums">{ctr !== null ? ctr.toFixed(2) + '%' : '—'}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMetricValue(r.results, 'decimal')}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMetricValue(costPerResult, 'currency', currency)}</TableCell>
                  </TableRow>
                )
              })}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}

export function AudienceTab({ accountId, start, end, currency, resultsLabel = 'Resultados', costPerResultLabel = 'Custo/resultado' }: AudienceTabProps) {
  const [campaignFilter, setCampaignFilter] = useState('all')

  const ageGenderQuery = useQuery({
    queryKey: ['account-age-gender', accountId, start, end],
    queryFn: () => getAccountAgeGenderPeriod(accountId, start, end),
  })
  const platformPositionQuery = useQuery({
    queryKey: ['account-platform-position', accountId, start, end],
    queryFn: () => getAccountPlatformPositionPeriod(accountId, start, end),
  })

  const campaigns = useMemo(() => {
    const map = new Map<number, string>()
    for (const r of ageGenderQuery.data ?? []) map.set(r.campaign_id, r.campaign_name)
    for (const r of platformPositionQuery.data ?? []) map.set(r.campaign_id, r.campaign_name)
    return [...map.entries()].sort((a, b) => a[1].localeCompare(b[1]))
  }, [ageGenderQuery.data, platformPositionQuery.data])

  const ageGenderRows = useMemo(() => {
    const rows = ageGenderQuery.data ?? []
    return campaignFilter === 'all' ? rows : rows.filter((r) => String(r.campaign_id) === campaignFilter)
  }, [ageGenderQuery.data, campaignFilter])

  const platformPositionRows = useMemo(() => {
    const rows = platformPositionQuery.data ?? []
    return campaignFilter === 'all' ? rows : rows.filter((r) => String(r.campaign_id) === campaignFilter)
  }, [platformPositionQuery.data, campaignFilter])

  const byAge = useMemo(
    () => aggregate<AgeGenderRow>(ageGenderRows, (r) => r.age, (r) => r.age, (r) => r),
    [ageGenderRows],
  )
  const byGender = useMemo(
    () => aggregate<AgeGenderRow>(ageGenderRows, (r) => r.gender, (r) => genderLabel(r.gender), (r) => r),
    [ageGenderRows],
  )
  const byPlatform = useMemo(
    () => aggregate<PlatformPositionRow>(platformPositionRows, (r) => r.publisher_platform, (r) => platformLabel(r.publisher_platform), (r) => r),
    [platformPositionRows],
  )
  const byPosition = useMemo(
    () => aggregate<PlatformPositionRow>(platformPositionRows, (r) => r.platform_position, (r) => positionLabel(r.platform_position), (r) => r),
    [platformPositionRows],
  )

  const loading = ageGenderQuery.isLoading || platformPositionQuery.isLoading

  const highlights = useMemo(() => {
    if (loading) return []
    return [
      analyzeBreakdown('Idade', resultsLabel, byAge),
      analyzeBreakdown('Gênero', resultsLabel, byGender),
      analyzeBreakdown('Plataforma', resultsLabel, byPlatform),
      analyzeBreakdown('Posicionamento', resultsLabel, byPosition),
    ].filter((h): h is NonNullable<typeof h> => h !== null)
  }, [loading, byAge, byGender, byPlatform, byPosition, resultsLabel])

  return (
    <div className="space-y-6">
      {highlights.length > 0 && (
        <div className="rounded-lg border border-indigo-100 bg-indigo-50/30 p-4">
          <div className="mb-2 flex items-center gap-2">
            <Sparkles className="size-4 text-indigo-600" />
            <h3 className="text-sm font-semibold text-indigo-700">Destaques de segmentação</h3>
          </div>
          <ul className="space-y-1 text-xs">
            {highlights.map((h, i) => (
              <li key={i}>• {h.text}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <span className="text-sm font-semibold text-muted-foreground">Campanha</span>
        <Select value={campaignFilter} onValueChange={(v) => setCampaignFilter(v ?? 'all')}>
          <SelectTrigger className="w-72">
            <SelectValue>{(v: string) => (v === 'all' ? 'Todas as campanhas' : campaigns.find(([id]) => String(id) === v)?.[1])}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas as campanhas</SelectItem>
            {campaigns.map(([id, name]) => (
              <SelectItem key={id} value={String(id)}>
                {name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <BreakdownTable title="Idade" rows={byAge} loading={loading} currency={currency} resultsLabel={resultsLabel} costPerResultLabel={costPerResultLabel} />
        <BreakdownTable title="Gênero" rows={byGender} loading={loading} currency={currency} resultsLabel={resultsLabel} costPerResultLabel={costPerResultLabel} />
        <BreakdownTable title="Plataforma" rows={byPlatform} loading={loading} currency={currency} resultsLabel={resultsLabel} costPerResultLabel={costPerResultLabel} />
        <BreakdownTable title="Posicionamento" rows={byPosition} loading={loading} currency={currency} resultsLabel={resultsLabel} costPerResultLabel={costPerResultLabel} />
      </div>
    </div>
  )
}
