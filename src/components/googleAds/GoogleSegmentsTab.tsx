import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  getGoogleAgeDaily,
  getGoogleAudienceDaily,
  getGoogleDeviceDaily,
  getGoogleGenderDaily,
  getGoogleGeoDaily,
  getGoogleIncomeDaily,
} from '@/lib/api'
import { formatMetricValue } from '@/lib/metrics'
import { ageRangeLabel, deviceLabel, genderLabel, incomeRangeLabel } from '@/lib/googleAds/labels'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'
import type {
  GoogleAgeDailyRow,
  GoogleAudienceDailyRow,
  GoogleDeviceDailyRow,
  GoogleGenderDailyRow,
  GoogleGeoDailyRow,
  GoogleIncomeDailyRow,
} from '@/types'

type Dimension = 'device' | 'location' | 'age' | 'gender' | 'income' | 'audience'

const DIMENSIONS: { key: Dimension; label: string }[] = [
  { key: 'device', label: 'Dispositivos' },
  { key: 'location', label: 'Localização' },
  { key: 'age', label: 'Idade' },
  { key: 'gender', label: 'Gênero' },
  { key: 'income', label: 'Renda familiar' },
  { key: 'audience', label: 'Públicos' },
]

interface Row {
  key: string
  label: string
  sub?: string
  spend: number
  impressions: number
  clicks: number
  conversions: number
  conversions_value: number
  // só preenchido pra dimensão "audience" — modos de observação vistos entre as
  // campanhas que usam esse segmento, pra sinalizar quando o segmento aparece
  // misturado entre Observação e Segmentação em campanhas diferentes.
  observationModes?: Set<string>
}

function aggregate<T>(
  rows: T[],
  keyFn: (r: T) => string,
  labelFn: (r: T) => string,
  subFn: (r: T) => string | undefined,
  metricsFn: (r: T) => { spend: number; impressions: number; clicks: number; conversions: number | null; conversions_value: number | null },
  observationModeFn?: (r: T) => string | null,
): Row[] {
  const map = new Map<string, Row>()
  for (const r of rows) {
    const key = keyFn(r)
    const cur = map.get(key) ?? { key, label: labelFn(r), sub: subFn(r), spend: 0, impressions: 0, clicks: 0, conversions: 0, conversions_value: 0, observationModes: new Set<string>() }
    const m = metricsFn(r)
    cur.spend += Number(m.spend) || 0
    cur.impressions += Number(m.impressions) || 0
    cur.clicks += Number(m.clicks) || 0
    cur.conversions += Number(m.conversions) || 0
    cur.conversions_value += Number(m.conversions_value) || 0
    const mode = observationModeFn?.(r)
    if (mode) cur.observationModes!.add(mode)
    map.set(key, cur)
  }
  return [...map.values()].sort((a, b) => b.spend - a.spend)
}

/** Achado de destaque só quando há volume mínimo — nunca conclui com amostra pequena (seção 85). */
function highlight(rows: Row[], totalConversions: number, currency?: string): string | null {
  const withConv = rows.filter((r) => r.conversions > 0 && r.clicks >= 10)
  if (withConv.length < 2 || totalConversions < 5) return null
  const best = [...withConv].sort((a, b) => a.spend / a.conversions - b.spend / b.conversions)[0]
  const share = totalConversions > 0 ? (best.conversions / totalConversions) * 100 : 0
  if (share < 15) return null
  return `${best.label}${best.sub ? ` (${best.sub})` : ''} responde por ${share.toFixed(0)}% das conversões, com CPA de ${formatMetricValue(best.spend / best.conversions, 'currency', currency)}.`
}

export function GoogleSegmentsTab({ accountId, start, end, currency }: { accountId: number; start: string; end: string; currency?: string }) {
  const [dimension, setDimension] = useState<Dimension>('device')

  const deviceQuery = useQuery({ queryKey: ['gads-device', accountId, start, end], queryFn: () => getGoogleDeviceDaily(accountId, start, end), enabled: dimension === 'device' })
  const geoQuery = useQuery({ queryKey: ['gads-geo', accountId, start, end], queryFn: () => getGoogleGeoDaily(accountId, start, end), enabled: dimension === 'location' })
  const ageQuery = useQuery({ queryKey: ['gads-age', accountId, start, end], queryFn: () => getGoogleAgeDaily(accountId, start, end), enabled: dimension === 'age' })
  const genderQuery = useQuery({ queryKey: ['gads-gender', accountId, start, end], queryFn: () => getGoogleGenderDaily(accountId, start, end), enabled: dimension === 'gender' })
  const incomeQuery = useQuery({ queryKey: ['gads-income', accountId, start, end], queryFn: () => getGoogleIncomeDaily(accountId, start, end), enabled: dimension === 'income' })
  const audienceQuery = useQuery({ queryKey: ['gads-audience', accountId, start, end], queryFn: () => getGoogleAudienceDaily(accountId, start, end), enabled: dimension === 'audience' })

  const isLoading =
    (dimension === 'device' && deviceQuery.isLoading) ||
    (dimension === 'location' && geoQuery.isLoading) ||
    (dimension === 'age' && ageQuery.isLoading) ||
    (dimension === 'gender' && genderQuery.isLoading) ||
    (dimension === 'income' && incomeQuery.isLoading) ||
    (dimension === 'audience' && audienceQuery.isLoading)

  const rows = useMemo<Row[]>(() => {
    switch (dimension) {
      case 'device':
        return aggregate<GoogleDeviceDailyRow>(
          deviceQuery.data ?? [],
          (r) => r.device,
          (r) => deviceLabel(r.device),
          () => undefined,
          (r) => r,
        )
      case 'location':
        return aggregate<GoogleGeoDailyRow>(
          (geoQuery.data ?? []).filter((r) => r.location_type === 'LOCATION_OF_PRESENCE'),
          (r) => `${r.geo_target_city_id ?? 'sem-cidade'}`,
          (r) => r.city_name ?? (r.geo_target_city_id ? `Local #${r.geo_target_city_id}` : 'Não segmentado por cidade'),
          (r) => r.region_name ?? undefined,
          (r) => r,
        )
      case 'age':
        return aggregate<GoogleAgeDailyRow>(
          ageQuery.data ?? [],
          (r) => r.age_range,
          (r) => ageRangeLabel(r.age_range),
          () => undefined,
          (r) => r,
        )
      case 'gender':
        return aggregate<GoogleGenderDailyRow>(
          genderQuery.data ?? [],
          (r) => r.gender,
          (r) => genderLabel(r.gender),
          () => undefined,
          (r) => r,
        )
      case 'income':
        return aggregate<GoogleIncomeDailyRow>(
          incomeQuery.data ?? [],
          (r) => r.income_range,
          (r) => incomeRangeLabel(r.income_range),
          () => undefined,
          (r) => r,
        )
      case 'audience':
        return aggregate<GoogleAudienceDailyRow>(
          audienceQuery.data ?? [],
          (r) => r.criterion_id,
          // audience_type 'UNKNOWN' com criterion_id numérico é um caso real: o próprio Google
          // não expõe o tipo/nome desses públicos via API (confirmado testando campaign_criterion,
          // campaign_audience_view e ad_group_criterion — os 3 retornam type:"UNKNOWN"), provável
          // segmento adicionado automaticamente pela Segmentação Otimizada do Smart Bidding. Rótulo
          // honesto em vez de parecer um nome que falhou de buscar.
          (r) =>
            r.audience_name ??
            (r.audience_type && r.audience_type !== 'UNKNOWN'
              ? `Segmento #${r.criterion_id} (${r.audience_type})`
              : `Segmento #${r.criterion_id} (tipo não informado pelo Google)`),
          (r) => (r.targeting_mode === 'excluido' ? 'Excluído' : undefined),
          (r) => r,
          (r) => r.campaign_observation_mode,
        )
    }
  }, [dimension, deviceQuery.data, geoQuery.data, ageQuery.data, genderQuery.data, incomeQuery.data, audienceQuery.data])

  const totalConversions = useMemo(() => rows.reduce((s, r) => s + r.conversions, 0), [rows])
  const insight = useMemo(() => highlight(rows, totalConversions, currency), [rows, totalConversions, currency])

  const dimensionLabel = DIMENSIONS.find((d) => d.key === dimension)?.label ?? ''

  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-1.5">
        {DIMENSIONS.map((d) => (
          <Button key={d.key} size="sm" variant={dimension === d.key ? 'default' : 'outline'} onClick={() => setDimension(d.key)}>
            {d.label}
          </Button>
        ))}
      </div>

      {insight && (
        <div className="mb-3 rounded-lg border border-indigo-200 bg-indigo-50/40 p-3 text-sm">
          <p className="text-xs font-semibold text-indigo-700">Destaque em {dimensionLabel.toLowerCase()}</p>
          <p>{insight}</p>
        </div>
      )}

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{dimensionLabel === 'Localização' ? 'Cidade' : dimensionLabel === 'Públicos' ? 'Segmento' : dimensionLabel}</TableHead>
              {dimension === 'location' && <TableHead>Estado</TableHead>}
              {dimension === 'audience' && <TableHead></TableHead>}
              <TableHead className="text-right">Custo</TableHead>
              <TableHead className="text-right">Conversões</TableHead>
              <TableHead className="text-right">CPA</TableHead>
              <TableHead className="text-right">Impressões</TableHead>
              <TableHead className="text-right">Cliques</TableHead>
              <TableHead className="text-right">CTR</TableHead>
              <TableHead className="text-right">CPC</TableHead>
              <TableHead className="text-right">Taxa de conversão</TableHead>
              <TableHead className="text-right">ROAS</TableHead>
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
                  Sem dados de {dimensionLabel.toLowerCase()} nesse período.
                </TableCell>
              </TableRow>
            )}
            {!isLoading &&
              rows.map((r) => {
                const ctr = r.impressions > 0 ? (r.clicks / r.impressions) * 100 : null
                const cpc = r.clicks > 0 ? r.spend / r.clicks : null
                const convRate = r.clicks > 0 ? (r.conversions / r.clicks) * 100 : null
                const cpa = r.conversions > 0 ? r.spend / r.conversions : null
                const roas = r.conversions_value > 0 && r.spend > 0 ? r.conversions_value / r.spend : null
                return (
                  <TableRow key={r.key}>
                    <TableCell className="font-medium">{r.label}</TableCell>
                    {dimension === 'location' && <TableCell className="text-xs text-muted-foreground">{r.sub ?? '—'}</TableCell>}
                    {dimension === 'audience' && (
                      <TableCell className="space-x-1">
                        {r.sub === 'Excluído' && (
                          <span className="rounded-full border border-gray-200 bg-gray-50 px-2 py-0.5 text-[11px] font-medium text-gray-600">
                            Excluído
                          </span>
                        )}
                        {(() => {
                          const modes = r.observationModes ?? new Set<string>()
                          if (modes.size === 0) return null
                          if (modes.size > 1) {
                            return (
                              <span
                                className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700"
                                title="Este segmento é usado como Observação em algumas campanhas e Segmentação em outras."
                              >
                                Modo misto
                              </span>
                            )
                          }
                          const mode = [...modes][0]
                          return mode === 'observacao' ? (
                            <span
                              className="rounded-full border border-sky-200 bg-sky-50 px-2 py-0.5 text-[11px] font-medium text-sky-700"
                              title="Observação: o público só é usado pra ajuste de lance/insight, não restringe quem vê o anúncio."
                            >
                              Observação
                            </span>
                          ) : (
                            <span
                              className="rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700"
                              title="Segmentação: o anúncio só é exibido pra este público."
                            >
                              Segmentação
                            </span>
                          )
                        })()}
                      </TableCell>
                    )}
                    <TableCell className="text-right tabular-nums">{formatMetricValue(r.spend, 'currency', currency)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMetricValue(r.conversions, 'decimal')}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMetricValue(cpa, 'currency', currency)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMetricValue(r.impressions, 'integer')}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMetricValue(r.clicks, 'integer')}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMetricValue(ctr, 'percentage')}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMetricValue(cpc, 'currency', currency)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMetricValue(convRate, 'percentage')}</TableCell>
                    <TableCell className="text-right tabular-nums">{roas != null ? formatMetricValue(roas, 'decimal') : '—'}</TableCell>
                  </TableRow>
                )
              })}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
