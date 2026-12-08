import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  getGa4EcommerceDaily,
  getGa4GeoDaily,
  getGa4KeyEvents,
  getGa4LandingPageDaily,
  getGa4SessionAcquisitionDaily,
  getGa4UtmDaily,
} from '@/lib/api'
import { formatMetricValue } from '@/lib/metrics'
import { channelGroupLabel } from '@/lib/ga4/labels'
import { previousPeriod } from '@/lib/period'
import {
  detectFunnelShapeIssues,
  detectKeyEventDrop,
  detectLowConvertingHighTrafficPage,
  detectPurchaseWithoutRevenue,
  diagnoseUtmHealth,
  PRIORITY_LABEL,
  sortGa4Alerts,
  type Ga4Alert,
  type AlertPriority,
} from '@/lib/ga4/diagnosis'
import { TriangleAlert } from 'lucide-react'

const PRIORITY_CLASS: Record<AlertPriority, string> = {
  urgente: 'border-red-200 bg-red-50 text-red-700',
  alta: 'border-orange-200 bg-orange-50 text-orange-700',
  media: 'border-amber-200 bg-amber-50 text-amber-700',
  oportunidade: 'border-emerald-200 bg-emerald-50 text-emerald-700',
}

interface RankItem {
  title: string
  label: string
  metric: string
}

export function Ga4DiagnosticoTab({ propertyId, start, end, currency }: { propertyId: number; start: string; end: string; currency?: string }) {
  const prev = previousPeriod({ start, end })

  const sessionQ = useQuery({ queryKey: ['ga4-session-acquisition', propertyId, start, end], queryFn: () => getGa4SessionAcquisitionDaily(propertyId, start, end) })
  const prevSessionQ = useQuery({ queryKey: ['ga4-session-acquisition', propertyId, prev.start, prev.end], queryFn: () => getGa4SessionAcquisitionDaily(propertyId, prev.start, prev.end) })
  const utmQ = useQuery({ queryKey: ['ga4-utm-daily', propertyId, start, end], queryFn: () => getGa4UtmDaily(propertyId, start, end) })
  const ecommerceQ = useQuery({ queryKey: ['ga4-ecommerce-daily', propertyId, start, end], queryFn: () => getGa4EcommerceDaily(propertyId, start, end) })
  const landingQ = useQuery({ queryKey: ['ga4-landing-page-daily', propertyId, start, end], queryFn: () => getGa4LandingPageDaily(propertyId, start, end) })
  const geoQ = useQuery({ queryKey: ['ga4-geo-daily', propertyId, start, end], queryFn: () => getGa4GeoDaily(propertyId, start, end) })
  const keyEventsQ = useQuery({ queryKey: ['ga4-key-events', propertyId], queryFn: () => getGa4KeyEvents(propertyId) })

  const isLoading = sessionQ.isLoading || ecommerceQ.isLoading || landingQ.isLoading

  const alerts = useMemo<Ga4Alert[]>(() => {
    const out: Ga4Alert[] = []

    const cur = (sessionQ.data ?? []).reduce((acc, r) => ({ sessions: acc.sessions + (Number(r.sessions) || 0), keyEvents: acc.keyEvents + (Number(r.key_events) || 0) }), { sessions: 0, keyEvents: 0 })
    const prv = (prevSessionQ.data ?? []).reduce((acc, r) => ({ sessions: acc.sessions + (Number(r.sessions) || 0), keyEvents: acc.keyEvents + (Number(r.key_events) || 0) }), { sessions: 0, keyEvents: 0 })
    const dropAlert = detectKeyEventDrop(cur.sessions, prv.sessions, cur.keyEvents, prv.keyEvents)
    if (dropAlert) out.push(dropAlert)

    const ecomTotals = (ecommerceQ.data ?? []).reduce(
      (acc, r) => ({
        itemViewEvents: acc.itemViewEvents + (Number(r.item_view_events) || 0),
        addToCarts: acc.addToCarts + (Number(r.add_to_carts) || 0),
        checkouts: acc.checkouts + (Number(r.checkouts) || 0),
        purchases: acc.purchases + (Number(r.purchases) || 0),
        purchaseRevenue: acc.purchaseRevenue + (Number(r.purchase_revenue) || 0),
      }),
      { itemViewEvents: 0, addToCarts: 0, checkouts: 0, purchases: 0, purchaseRevenue: 0 },
    )
    const purchaseAlert = detectPurchaseWithoutRevenue(ecomTotals.purchases, ecomTotals.purchaseRevenue)
    if (purchaseAlert) out.push(purchaseAlert)
    out.push(...detectFunnelShapeIssues(ecomTotals.itemViewEvents, ecomTotals.addToCarts, ecomTotals.checkouts))

    const utmIssues = diagnoseUtmHealth((utmQ.data ?? []).map((r) => ({ utm_campaign: r.utm_campaign, utm_source: r.utm_source, utm_medium: r.utm_medium, sessions: Number(r.sessions) || 0 })))
    for (const issue of utmIssues) {
      out.push({ priority: issue.severity === 'alta' ? 'alta' : 'media', category: 'UTM', summary: issue.description, evidence: issue.evidence })
    }

    const pageMap = new Map<string, { name: string; sessions: number; keyEvents: number }>()
    for (const r of landingQ.data ?? []) {
      const cur2 = pageMap.get(r.landing_page) ?? { name: r.landing_page, sessions: 0, keyEvents: 0 }
      cur2.sessions += Number(r.sessions) || 0
      cur2.keyEvents += Number(r.key_events) || 0
      pageMap.set(r.landing_page, cur2)
    }
    const pageAlert = detectLowConvertingHighTrafficPage([...pageMap.values()])
    if (pageAlert) out.push(pageAlert)

    return sortGa4Alerts(out)
  }, [sessionQ.data, prevSessionQ.data, ecommerceQ.data, utmQ.data, landingQ.data])

  const rankings = useMemo<RankItem[]>(() => {
    const items: RankItem[] = []
    const leadEventNames = new Set((keyEventsQ.data ?? []).filter((k) => k.business_role === 'lead').map((k) => k.event_name))

    const byChannel = new Map<string, { sessions: number; engagedSessions: number; keyEvents: number; revenue: number }>()
    for (const r of sessionQ.data ?? []) {
      const cur = byChannel.get(r.channel_group) ?? { sessions: 0, engagedSessions: 0, keyEvents: 0, revenue: 0 }
      cur.sessions += Number(r.sessions) || 0
      cur.engagedSessions += Number(r.engaged_sessions) || 0
      cur.keyEvents += Number(r.key_events) || 0
      cur.revenue += Number(r.total_revenue) || 0
      byChannel.set(r.channel_group, cur)
    }
    const channelList = [...byChannel.entries()]
    const bestTraffic = channelList.sort((a, b) => b[1].sessions - a[1].sessions)[0]
    if (bestTraffic) items.push({ title: 'Aquisição (maior tráfego)', label: channelGroupLabel(bestTraffic[0]), metric: `${formatMetricValue(bestTraffic[1].sessions, 'integer')} sessões` })

    const bestQuality = channelList.filter(([, v]) => v.sessions >= 20).sort((a, b) => b[1].engagedSessions / b[1].sessions - a[1].engagedSessions / a[1].sessions)[0]
    if (bestQuality) items.push({ title: 'Qualidade (engajamento)', label: channelGroupLabel(bestQuality[0]), metric: formatMetricValue((bestQuality[1].engagedSessions / bestQuality[1].sessions) * 100, 'percentage') })

    const bestRevenue = channelList.filter(([, v]) => v.revenue > 0).sort((a, b) => b[1].revenue - a[1].revenue)[0]
    if (bestRevenue) items.push({ title: 'Receita', label: channelGroupLabel(bestRevenue[0]), metric: formatMetricValue(bestRevenue[1].revenue, 'currency', currency) })

    if (leadEventNames.size > 0) {
      // reaproveita a mesma fonte de eventos que a aba Leads usa — precisa do event_daily,
      // mas pra não duplicar outra query aqui, aproxima por keyEvents já que normalmente
      // há só um tipo de evento-chave classificado como lead nesta propriedade
      const bestLeadEff = channelList.filter(([, v]) => v.sessions >= 20 && v.keyEvents > 0).sort((a, b) => b[1].keyEvents / b[1].sessions - a[1].keyEvents / a[1].sessions)[0]
      if (bestLeadEff) items.push({ title: 'Eficiência de leads (aprox.)', label: channelGroupLabel(bestLeadEff[0]), metric: formatMetricValue((bestLeadEff[1].keyEvents / bestLeadEff[1].sessions) * 100, 'percentage') })
    }

    const ecomByChannel = new Map<string, { purchases: number; revenue: number }>()
    for (const r of ecommerceQ.data ?? []) {
      const cur = ecomByChannel.get(r.channel_group) ?? { purchases: 0, revenue: 0 }
      cur.purchases += Number(r.purchases) || 0
      cur.revenue += Number(r.purchase_revenue) || 0
      ecomByChannel.set(r.channel_group, cur)
    }
    const bestEcom = [...ecomByChannel.entries()].filter(([, v]) => v.purchases > 0).sort((a, b) => b[1].purchases - a[1].purchases)[0]
    if (bestEcom) items.push({ title: 'Ecommerce (mais compras)', label: channelGroupLabel(bestEcom[0]), metric: `${formatMetricValue(bestEcom[1].purchases, 'integer')} compras` })

    const pageMap = new Map<string, { sessions: number; keyEvents: number }>()
    for (const r of landingQ.data ?? []) {
      const cur = pageMap.get(r.landing_page) ?? { sessions: 0, keyEvents: 0 }
      cur.sessions += Number(r.sessions) || 0
      cur.keyEvents += Number(r.key_events) || 0
      pageMap.set(r.landing_page, cur)
    }
    const bestPage = [...pageMap.entries()].filter(([, v]) => v.sessions >= 20).sort((a, b) => b[1].keyEvents / b[1].sessions - a[1].keyEvents / a[1].sessions)[0]
    if (bestPage) items.push({ title: 'Landing Page (melhor taxa)', label: bestPage[0], metric: formatMetricValue((bestPage[1].keyEvents / bestPage[1].sessions) * 100, 'percentage') })

    const cityMap = new Map<string, { sessions: number; keyEvents: number }>()
    for (const r of geoQ.data ?? []) {
      if (r.city === '(not set)') continue
      const cur = cityMap.get(r.city) ?? { sessions: 0, keyEvents: 0 }
      cur.sessions += Number(r.sessions) || 0
      cur.keyEvents += Number(r.key_events) || 0
      cityMap.set(r.city, cur)
    }
    const bestCity = [...cityMap.entries()].filter(([, v]) => v.sessions >= 20).sort((a, b) => b[1].keyEvents / b[1].sessions - a[1].keyEvents / a[1].sessions)[0]
    if (bestCity) items.push({ title: 'Geografia (melhor taxa)', label: bestCity[0], metric: formatMetricValue((bestCity[1].keyEvents / bestCity[1].sessions) * 100, 'percentage') })

    return items
  }, [sessionQ.data, ecommerceQ.data, landingQ.data, geoQ.data, keyEventsQ.data, currency])

  if (isLoading) return <p className="text-sm text-muted-foreground">Carregando...</p>

  return (
    <div className="space-y-8">
      <div>
        <h3 className="mb-3 text-sm font-semibold text-muted-foreground">Alertas ({alerts.length})</h3>
        {alerts.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhum alerta relevante nesse período.</p>
        ) : (
          <div className="space-y-2">
            {alerts.map((a, i) => (
              <div key={i} className={`flex items-start gap-2 rounded-lg border p-3 text-sm ${PRIORITY_CLASS[a.priority]}`}>
                <TriangleAlert className="mt-0.5 size-4 shrink-0" />
                <div>
                  <p className="font-medium">
                    [{PRIORITY_LABEL[a.priority]}] {a.category}
                  </p>
                  <p>{a.summary}</p>
                  <p className="mt-0.5 text-xs opacity-80">{a.evidence}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div>
        <h3 className="mb-3 text-sm font-semibold text-muted-foreground">Rankings por objetivo</h3>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {rankings.map((r, i) => (
            <div key={i} className="rounded-lg border p-3">
              <p className="text-xs text-muted-foreground">{r.title}</p>
              <p className="mt-1 font-semibold">{r.label}</p>
              <p className="text-sm text-muted-foreground">{r.metric}</p>
            </div>
          ))}
          {rankings.length === 0 && <p className="text-sm text-muted-foreground">Sem dado suficiente pra rankear nesse período.</p>}
        </div>
      </div>
    </div>
  )
}
