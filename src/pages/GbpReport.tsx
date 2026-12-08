import { useMemo, type ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, Printer, Star } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import {
  getGbpDailyMetrics,
  getGbpLocation,
  getGbpProfileHealth,
  getGbpReviewSummaries,
  getGbpSearchKeywords,
  getGbpSnapshots,
} from '@/lib/api'
import { formatMetricValue } from '@/lib/metrics'

function isoDaysAgo(days: number) {
  const d = new Date()
  d.setDate(d.getDate() - days)
  return d.toISOString().slice(0, 10)
}

export default function GbpReport() {
  const { id } = useParams<{ id: string }>()
  const locationId = Number(id)

  const locationQuery = useQuery({ queryKey: ['gbp-location', locationId], queryFn: () => getGbpLocation(locationId), enabled: Number.isFinite(locationId) })
  const healthQuery = useQuery({ queryKey: ['gbp-profile-health'], queryFn: getGbpProfileHealth, enabled: Number.isFinite(locationId) })
  const summaryQuery = useQuery({ queryKey: ['gbp-review-summaries'], queryFn: getGbpReviewSummaries, enabled: Number.isFinite(locationId) })
  const metricsQuery = useQuery({
    queryKey: ['gbp-report-metrics', locationId],
    queryFn: () => getGbpDailyMetrics(locationId, isoDaysAgo(30), isoDaysAgo(0)),
    enabled: Number.isFinite(locationId),
  })
  const keywordsQuery = useQuery({ queryKey: ['gbp-keywords', locationId], queryFn: () => getGbpSearchKeywords(locationId), enabled: Number.isFinite(locationId) })
  const snapshotsQuery = useQuery({ queryKey: ['gbp-snapshots', locationId], queryFn: () => getGbpSnapshots(locationId), enabled: Number.isFinite(locationId) })

  const loc = locationQuery.data
  const health = healthQuery.data?.find((h) => h.gmb_location_id === locationId)
  const summary = summaryQuery.data?.find((s) => s.gmb_location_id === locationId)

  const totals = useMemo(() => {
    const rows = metricsQuery.data ?? []
    const sum = (f: (r: (typeof rows)[number]) => number) => rows.reduce((a, r) => a + (Number(f(r)) || 0), 0)
    return {
      views: sum((r) => r.impressions_desktop_maps + r.impressions_desktop_search + r.impressions_mobile_maps + r.impressions_mobile_search),
      calls: sum((r) => r.call_clicks),
      directions: sum((r) => r.direction_requests),
      website: sum((r) => r.website_clicks),
      conversations: sum((r) => r.conversations),
    }
  }, [metricsQuery.data])

  const keywordMonth = keywordsQuery.data?.[0]?.month
  const topKeywords = (keywordsQuery.data ?? []).filter((k) => k.month === keywordMonth).slice(0, 15)
  const previous = snapshotsQuery.data?.[1]
  const latestSnapshot = snapshotsQuery.data?.[0]

  if (locationQuery.isLoading) return <div className="p-8"><Skeleton className="h-40 w-full" /></div>
  if (!loc) return <div className="p-8 text-sm">Localização não encontrada.</div>

  const dateLabel = new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' })

  return (
    <div className="mx-auto max-w-4xl bg-background p-6 text-foreground print:max-w-none print:p-0">
      <div className="mb-4 flex items-center justify-between gap-3 print:hidden">
        <Link to={`/gbp/${locationId}`} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" /> Voltar
        </Link>
        <Button size="sm" onClick={() => window.print()}>
          <Printer className="size-3.5" /> Imprimir / salvar PDF
        </Button>
      </div>

      <header className="mb-6 border-b pb-4">
        <div className="text-xs uppercase tracking-wide text-muted-foreground">Relatório de Google Meu Negócio · Sua Agência</div>
        <h1 className="mt-1 text-2xl font-semibold">{loc.title}</h1>
        <p className="text-sm text-muted-foreground">
          {[loc.locality, loc.administrative_area].filter(Boolean).join(' · ')} · Gerado em {dateLabel}
        </p>
      </header>

      <section className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Saúde do perfil" value={health ? `${Math.round(health.profile_score)}%` : '—'} />
        <Stat
          label="Nota média"
          value={summary?.avg_rating != null ? summary.avg_rating.toFixed(2).replace('.', ',') : '—'}
          icon={<Star className="size-4 fill-amber-400 text-amber-400" />}
        />
        <Stat label="Avaliações" value={String(summary?.total_reviews ?? 0)} />
        <Stat label="Sem resposta" value={String(summary?.unanswered ?? 0)} />
      </section>

      <section className="mb-6">
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">Desempenho nos últimos 30 dias</h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
          <Stat label="Visualizações" value={formatMetricValue(totals.views, 'integer')} />
          <Stat label="Ligações" value={formatMetricValue(totals.calls, 'integer')} />
          <Stat label="Rotas pedidas" value={formatMetricValue(totals.directions, 'integer')} />
          <Stat label="Cliques no site" value={formatMetricValue(totals.website, 'integer')} />
          <Stat label="Conversas" value={formatMetricValue(totals.conversations, 'integer')} />
        </div>
      </section>

      <section className="mb-6">
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">Saúde do perfil</h2>
        <ul className="grid gap-1 text-sm md:grid-cols-2">
          {(health?.checks ?? []).map((c) => (
            <li key={c.key}>
              <span className={c.ok ? 'text-emerald-700' : 'text-red-600'}>{c.ok ? '✔' : '✘'}</span> {c.label}
              {!c.ok && <span className="block pl-5 text-xs text-muted-foreground">{c.tip}</span>}
            </li>
          ))}
        </ul>
      </section>

      <section className="mb-6">
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">Palavras-chave mais buscadas</h2>
        {topKeywords.length === 0 ? (
          <p className="text-sm text-muted-foreground">Sem dados de palavras-chave ainda.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-xs text-muted-foreground">
                <th className="py-1">Palavra-chave</th>
                <th className="py-1 text-right">Impressões</th>
              </tr>
            </thead>
            <tbody>
              {topKeywords.map((k) => (
                <tr key={k.keyword} className="border-b">
                  <td className="py-1">{k.keyword}</td>
                  <td className="py-1 text-right tabular-nums">{k.below_threshold ? 'menos de 15' : formatMetricValue(k.impressions, 'integer')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section>
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">Evolução desde a última análise</h2>
        {latestSnapshot && previous ? (
          <ul className="space-y-1 text-sm">
            <li>Saúde do perfil: {formatDelta(previous.profile_score, latestSnapshot.profile_score, '%')}</li>
            <li>Avaliações: {formatDelta(previous.reviews.total_reviews, latestSnapshot.reviews.total_reviews, '')}</li>
            <li>Sem resposta: {formatDelta(previous.reviews.unanswered, latestSnapshot.reviews.unanswered, '')}</li>
            <li>Visualizações (30 dias): {formatDelta(previous.metrics_30d.views, latestSnapshot.metrics_30d.views, '')}</li>
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">Salve pelo menos duas análises na aba Ferramentas para comparar a evolução.</p>
        )}
      </section>
    </div>
  )
}

function formatDelta(prev: number | null, curr: number | null, suffix: string) {
  if (prev == null || curr == null) return '—'
  const d = Math.round((curr - prev) * 10) / 10
  const arrow = d > 0 ? '↑' : d < 0 ? '↓' : '='
  return `${Math.round(curr * 10) / 10}${suffix} (${arrow} ${d > 0 ? '+' : ''}${d}${suffix})`
}

function Stat({ label, value, icon }: { label: string; value: string; icon?: ReactNode }) {
  return (
    <div className="rounded-md border p-3">
      <div className="flex items-center gap-1 text-lg font-semibold tabular-nums">
        {icon}
        {value}
      </div>
      <div className="text-xs text-muted-foreground">{label}</div>
    </div>
  )
}
