import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getGoogleShoppingProductDaily } from '@/lib/api'
import { formatMetricValue } from '@/lib/metrics'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'

interface ProductAgg {
  product_id: number
  product_title: string
  product_brand: string | null
  product_type: string | null
  campaign_name: string
  spend: number
  clicks: number
  conversions: number
  conversions_value: number
}

type SortKey = 'sales' | 'revenue' | 'roas' | 'best_cpa' | 'spend' | 'spend_no_sale' | 'worst_roas'

const SORT_OPTIONS: { key: SortKey; label: string }[] = [
  { key: 'sales', label: 'Mais vendas' },
  { key: 'revenue', label: 'Maior receita' },
  { key: 'roas', label: 'Maior ROAS' },
  { key: 'best_cpa', label: 'Menor CPA' },
  { key: 'spend', label: 'Maior gasto' },
  { key: 'spend_no_sale', label: 'Maior gasto sem venda' },
  { key: 'worst_roas', label: 'Pior ROAS' },
]

export function GoogleShoppingTab({ accountId, start, end, currency }: { accountId: number; start: string; end: string; currency?: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ['google-shopping-product-daily', accountId, start, end],
    queryFn: () => getGoogleShoppingProductDaily(accountId, start, end),
  })
  const [sort, setSort] = useState<SortKey>('sales')

  const products = useMemo<ProductAgg[]>(() => {
    const map = new Map<number, ProductAgg>()
    for (const r of data ?? []) {
      const cur = map.get(r.product_id) ?? {
        product_id: r.product_id,
        product_title: r.product_title ?? r.product_item_id,
        product_brand: r.product_brand,
        product_type: r.product_type,
        campaign_name: r.campaign_name,
        spend: 0,
        clicks: 0,
        conversions: 0,
        conversions_value: 0,
      }
      cur.spend += Number(r.spend) || 0
      cur.clicks += Number(r.clicks) || 0
      cur.conversions += Number(r.conversions) || 0
      cur.conversions_value += Number(r.conversions_value) || 0
      map.set(r.product_id, cur)
    }
    return [...map.values()]
  }, [data])

  const sorted = useMemo(() => {
    const list = [...products]
    switch (sort) {
      case 'sales':
        return list.sort((a, b) => b.conversions - a.conversions)
      case 'revenue':
        return list.sort((a, b) => b.conversions_value - a.conversions_value)
      case 'roas':
        return list.filter((p) => p.spend > 0).sort((a, b) => b.conversions_value / b.spend - a.conversions_value / a.spend)
      case 'best_cpa':
        return list.filter((p) => p.conversions > 0).sort((a, b) => a.spend / a.conversions - b.spend / b.conversions)
      case 'spend':
        return list.sort((a, b) => b.spend - a.spend)
      case 'spend_no_sale':
        return list.filter((p) => p.conversions === 0).sort((a, b) => b.spend - a.spend)
      case 'worst_roas':
        return list.filter((p) => p.spend > 0).sort((a, b) => a.conversions_value / a.spend - b.conversions_value / b.spend)
    }
  }, [products, sort])

  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-1.5">
        {SORT_OPTIONS.map((s) => (
          <Button key={s.key} size="sm" variant={sort === s.key ? 'default' : 'outline'} onClick={() => setSort(s.key)}>
            {s.label}
          </Button>
        ))}
      </div>

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Produto</TableHead>
              <TableHead>Marca</TableHead>
              <TableHead>Categoria</TableHead>
              <TableHead>Campanha</TableHead>
              <TableHead className="text-right">Custo</TableHead>
              <TableHead className="text-right">Cliques</TableHead>
              <TableHead className="text-right">Conversões</TableHead>
              <TableHead className="text-right">Valor de conversão</TableHead>
              <TableHead className="text-right">ROAS</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading &&
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell colSpan={9}>
                    <Skeleton className="h-6 w-full" />
                  </TableCell>
                </TableRow>
              ))}
            {!isLoading && sorted.length === 0 && (
              <TableRow>
                <TableCell colSpan={9} className="py-10 text-center text-sm text-muted-foreground">
                  Sem produtos do Shopping com dados nesse período/filtro.
                </TableCell>
              </TableRow>
            )}
            {!isLoading &&
              sorted.map((p) => {
                const roas = p.conversions_value > 0 && p.spend > 0 ? p.conversions_value / p.spend : null
                return (
                  <TableRow key={p.product_id}>
                    <TableCell className="max-w-72 truncate font-medium" title={p.product_title}>
                      {p.product_title}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">{p.product_brand ?? '—'}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{p.product_type ?? '—'}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{p.campaign_name}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMetricValue(p.spend, 'currency', currency)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMetricValue(p.clicks, 'integer')}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMetricValue(p.conversions, 'decimal')}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {p.conversions_value > 0 ? formatMetricValue(p.conversions_value, 'currency', currency) : '—'}
                    </TableCell>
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
