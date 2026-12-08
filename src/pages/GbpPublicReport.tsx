import { useEffect } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Printer, MapPin, Star, ExternalLink } from 'lucide-react'
import { getGbpPublicReport } from '@/lib/api'
import { CriteriaList } from '@/components/gbp-check/CriteriaList'
import { Gauge } from '@/components/gbp-check/Gauge'
import { EvolutionChart } from '@/components/gbp-check/EvolutionChart'
import { BAND_LABEL, BAND_TEXT } from '@/components/gbp-check/bands'
import { Skeleton } from '@/components/ui/skeleton'
import brand from '@/lib/gbp/brand.config.json'
import type { GbpCriterionMeta, GbpHealthCheckItem } from '@/types'

// Relatório somente leitura para o cliente, acessado por link com validade.
export default function GbpPublicReport() {
  const { token = '' } = useParams<{ token: string }>()
  const [params] = useSearchParams()
  const report = useQuery({ queryKey: ['gbp-public-report', token], queryFn: () => getGbpPublicReport(token), enabled: !!token, retry: false })

  useEffect(() => {
    if (params.get('print') === '1' && report.data) {
      const t = window.setTimeout(() => window.print(), 400)
      return () => window.clearTimeout(t)
    }
  }, [params, report.data])

  if (report.isLoading) {
    return (
      <div className="mx-auto max-w-4xl p-6">
        <Skeleton className="h-96 w-full" />
      </div>
    )
  }
  if (!report.data) {
    return (
      <div className="mx-auto max-w-md p-10 text-center">
        <h1 className="text-lg font-semibold">Link indisponível</h1>
        <p className="mt-2 text-sm text-muted-foreground">Este relatório expirou ou foi revogado. Peça um novo link à {brand.agencyName}.</p>
      </div>
    )
  }

  const r = report.data
  const score = r.check ? Math.round(r.check.score) : null
  const band = r.check?.band ?? 'weak'
  const counts = {
    weak: r.check?.items.filter((i) => i.status < 50).length ?? 0,
    fair: r.check?.items.filter((i) => i.status >= 50 && i.status < 80).length ?? 0,
    good: r.check?.items.filter((i) => i.status >= 80).length ?? 0,
  }
  const items: GbpHealthCheckItem[] =
    r.check?.items.map((i, idx) => ({
      id: idx,
      health_check_id: 0,
      criterion_key: i.key,
      status: i.status,
      current_value: i.current,
      recommended_value: i.recommended,
      message: i.message,
      action: i.action,
    })) ?? []
  const meta: GbpCriterionMeta[] = r.check?.items.map((i, idx) => ({ key: i.key, name: i.name, why: i.why, category: '', sort_order: idx })) ?? []
  const history = r.history.map((h, idx) => ({ id: idx, gmb_location_id: 0, snapshot_id: 0, score: h.score, band: 'fair' as const, rules_version: 1, created_at: h.createdAt }))

  return (
    <div className="min-h-screen bg-background text-foreground" style={{ ['--brand' as string]: brand.primaryColor }}>
      <header className="flex items-center justify-between gap-3 border-b px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <img src={brand.logoUrl} alt={brand.agencyName} className="h-8 w-auto" />
          <span className="text-sm font-semibold">{brand.agencyName}</span>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium print:hidden"
        >
          <Printer className="size-3.5" aria-hidden /> Baixar PDF
        </button>
      </header>

      <main className="mx-auto max-w-4xl space-y-6 p-4 sm:p-6">
        <section className="space-y-2">
          <div className="text-xs uppercase tracking-wide text-muted-foreground">Diagnóstico do perfil no Google</div>
          <h1 className="text-2xl font-semibold">{r.location.title}</h1>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
            {r.location.category && <span>{r.location.category}</span>}
            {(r.location.locality || r.location.administrativeArea) && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="size-3.5" aria-hidden />
                {[r.location.locality, r.location.administrativeArea].filter(Boolean).join(' · ')}
              </span>
            )}
            <span className="inline-flex items-center gap-1">
              <Star className="size-3.5 fill-amber-400 text-amber-400" aria-hidden />
              {r.reviews.average != null ? r.reviews.average.toFixed(2).replace('.', ',') : '—'} ({r.reviews.total} avaliações)
            </span>
          </div>
          {r.location.mapsUrl && (
            <a href={r.location.mapsUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm text-primary hover:underline">
              Ver no Google Maps <ExternalLink className="size-3" aria-hidden />
            </a>
          )}
        </section>

        {score !== null && r.check && (
          <section className="rounded-lg border bg-card p-4 sm:p-6">
            <div className="grid gap-6 md:grid-cols-[auto_1fr] md:items-center">
              <Gauge score={score} />
              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-3">
                  {(
                    [
                      { key: 'weak', label: 'Fraco', value: counts.weak },
                      { key: 'fair', label: 'Razoável', value: counts.fair },
                      { key: 'good', label: 'Bom', value: counts.good },
                    ] as const
                  ).map((c) => (
                    <div key={c.key} className="rounded-md border p-3 text-center">
                      <div className={`text-2xl font-bold tabular-nums ${BAND_TEXT[c.key]}`}>{c.value}</div>
                      <div className="text-xs text-muted-foreground">{c.label}</div>
                    </div>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">
                  Faixa atual: <strong className={BAND_TEXT[band]}>{BAND_LABEL[band]}</strong>. Análise de{' '}
                  {new Date(r.check.createdAt).toLocaleDateString('pt-BR')}. Este link expira em{' '}
                  {new Date(r.expiresAt).toLocaleDateString('pt-BR')}.
                </p>
              </div>
            </div>
          </section>
        )}

        {items.length > 0 && <CriteriaList items={items} meta={meta} />}

        {history.length > 1 && (
          <section className="rounded-lg border bg-card p-4 sm:p-6">
            <h2 className="mb-3 text-base font-semibold">Evolução da nota</h2>
            <EvolutionChart checks={history} />
          </section>
        )}

        <footer className="border-t pt-4 text-xs text-muted-foreground">
          {brand.contact} · Relatório gerado em {new Date().toLocaleDateString('pt-BR')}
        </footer>
      </main>
    </div>
  )
}
