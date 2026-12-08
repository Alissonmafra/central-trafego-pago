import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getCampaignAnalysisPeriod } from '@/lib/api'
import { formatMetricValue } from '@/lib/metrics'
import { Skeleton } from '@/components/ui/skeleton'
import {
  computeCartToCheckout,
  computeCheckoutToPurchase,
  computeConnectRate,
  computeLpvToLead,
  computeViewToCart,
  computeWhatsappClickToConversation,
  diagnoseLeadLandingPage,
  diagnoseSales,
  diagnoseWhatsapp,
  computeCtrLevel,
  type RateResult,
} from '@/lib/analysis/funnelAnalysis'
import type { CampaignAnalysisRow } from '@/types'

interface FunilTabProps {
  accountId: number
  start: string
  end: string
  currency?: string
  dominantChannel: 'whatsapp' | 'leads' | 'vendas' | null
}

interface Stage {
  label: string
  value: number
  rate?: RateResult
  rateLabel?: string
}

function sum(rows: CampaignAnalysisRow[], key: keyof CampaignAnalysisRow): number {
  return rows.reduce((s, r) => s + (Number(r[key]) || 0), 0)
}

export function FunilTab({ accountId, start, end, currency, dominantChannel }: FunilTabProps) {
  const { data, isLoading } = useQuery({
    queryKey: ['campaign-analysis', accountId, start, end],
    queryFn: () => getCampaignAnalysisPeriod(accountId, start, end),
  })

  const result = useMemo(() => {
    if (!data) return null
    const impressions = sum(data, 'impressions')
    const clicks = sum(data, 'clicks')
    const linkClicks = sum(data, 'link_clicks')
    const uniqueLinkClicks = sum(data, 'unique_link_clicks')
    const lpv = sum(data, 'landing_page_views')
    const atc = sum(data, 'add_to_cart')
    const ic = sum(data, 'initiate_checkout')
    const results = sum(data, 'results')
    const messaging = sum(data, 'messaging_conversations')
    const hasLpv = lpv > 0

    if (dominantChannel === 'vendas') {
      const connectRate = computeConnectRate(lpv, uniqueLinkClicks)
      const viewToCart = computeViewToCart(atc, lpv)
      const cartToCheckout = computeCartToCheckout(ic, atc)
      const checkoutToPurchase = computeCheckoutToPurchase(results, ic)
      const ctrLevel = computeCtrLevel(impressions > 0 ? (clicks / impressions) * 100 : null, 'conversion')
      const stages: Stage[] = [
        { label: 'Impressões', value: impressions },
        { label: 'Cliques no link', value: linkClicks },
        { label: 'Visualizações da página/cardápio', value: lpv, rate: connectRate, rateLabel: 'Connect Rate' },
        { label: 'Adicionou ao carrinho', value: atc, rate: viewToCart, rateLabel: 'Visita → Carrinho' },
        { label: 'Iniciou checkout', value: ic, rate: cartToCheckout, rateLabel: 'Carrinho → Checkout' },
        { label: 'Compra', value: results, rate: checkoutToPurchase, rateLabel: 'Checkout → Compra' },
      ]
      const diagnosis = diagnoseSales(ctrLevel, connectRate, viewToCart, cartToCheckout, checkoutToPurchase)
      return { stages, diagnosis, kind: 'vendas' as const }
    }

    if (dominantChannel === 'whatsapp') {
      const clickToConversation = computeWhatsappClickToConversation(messaging, linkClicks)
      const ctrLevel = computeCtrLevel(impressions > 0 ? (clicks / impressions) * 100 : null, 'conversion')
      const stages: Stage[] = [
        { label: 'Impressões', value: impressions },
        { label: 'Cliques no link', value: linkClicks },
        { label: 'Conversas iniciadas', value: messaging, rate: clickToConversation, rateLabel: 'Clique → Conversa' },
      ]
      const diagnosis = diagnoseWhatsapp(ctrLevel, clickToConversation)
      return { stages, diagnosis, kind: 'whatsapp' as const }
    }

    if (dominantChannel === 'leads') {
      const ctrLevel = computeCtrLevel(impressions > 0 ? (clicks / impressions) * 100 : null, 'conversion')
      if (hasLpv) {
        const connectRate = computeConnectRate(lpv, uniqueLinkClicks)
        const lpvToLead = computeLpvToLead(results, lpv)
        const stages: Stage[] = [
          { label: 'Impressões', value: impressions },
          { label: 'Cliques no link', value: linkClicks },
          { label: 'Visualizações da página', value: lpv, rate: connectRate, rateLabel: 'Connect Rate' },
          { label: 'Leads', value: results, rate: lpvToLead, rateLabel: 'LPV → Lead' },
        ]
        const diagnosis = diagnoseLeadLandingPage(ctrLevel, connectRate, lpvToLead)
        return { stages, diagnosis, kind: 'leads_landing_page' as const }
      }
      // Formulário nativo — sem página de destino, LPV não se aplica.
      const stages: Stage[] = [
        { label: 'Impressões', value: impressions },
        { label: 'Cliques', value: clicks },
        { label: 'Leads', value: results },
      ]
      return { stages, diagnosis: null, kind: 'leads_native' as const }
    }

    return null
  }, [data, dominantChannel])

  if (isLoading) {
    return <Skeleton className="h-64 w-full rounded-xl" />
  }

  if (!dominantChannel) {
    return (
      <div className="rounded-lg border border-dashed py-16 text-center">
        <p className="text-sm font-medium">Funil de conversão não se aplica a esta conta.</p>
        <p className="mx-auto mt-1 max-w-md text-xs text-muted-foreground">
          Essa conta não tem um canal de conversão dominante identificado (leads, WhatsApp ou vendas) — é majoritariamente branding/
          engajamento. Métricas de engajamento e segmentação estão nas abas Diagnóstico e Público.
        </p>
      </div>
    )
  }

  if (!result || result.stages[0].value === 0) {
    return <p className="py-12 text-center text-sm text-muted-foreground">Sem dados suficientes nesse período para montar o funil.</p>
  }

  const maxValue = result.stages[0].value || 1

  return (
    <div className="space-y-6">
      <div className="rounded-lg border bg-card p-4">
        <h3 className="mb-4 text-sm font-semibold text-muted-foreground">Funil de conversão</h3>
        <div className="space-y-3">
          {result.stages.map((s, i) => (
            <div key={s.label}>
              <div className="mb-1 flex items-end justify-between text-xs">
                <span className="font-medium">{s.label}</span>
                <span className="tabular-nums text-muted-foreground">{formatMetricValue(s.value, 'integer')}</span>
              </div>
              <div className="h-6 overflow-hidden rounded-md bg-muted">
                <div
                  className="flex h-full items-center rounded-md bg-indigo-500 px-2 text-[10px] font-medium text-white transition-all"
                  style={{ width: `${Math.max(4, (s.value / maxValue) * 100)}%` }}
                />
              </div>
              {i > 0 && s.rate && (
                <div className="mt-1 text-right text-[11px] text-muted-foreground">
                  {s.rateLabel}:{' '}
                  {s.rate.value !== null ? (
                    <span className={rateColor(s.rate.level)}>{s.rate.value.toFixed(1)}%</span>
                  ) : (
                    <span>{s.rate.note ?? 'dados insuficientes'}</span>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {result.diagnosis && (
        <div className="rounded-lg border border-indigo-200 bg-indigo-50/40 p-4">
          <p className="mb-1 text-xs font-semibold text-indigo-700">{result.diagnosis.headline}</p>
          <p className="text-sm">{result.diagnosis.explanation}</p>
        </div>
      )}

      {currency && result.kind === 'vendas' && (
        <p className="text-xs text-muted-foreground">Valores em {currency}.</p>
      )}
    </div>
  )
}

function rateColor(level: string) {
  if (level === 'critical' || level === 'attention') return 'font-medium text-red-600'
  if (level === 'observe') return 'font-medium text-amber-600'
  if (level === 'excellent' || level === 'healthy') return 'font-medium text-emerald-600'
  return ''
}
