import { useQuery } from '@tanstack/react-query'
import { Users } from 'lucide-react'
import { getAccountFollowerGrowth } from '@/lib/api'
import { formatMetricValue } from '@/lib/metrics'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { Skeleton } from '@/components/ui/skeleton'

/**
 * Seguidores ganhos por perfil do Instagram vinculado à conta, no período — só aparece quando a
 * conta tem pelo menos um perfil vinculado (report_client_instagram). Não é atribuível a uma
 * campanha específica: a Meta não expõe "follow" como ação de anúncio via API de Insights, então
 * é a variação real do contador de seguidores de cada perfil (orgânico + todas as campanhas da
 * conta juntas), com "custo por seguidor" aproximado pelo gasto de campanhas de engajamento no
 * mesmo período — nunca um dado por campanha como CPL/CPC.
 */
export function FollowerGrowthCard({ accountId, start, end, currency }: { accountId: number; start: string; end: string; currency?: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ['account-follower-growth', accountId, start, end],
    queryFn: () => getAccountFollowerGrowth(accountId, start, end),
    enabled: Number.isFinite(accountId),
  })

  if (isLoading) return <Skeleton className="mb-6 h-32 w-full rounded-lg" />
  if (!data || data.profiles.length === 0) return null

  return (
    <div className="mb-6 rounded-lg border bg-card p-4">
      <div className="mb-3 flex items-center gap-2">
        <Users className="size-4 text-muted-foreground" />
        <h3 className="text-sm font-semibold">Seguidores (Instagram)</h3>
        <Tooltip>
          <TooltipTrigger render={<span className="cursor-default text-xs text-muted-foreground underline decoration-dotted underline-offset-2" />}>
            aproximado
          </TooltipTrigger>
          <TooltipContent side="top" className="max-w-72">
            A Meta não expõe "seguidor conquistado" como ação atribuível a uma campanha específica. Os números abaixo são a variação real do
            contador de seguidores de cada perfil no período (orgânico + todas as campanhas da conta juntas) — o custo por seguidor usa o gasto
            de campanhas de engajamento no mesmo período, não uma atribuição exata por campanha.
          </TooltipContent>
        </Tooltip>
      </div>

      <div className="mb-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {data.profiles.map((p) => (
          <div key={p.instagram_account_id} className="rounded-md border px-3 py-2">
            <div className="truncate text-xs text-muted-foreground" title={p.username ?? undefined}>
              @{p.username ?? '—'}
            </div>
            <div className={`text-sm font-semibold tabular-nums ${p.follower_gain != null && p.follower_gain < 0 ? 'text-red-600' : ''}`}>
              {p.follower_gain != null ? (p.follower_gain > 0 ? '+' : '') + formatMetricValue(p.follower_gain, 'integer') : '—'}
            </div>
            <div className="text-[11px] text-muted-foreground">{formatMetricValue(p.follower_end, 'integer')} seguidores hoje</div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-4 border-t pt-3 text-xs">
        <div>
          <span className="font-semibold tabular-nums">
            {data.total_follower_gain != null ? (data.total_follower_gain > 0 ? '+' : '') + formatMetricValue(data.total_follower_gain, 'integer') : '—'}
          </span>{' '}
          <span className="text-muted-foreground">seguidores no total (todos os perfis)</span>
        </div>
        <div>
          <span className="font-semibold tabular-nums">{formatMetricValue(data.cost_per_follower, 'currency', currency)}</span>{' '}
          <span className="text-muted-foreground">custo por seguidor (aprox.)</span>
        </div>
        <div className="text-muted-foreground">Gasto em engajamento no período: {formatMetricValue(data.engagement_spend, 'currency', currency)}</div>
      </div>
    </div>
  )
}
