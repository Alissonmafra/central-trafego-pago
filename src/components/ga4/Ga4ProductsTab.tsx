import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getGa4ProductDaily } from '@/lib/api'
import { formatMetricValue } from '@/lib/metrics'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'

interface Row {
  itemId: string
  itemName: string
  itemsViewed: number
  itemsAddedToCart: number
  itemsPurchased: number
  itemRevenue: number
}

type SortKey = 'viewed' | 'cart' | 'purchased' | 'revenue' | 'low_cart_rate'
const SORT_LABELS: Record<SortKey, string> = {
  viewed: 'Mais visualizados',
  cart: 'Mais adicionados ao carrinho',
  purchased: 'Mais vendidos',
  revenue: 'Maior receita',
  low_cart_rate: 'Muito visto, pouco carrinho',
}
const MIN_VIEWS_FOR_RATE = 10

export function Ga4ProductsTab({ propertyId, start, end, currency }: { propertyId: number; start: string; end: string; currency?: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ['ga4-product-daily', propertyId, start, end],
    queryFn: () => getGa4ProductDaily(propertyId, start, end),
  })
  const [sort, setSort] = useState<SortKey>('revenue')

  const rows = useMemo<Row[]>(() => {
    const map = new Map<string, Row>()
    for (const r of data ?? []) {
      const cur = map.get(r.item_id) ?? { itemId: r.item_id, itemName: r.item_name, itemsViewed: 0, itemsAddedToCart: 0, itemsPurchased: 0, itemRevenue: 0 }
      cur.itemsViewed += Number(r.items_viewed) || 0
      cur.itemsAddedToCart += Number(r.items_added_to_cart) || 0
      cur.itemsPurchased += Number(r.items_purchased) || 0
      cur.itemRevenue += Number(r.item_revenue) || 0
      map.set(r.item_id, cur)
    }
    const list = [...map.values()]
    switch (sort) {
      case 'viewed':
        return list.sort((a, b) => b.itemsViewed - a.itemsViewed)
      case 'cart':
        return list.sort((a, b) => b.itemsAddedToCart - a.itemsAddedToCart)
      case 'purchased':
        return list.sort((a, b) => b.itemsPurchased - a.itemsPurchased)
      case 'low_cart_rate':
        return list
          .filter((r) => r.itemsViewed >= MIN_VIEWS_FOR_RATE)
          .sort((a, b) => a.itemsAddedToCart / a.itemsViewed - b.itemsAddedToCart / b.itemsViewed)
      default:
        return list.sort((a, b) => b.itemRevenue - a.itemRevenue)
    }
  }, [data, sort])

  if (isLoading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-6 w-full" />
        ))}
      </div>
    )
  }

  if (rows.length === 0) {
    return <p className="rounded-lg border bg-muted/30 p-4 text-sm text-muted-foreground">Sem produtos com dado de ecommerce nesse período.</p>
  }

  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-1.5">
        {(Object.keys(SORT_LABELS) as SortKey[]).map((k) => (
          <Button key={k} size="sm" variant={sort === k ? 'default' : 'outline'} onClick={() => setSort(k)}>
            {SORT_LABELS[k]}
          </Button>
        ))}
      </div>
      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Produto</TableHead>
              <TableHead className="text-right">Visualizações</TableHead>
              <TableHead className="text-right">Add To Cart</TableHead>
              <TableHead className="text-right">Taxa carrinho</TableHead>
              <TableHead className="text-right">Comprado</TableHead>
              <TableHead className="text-right">Receita</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => {
              const cartRate = r.itemsViewed > 0 ? (r.itemsAddedToCart / r.itemsViewed) * 100 : null
              return (
                <TableRow key={r.itemId}>
                  <TableCell className="max-w-80 truncate font-medium" title={r.itemName}>
                    {r.itemName}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{formatMetricValue(r.itemsViewed, 'integer')}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatMetricValue(r.itemsAddedToCart, 'integer')}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatMetricValue(cartRate, 'percentage')}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatMetricValue(r.itemsPurchased, 'integer')}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {r.itemRevenue > 0 ? formatMetricValue(r.itemRevenue, 'currency', currency) : '—'}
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
