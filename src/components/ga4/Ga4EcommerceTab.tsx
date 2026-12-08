import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getGa4EcommerceDaily } from '@/lib/api'
import { formatMetricValue } from '@/lib/metrics'
import { channelGroupLabel } from '@/lib/ga4/labels'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'

interface Totals {
  itemViewEvents: number
  addToCarts: number
  checkouts: number
  purchases: number
  purchaseRevenue: number
}

const MIN_VIEWS_FOR_DIAGNOSIS = 20

function diagnoseFunnelGap(t: Totals): string | null {
  if (t.itemViewEvents < MIN_VIEWS_FOR_DIAGNOSIS) return null
  const steps = [
    { label: 'visualização de produto → carrinho', from: t.itemViewEvents, to: t.addToCarts },
    { label: 'carrinho → checkout', from: t.addToCarts, to: t.checkouts },
    { label: 'checkout → compra', from: t.checkouts, to: t.purchases },
  ].filter((s) => s.from > 0)
  if (steps.length === 0) return null
  const worst = steps.reduce((a, b) => (b.to / b.from < a.to / a.from ? b : a))
  const rate = (worst.to / worst.from) * 100
  return `A principal perda do funil está entre ${worst.label} — taxa de ${rate.toFixed(1)}%.`
}

export function Ga4EcommerceTab({ propertyId, start, end, currency }: { propertyId: number; start: string; end: string; currency?: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ['ga4-ecommerce-daily', propertyId, start, end],
    queryFn: () => getGa4EcommerceDaily(propertyId, start, end),
  })

  const totals = useMemo<Totals>(() => {
    return (data ?? []).reduce(
      (acc, r) => {
        acc.itemViewEvents += Number(r.item_view_events) || 0
        acc.addToCarts += Number(r.add_to_carts) || 0
        acc.checkouts += Number(r.checkouts) || 0
        acc.purchases += Number(r.purchases) || 0
        acc.purchaseRevenue += Number(r.purchase_revenue) || 0
        return acc
      },
      { itemViewEvents: 0, addToCarts: 0, checkouts: 0, purchases: 0, purchaseRevenue: 0 },
    )
  }, [data])

  const byChannel = useMemo(() => {
    const map = new Map<string, Totals & { channel: string }>()
    for (const r of data ?? []) {
      const cur = map.get(r.channel_group) ?? { channel: r.channel_group, itemViewEvents: 0, addToCarts: 0, checkouts: 0, purchases: 0, purchaseRevenue: 0 }
      cur.itemViewEvents += Number(r.item_view_events) || 0
      cur.addToCarts += Number(r.add_to_carts) || 0
      cur.checkouts += Number(r.checkouts) || 0
      cur.purchases += Number(r.purchases) || 0
      cur.purchaseRevenue += Number(r.purchase_revenue) || 0
      map.set(r.channel_group, cur)
    }
    return [...map.values()].sort((a, b) => b.purchaseRevenue - a.purchaseRevenue)
  }, [data])

  const hasEcommerce = totals.itemViewEvents > 0 || totals.purchases > 0
  const diagnosis = useMemo(() => diagnoseFunnelGap(totals), [totals])
  const avgTicket = totals.purchases > 0 ? totals.purchaseRevenue / totals.purchases : null
  const purchaseRate = totals.itemViewEvents > 0 ? (totals.purchases / totals.itemViewEvents) * 100 : null

  if (isLoading) {
    return (
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-24 rounded-xl" />
        ))}
      </div>
    )
  }

  if (!hasEcommerce) {
    return (
      <p className="rounded-lg border bg-muted/30 p-4 text-sm text-muted-foreground">
        Sem eventos de ecommerce (view_item/purchase) nesse período — essa propriedade pode não ser uma loja, ou não ter vendido nada nesses dias.
      </p>
    )
  }

  const funnelSteps = [
    { label: 'View Item', value: totals.itemViewEvents },
    { label: 'Add To Cart', value: totals.addToCarts },
    { label: 'Begin Checkout', value: totals.checkouts },
    { label: 'Purchase', value: totals.purchases },
  ]

  return (
    <div>
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className="rounded-lg border p-3">
          <p className="text-xs text-muted-foreground">Receita</p>
          <p className="text-xl font-semibold tabular-nums">{formatMetricValue(totals.purchaseRevenue, 'currency', currency)}</p>
        </div>
        <div className="rounded-lg border p-3">
          <p className="text-xs text-muted-foreground">Compras</p>
          <p className="text-xl font-semibold tabular-nums">{formatMetricValue(totals.purchases, 'integer')}</p>
        </div>
        <div className="rounded-lg border p-3">
          <p className="text-xs text-muted-foreground">Ticket médio</p>
          <p className="text-xl font-semibold tabular-nums">{avgTicket != null ? formatMetricValue(avgTicket, 'currency', currency) : '—'}</p>
        </div>
        <div className="rounded-lg border p-3">
          <p className="text-xs text-muted-foreground">Taxa de compra (view → purchase)</p>
          <p className="text-xl font-semibold tabular-nums">{formatMetricValue(purchaseRate, 'percentage')}</p>
        </div>
      </div>

      <div className="mb-6">
        <h3 className="mb-3 text-sm font-semibold text-muted-foreground">Jornada de compra</h3>
        <div className="space-y-2">
          {funnelSteps.map((step, i) => {
            const prev = i > 0 ? funnelSteps[i - 1].value : null
            const rate = prev != null && prev > 0 ? (step.value / prev) * 100 : null
            const widthPct = funnelSteps[0].value > 0 ? Math.max((step.value / funnelSteps[0].value) * 100, 2) : 0
            return (
              <div key={step.label} className="flex items-center gap-3">
                <span className="w-32 shrink-0 text-xs text-muted-foreground">{step.label}</span>
                <div className="h-6 flex-1 rounded bg-muted">
                  <div className="h-6 rounded bg-indigo-500" style={{ width: `${widthPct}%` }} />
                </div>
                <span className="w-20 shrink-0 text-right text-sm tabular-nums">{formatMetricValue(step.value, 'integer')}</span>
                <span className="w-16 shrink-0 text-right text-xs text-muted-foreground tabular-nums">
                  {rate != null ? formatMetricValue(rate, 'percentage') : ''}
                </span>
              </div>
            )
          })}
        </div>
        {diagnosis && (
          <div className="mt-3 rounded-lg border border-indigo-200 bg-indigo-50/40 p-3 text-sm">
            <p className="text-xs font-semibold text-indigo-700">Diagnóstico do funil</p>
            <p>{diagnosis}</p>
          </div>
        )}
      </div>

      <div>
        <h3 className="mb-3 text-sm font-semibold text-muted-foreground">Ecommerce por canal</h3>
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Canal</TableHead>
                <TableHead className="text-right">View Item</TableHead>
                <TableHead className="text-right">Carrinho</TableHead>
                <TableHead className="text-right">Checkout</TableHead>
                <TableHead className="text-right">Compras</TableHead>
                <TableHead className="text-right">Receita</TableHead>
                <TableHead className="text-right">Taxa de compra</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {byChannel.map((c) => {
                const rate = c.itemViewEvents > 0 ? (c.purchases / c.itemViewEvents) * 100 : null
                return (
                  <TableRow key={c.channel}>
                    <TableCell className="font-medium">{channelGroupLabel(c.channel)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMetricValue(c.itemViewEvents, 'integer')}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMetricValue(c.addToCarts, 'integer')}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMetricValue(c.checkouts, 'integer')}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMetricValue(c.purchases, 'integer')}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMetricValue(c.purchaseRevenue, 'currency', currency)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMetricValue(rate, 'percentage')}</TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  )
}
