import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'
import { formatMetricValue, type PercentageReason } from '@/lib/metrics'
import { metaStatusLabel, metaStatusTone } from '@/lib/metaStatus'
import { cn } from '@/lib/utils'
import type { CampaignTag } from '@/types'

/** Texto explicando por que o Connect Rate não pôde ser exibido — nunca esconde o "—" sem motivo
 * (auditoria de métricas Meta Ads, 2026-08-31: "o sistema deve encontrar a causa... em vez de
 * simplesmente esconder o erro"). */
const CONNECT_RATE_REASON_LABEL: Record<string, string> = {
  MISSING_DATA: 'Sem dado de LPV ou cliques únicos no link ainda para este período.',
  ZERO_OR_NEGATIVE_DENOMINATOR: 'Sem cliques únicos no link neste período — Connect Rate não pôde ser calculado.',
  PERCENTAGE_BELOW_0: 'Cálculo resultou em valor negativo — verificar dados de origem.',
  PERCENTAGE_ABOVE_100:
    'Connect Rate calculado ficou acima de 100% — provável inconsistência na origem, período ou nível de agregação dos dados. Não exibido para evitar esconder o erro.',
}

/** Resultado do objetivo, igual ao Gerenciador (o primeiro é o principal). */
export interface OfficialResult {
  label: string
  value: number
  cost: number | null
}

export interface EntityMetricRow {
  key: string | number
  name: string
  secondary?: string | null
  spend: number
  impressions: number
  clicks: number
  linkClicks?: number
  uniqueLinkClicks?: number
  reach?: number
  frequency?: number | null
  results: number
  official?: OfficialResult[] | null
  landingPageViews: number
  addToCart: number
  initiateCheckout: number
  engagement?: number
  messagingConversations?: number
  purchaseValue?: number
  ctr: number | null
  cpc: number | null
  cost_per_result: number | null
  landingPageViewRate: number | null
  /** Motivo do "—" quando `landingPageViewRate` é null — nunca esconder sem explicar por quê. */
  landingPageViewRateReason?: PercentageReason | null
  conversionRate: number | null
  cartRate: number | null
  checkoutRate: number | null
  costPerMessage?: number | null
  messagingRate?: number | null
  costPerEngagement?: number | null
  roas?: number | null
  avgTicket?: number | null
  cpm?: number | null
  videoPlays?: number
  videoThruplay?: number
  hookRate?: number | null
  cpv?: number | null
  /** Estado real de veiculação (ACTIVE/PAUSED/CAMPAIGN_PAUSED/...) do dia mais recente do
   * período — sempre exibido, pedido do Admin (2026-09-09): saber se está desativado ou não. */
  effectiveStatus?: string | null
}

interface EntityMetricsTableProps {
  rows: EntityMetricRow[]
  loading: boolean
  currency?: string
  nameLabel: string
  secondaryLabel?: string
  emptyLabel: string
  resultsLabel?: string
  costPerResultLabel?: string
  /** Mostra colunas de carrinho/checkout — só faz sentido pra contas de vendas/e-commerce. */
  showEcommerce?: boolean
  /** Tag de padronização selecionada — troca quais colunas extras aparecem (seção da planilha
   * de cada tag). null/undefined = colunas padrão (equivalentes à tag Captura Leads). */
  tag?: CampaignTag
}

export function EntityMetricsTable({
  rows,
  loading,
  currency,
  nameLabel,
  secondaryLabel,
  emptyLabel,
  resultsLabel = 'Resultados',
  costPerResultLabel = 'Custo/resultado',
  showEcommerce = false,
  tag = null,
}: EntityMetricsTableProps) {
  // Com uma tag explicitamente selecionada, ela manda sozinha em quais colunas aparecem — antes
  // `showEcommerce` (ligado ao canal dominante da CONTA, não à tag escolhida) vazava colunas de
  // e-commerce mesmo com outra tag ativa (ex: conta de vendas + tag "Distribuição de Conteúdo"
  // ainda mostrava Carrinho/Checkout). Sem tag selecionada ("Colunas padrão"), `showEcommerce`
  // volta a ser o padrão de fallback, como sempre foi.
  const isEcommerce = tag ? tag === 'ecommerce' : showEcommerce
  const isWhatsapp = tag === 'leads_whatsapp'
  const isContent = tag === 'distribuicao_conteudo'
  const isEcommerceTag = tag === 'ecommerce'

  const extraCols = (isEcommerce ? 4 : 0) + (isEcommerceTag ? 3 : 0) + (isWhatsapp ? 3 : 0) + (isContent ? 5 : 0)
  const colCount = (secondaryLabel ? 15 : 14) + extraCols

  return (
    <div className="rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{nameLabel}</TableHead>
            {secondaryLabel && <TableHead>{secondaryLabel}</TableHead>}
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Gasto</TableHead>
            <TableHead className="text-right">{resultsLabel}</TableHead>
            <TableHead className="text-right">{costPerResultLabel}</TableHead>
            <TableHead className="text-right" title={`${resultsLabel} ÷ cliques no link`}>
              Taxa conversão
            </TableHead>
            <TableHead className="text-right">Impressões</TableHead>
            <TableHead className="text-right" title="Custo por mil impressões">CPM</TableHead>
            <TableHead className="text-right" title="Contas únicas alcançadas — soma por dia, pode ter sobreposição entre dias">
              Alcance
            </TableHead>
            <TableHead className="text-right" title="Impressões ÷ alcance, recalculada pro período">
              Frequência
            </TableHead>
            <TableHead className="text-right">Cliques</TableHead>
            <TableHead className="text-right" title="Cliques que levaram ao link de destino — usado no cálculo de CTR e CPC">
              Cliques no link
            </TableHead>
            <TableHead className="text-right" title="Cliques no link ÷ impressões">
              CTR
            </TableHead>
            <TableHead className="text-right" title="Gasto ÷ cliques no link">
              CPC
            </TableHead>
            <TableHead className="text-right" title="Visualizações da página de destino">
              LPV
            </TableHead>
            <TableHead className="text-right" title="Visualizações da página de destino ÷ cliques ÚNICOS no link (não cliques totais).">
              Connect Rate
            </TableHead>
            {isEcommerce && (
              <>
                <TableHead className="text-right" title="Adições ao carrinho">
                  Carrinho
                </TableHead>
                <TableHead className="text-right" title="Adições ao carrinho ÷ LPV">
                  Taxa carrinho
                </TableHead>
                <TableHead className="text-right" title="Finalizações de compra iniciadas">
                  Checkout
                </TableHead>
                <TableHead className="text-right" title="Checkout ÷ adições ao carrinho">
                  Taxa checkout
                </TableHead>
              </>
            )}
            {isWhatsapp && (
              <>
                <TableHead className="text-right" title="Conversas por mensagem iniciadas">
                  Conversas iniciadas
                </TableHead>
                <TableHead className="text-right" title="Gasto ÷ conversas iniciadas">
                  Custo/conversa
                </TableHead>
                <TableHead className="text-right" title="Conversas iniciadas ÷ cliques no link">
                  Taxa mensagens
                </TableHead>
              </>
            )}
            {isContent && (
              <TableHead className="text-right" title="Reações + comentários + salvamentos + compartilhamentos — a API não separa por tipo">
                Engajamento
              </TableHead>
            )}
            {isContent && (
              <TableHead className="text-right" title="Gasto ÷ engajamento">
                Custo/engaj.
              </TableHead>
            )}
            {isContent && (
              <TableHead className="text-right" title="Reproduções do vídeo por pelo menos 3 segundos (action_type video_view)">
                Vídeo Views
              </TableHead>
            )}
            {isContent && (
              <TableHead className="text-right" title="Vídeo Views ÷ impressões — quão bem o início do vídeo prende a atenção">
                Hook Rate
              </TableHead>
            )}
            {isContent && (
              <TableHead className="text-right" title="Gasto ÷ Vídeo Views">
                CPV
              </TableHead>
            )}
            {isEcommerceTag && (
              <>
                <TableHead className="text-right">Receita</TableHead>
                <TableHead className="text-right" title="Valor de conversão ÷ gasto">
                  ROAS
                </TableHead>
                <TableHead className="text-right" title="Valor de conversão ÷ compras">
                  Ticket médio
                </TableHead>
              </>
            )}
          </TableRow>
        </TableHeader>
        <TableBody>
          {loading &&
            Array.from({ length: 4 }).map((_, i) => (
              <TableRow key={i}>
                <TableCell colSpan={colCount + 1}>
                  <Skeleton className="h-6 w-full" />
                </TableCell>
              </TableRow>
            ))}
          {!loading && rows.length === 0 && (
            <TableRow>
              <TableCell colSpan={colCount + 1} className="py-10 text-center text-sm text-muted-foreground">
                {emptyLabel}
              </TableCell>
            </TableRow>
          )}
          {rows.map((r) => (
            <TableRow key={r.key}>
              <TableCell className="max-w-72 truncate font-medium" title={r.name}>{r.name}</TableCell>
              {secondaryLabel && (
                <TableCell className="max-w-56 truncate text-muted-foreground" title={r.secondary ?? undefined}>
                  {r.secondary ?? '—'}
                </TableCell>
              )}
              <TableCell>
                <span
                  className={cn(
                    'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-medium',
                    metaStatusTone(r.effectiveStatus) === 'active' && 'border-emerald-200 bg-emerald-50 text-emerald-700',
                    metaStatusTone(r.effectiveStatus) === 'paused' && 'border-gray-200 bg-gray-50 text-gray-600',
                    metaStatusTone(r.effectiveStatus) === 'issue' && 'border-red-200 bg-red-50 text-red-700',
                  )}
                >
                  <span
                    className={cn(
                      'inline-block size-1.5 rounded-full',
                      metaStatusTone(r.effectiveStatus) === 'active' && 'bg-emerald-500',
                      metaStatusTone(r.effectiveStatus) === 'paused' && 'bg-gray-400',
                      metaStatusTone(r.effectiveStatus) === 'issue' && 'bg-red-500',
                    )}
                  />
                  {metaStatusLabel(r.effectiveStatus)}
                </span>
              </TableCell>
              <TableCell className="text-right tabular-nums">{formatMetricValue(r.spend, 'currency', currency)}</TableCell>
              <TableCell className="text-right tabular-nums">
                {r.official?.length ? (
                  r.official.map((o, i) => (
                    <div key={o.label} className={i > 0 ? 'mt-0.5 text-[11px] text-muted-foreground' : undefined}>
                      {formatMetricValue(o.value, 'integer')} <span className="text-[11px] text-muted-foreground">{o.label}</span>
                    </div>
                  ))
                ) : (
                  formatMetricValue(r.results, 'decimal')
                )}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {r.official?.length
                  ? r.official.map((o, i) => (
                      <div key={o.label} className={i > 0 ? 'mt-0.5 text-[11px] text-muted-foreground' : undefined}>
                        {formatMetricValue(o.cost, 'currency', currency)}
                      </div>
                    ))
                  : formatMetricValue(r.cost_per_result, 'currency', currency)}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {r.conversionRate !== null ? r.conversionRate.toFixed(1) + '%' : '—'}
              </TableCell>
              <TableCell className="text-right tabular-nums">{formatMetricValue(r.impressions, 'integer')}</TableCell>
              <TableCell className="text-right tabular-nums">{formatMetricValue(r.cpm, 'currency', currency)}</TableCell>
              <TableCell className="text-right tabular-nums">{formatMetricValue(r.reach ?? null, 'integer')}</TableCell>
              <TableCell className="text-right tabular-nums">{r.frequency != null ? r.frequency.toFixed(2) : '—'}</TableCell>
              <TableCell className="text-right tabular-nums">{formatMetricValue(r.clicks, 'integer')}</TableCell>
              <TableCell className="text-right tabular-nums">{formatMetricValue(r.linkClicks ?? null, 'integer')}</TableCell>
              <TableCell className="text-right tabular-nums">{r.ctr !== null ? r.ctr.toFixed(2) + '%' : '—'}</TableCell>
              <TableCell className="text-right tabular-nums">{formatMetricValue(r.cpc, 'currency', currency)}</TableCell>
              <TableCell className="text-right tabular-nums">{formatMetricValue(r.landingPageViews, 'integer')}</TableCell>
              <TableCell
                className="text-right tabular-nums"
                title={r.landingPageViewRate === null && r.landingPageViewRateReason ? CONNECT_RATE_REASON_LABEL[r.landingPageViewRateReason] : undefined}
              >
                {r.landingPageViewRate !== null ? r.landingPageViewRate.toFixed(1) + '%' : '—'}
              </TableCell>
              {isEcommerce && (
                <>
                  <TableCell className="text-right tabular-nums">{formatMetricValue(r.addToCart, 'integer')}</TableCell>
                  <TableCell className="text-right tabular-nums">{r.cartRate !== null ? r.cartRate.toFixed(1) + '%' : '—'}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatMetricValue(r.initiateCheckout, 'integer')}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {r.checkoutRate !== null ? r.checkoutRate.toFixed(1) + '%' : '—'}
                  </TableCell>
                </>
              )}
              {isWhatsapp && (
                <>
                  <TableCell className="text-right tabular-nums">{formatMetricValue(r.messagingConversations ?? 0, 'integer')}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatMetricValue(r.costPerMessage ?? null, 'currency', currency)}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {r.messagingRate != null ? r.messagingRate.toFixed(1) + '%' : '—'}
                  </TableCell>
                </>
              )}
              {isContent && (
                <TableCell className="text-right tabular-nums">{formatMetricValue(r.engagement ?? 0, 'integer')}</TableCell>
              )}
              {isContent && (
                <TableCell className="text-right tabular-nums">{formatMetricValue(r.costPerEngagement ?? null, 'currency', currency)}</TableCell>
              )}
              {isContent && (
                <TableCell className="text-right tabular-nums">{formatMetricValue(r.videoPlays ?? 0, 'integer')}</TableCell>
              )}
              {isContent && (
                <TableCell className="text-right tabular-nums">{r.hookRate !== null && r.hookRate !== undefined ? r.hookRate.toFixed(1) + '%' : '—'}</TableCell>
              )}
              {isContent && (
                <TableCell className="text-right tabular-nums">{formatMetricValue(r.cpv ?? null, 'currency', currency)}</TableCell>
              )}
              {isEcommerceTag && (
                <>
                  <TableCell className="text-right tabular-nums">{formatMetricValue(r.purchaseValue ?? null, 'currency', currency)}</TableCell>
                  <TableCell className="text-right tabular-nums">{r.roas != null ? r.roas.toFixed(2) : '—'}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatMetricValue(r.avgTicket ?? null, 'currency', currency)}</TableCell>
                </>
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
