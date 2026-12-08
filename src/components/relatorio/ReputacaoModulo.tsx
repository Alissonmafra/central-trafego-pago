import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { getGbpReviewsFull, getReputationAnalyses, requestReputationStart, type ReputationAnalysisRow, type ReputationResult, type ReputationStartResponse } from '@/lib/api'
import {
  FREQUENCY_COLS,
  RISK_BAND_LABEL,
  RISK_ROWS,
  countLongReviews,
  countRisksByCell,
  starBuckets,
  reputationStatusLabel,
  riskBand,
  riskScore,
} from '@/lib/relatorio/reputacao'

const REQUIRED_LONG_REVIEWS = 50
const POLL_MS = 3_000
const POLL_WINDOW_MS = 180_000

const RISK_CELL_CLASS: Record<string, string> = {
  critico: 'bg-red-600 text-white',
  alto: 'bg-orange-400 text-white',
  medio: 'bg-amber-200 text-amber-900',
  baixo: 'bg-emerald-100 text-emerald-900',
}

const SENTIMENT_LABEL = { positive: 'Positivo', neutral: 'Neutro', negative: 'Negativo' } as const
const TIPS = [
  'Peça avaliações a clientes satisfeitos, logo após o atendimento.',
  'Responda todas as avaliações, inclusive as curtas.',
  'Use um QR code ou o link direto de avaliação na loja e nos materiais.',
  'Incentive o cliente a contar a experiência com detalhes.',
]

function isInProgress(row: ReputationAnalysisRow | undefined) {
  if (!row || (row.status !== 'pending' && row.status !== 'processing')) return false
  return Date.now() - Date.parse(row.created_at) < POLL_WINDOW_MS
}

function ProgressBar({ value, max }: { value: number; max: number }) {
  const pct = Math.min(100, Math.round((value / max) * 100))
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuemin={0} aria-valuemax={max} aria-valuenow={value}>
      <div className="h-full bg-primary transition-all" style={{ width: `${pct}%` }} />
    </div>
  )
}

export function ReputacaoResultado({ result, reviewCount, stars }: { result: ReputationResult; reviewCount: number | null; stars?: { five: number; mid: number; low: number } }) {
  const [tab, setTab] = useState<'positive' | 'neutral' | 'negative'>('negative')
  const cells = useMemo(() => countRisksByCell(result.risks), [result.risks])

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-[220px_1fr]">
        <div className="rounded-lg border bg-card p-4 text-center">
          <div className="text-xs uppercase tracking-wide text-muted-foreground">Pontuação de reputação</div>
          <div className="text-4xl font-bold tabular-nums">{Math.round(result.score)}</div>
          <div className="text-sm font-semibold">{reputationStatusLabel(result.status)}</div>
          <p className="mt-1 text-xs text-muted-foreground">{result.status_message}</p>
          <p className="mt-2 text-xs text-muted-foreground">{reviewCount ?? 0} avaliações analisadas</p>
          {stars && (
            <div className="mt-3 grid grid-cols-3 gap-1 text-xs">
              <div className="rounded border p-1"><div className="font-semibold">{stars.five}</div>5★</div>
              <div className="rounded border p-1"><div className="font-semibold">{stars.mid}</div>3–4★</div>
              <div className="rounded border p-1"><div className="font-semibold">{stars.low}</div>1–2★</div>
            </div>
          )}
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-lg border bg-card p-4">
            <div className="text-sm font-semibold">Pontos fortes</div>
            <ul className="mt-2 list-inside list-disc space-y-1 text-sm">
              {result.strengths.map((s) => <li key={s}>{s}</li>)}
            </ul>
          </div>
          <div className="rounded-lg border bg-card p-4">
            <div className="text-sm font-semibold">Vulnerabilidades</div>
            <ul className="mt-2 list-inside list-disc space-y-1 text-sm">
              {result.vulnerabilities.map((s) => <li key={s}>{s}</li>)}
            </ul>
          </div>
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex gap-2" role="tablist" aria-label="Sentimento">
          {(Object.keys(SENTIMENT_LABEL) as (keyof typeof SENTIMENT_LABEL)[]).map((k) => (
            <Button key={k} size="sm" variant={tab === k ? 'default' : 'outline'} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>
              {SENTIMENT_LABEL[k]}
            </Button>
          ))}
        </div>
        {(Object.keys(SENTIMENT_LABEL) as (keyof typeof SENTIMENT_LABEL)[]).map((k) => {
          const s = result.sentiment[k]
          return (
            <div key={k} className={`rounded-lg border bg-card p-4 space-y-3 ${tab === k ? '' : 'hidden'} print:block`}>
              <div className="text-sm font-semibold print:mb-1">Sentimento {SENTIMENT_LABEL[k].toLowerCase()}</div>
              <p className="text-sm">{s.summary}</p>
              {s.emotions.length > 0 && <p className="text-xs text-muted-foreground">Emoções: {s.emotions.join(', ')}</p>}
              {s.themes.map((t) => (
                <div key={t.name} className="rounded-md border p-3">
                  <div className="text-sm font-medium">{t.name} <span className="text-xs text-muted-foreground">({t.mentions} menções)</span></div>
                  {t.quotes.map((q) => <blockquote key={q} className="mt-1 border-l-2 pl-2 text-xs italic text-muted-foreground">“{q}”</blockquote>)}
                </div>
              ))}
            </div>
          )
        })}
      </div>

      <div className="space-y-3">
        <h3 className="text-sm font-semibold">Matriz de riscos</h3>
        <div className="overflow-x-auto">
          <table className="w-full max-w-md text-center text-xs">
            <thead>
              <tr>
                <th className="p-1 text-left font-medium text-muted-foreground">Risco ↓ / Frequência →</th>
                {FREQUENCY_COLS.map((f) => <th key={f} className="p-1 font-medium capitalize">{f === 'media' ? 'média' : f}</th>)}
              </tr>
            </thead>
            <tbody>
              {RISK_ROWS.map((risk) => (
                <tr key={risk}>
                  <td className="p-1 text-left capitalize">{risk}</td>
                  {FREQUENCY_COLS.map((freq) => {
                    const score = riskScore(risk, freq)
                    const band = riskBand(score)
                    const n = cells.get(`${risk}|${freq}`) ?? 0
                    return (
                      <td key={freq} className="p-1">
                        <div className={`flex h-10 items-center justify-center rounded font-semibold tabular-nums ${RISK_CELL_CLASS[band]}`} title={`${RISK_BAND_LABEL[band]} (${score})`}>
                          {n || ''}
                        </div>
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ul className="space-y-2">
          {result.risks.map((r) => {
            const band = riskBand(riskScore(r.risk, r.frequency))
            return (
              <li key={r.issue} className="rounded-md border p-3 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{r.issue}</span>
                  <span className={`rounded px-1.5 py-0.5 text-xs font-semibold ${RISK_CELL_CLASS[band]}`}>{RISK_BAND_LABEL[band]}</span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">Ação sugerida: {r.action}</p>
                {r.quotes.map((q) => <blockquote key={q} className="mt-1 border-l-2 pl-2 text-xs italic text-muted-foreground">“{q}”</blockquote>)}
              </li>
            )
          })}
        </ul>
      </div>

      {result.opportunities.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-sm font-semibold">Oportunidades</h3>
          <ul className="space-y-2 text-sm">
            {result.opportunities.map((o) => <li key={o.title}><span className="font-medium">{o.title}:</span> {o.benefit}</li>)}
          </ul>
        </div>
      )}

      {result.products_mentioned.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-sm font-semibold">Produtos e serviços citados</h3>
          <ul className="space-y-1 text-sm">
            {result.products_mentioned.map((p) => <li key={p.name}><span className="font-medium">{p.name}</span>{p.attributes.length > 0 && <span className="text-muted-foreground"> — {p.attributes.join(', ')}</span>}</li>)}
          </ul>
        </div>
      )}

      <div className="space-y-2">
        <h3 className="text-sm font-semibold">Análise contextual</h3>
        {result.context_analysis.split(/\n+/).filter(Boolean).map((p, i) => <p key={i} className="text-sm text-muted-foreground">{p}</p>)}
      </div>
    </div>
  )
}

export function ReputacaoModulo({ locationId, period }: { locationId: number; period: string }) {
  const queryClient = useQueryClient()
  const periodDays = period === 'tudo' ? null : Number(period)
  const [insufficient, setInsufficient] = useState<{ count: number } | null>(null)

  const analyses = useQuery({
    queryKey: ['reputation-analyses', locationId],
    queryFn: () => getReputationAnalyses(locationId),
    refetchInterval: (q) => (isInProgress(q.state.data?.[0]) ? POLL_MS : false),
  })
  const latest = analyses.data?.[0]
  const busy = isInProgress(latest)
  const reviews = useQuery({ queryKey: ['gbp-reviews-full', locationId], queryFn: () => getGbpReviewsFull(locationId, 1000), enabled: locationId > 0 })
  const longNow = useMemo(() => countLongReviews((reviews.data ?? []).map((r) => r.comment_pt || r.comment)), [reviews.data])
  const latestDone = analyses.data?.find((a) => a.status === 'done' && a.result) ?? null
  const minNew = latestDone ? Math.ceil((latestDone.review_count ?? 0) * 1.2) : 0
  const canRegenerate = !latestDone || longNow >= minNew
  const stars = useMemo(() => starBuckets((reviews.data ?? []).map((r) => r.star_rating)), [reviews.data])

  const start = useMutation({
    mutationFn: () => requestReputationStart(locationId, periodDays),
    onSuccess: (res: ReputationStartResponse) => {
      if ('status' in res && res.status === 'insufficient') {
        setInsufficient({ count: res.count })
        return
      }
      setInsufficient(null)
      queryClient.invalidateQueries({ queryKey: ['reputation-analyses', locationId] })
    },
  })

  if (analyses.isLoading) return <Skeleton className="h-64 w-full" />

  if (busy) {
    return (
      <div className="rounded-lg border bg-card p-6 space-y-3">
        <p className="text-sm font-medium">Analisando a reputação com IA…</p>
        <p className="text-xs text-muted-foreground">Coletando avaliações → Analisando sentimentos → Gerando insights. Tempo estimado: até 3 minutos.</p>
      </div>
    )
  }

  if (latest?.status === 'error' || start.isError) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-6 space-y-3 text-sm">
        <p className="font-medium text-red-800">A análise de reputação falhou.</p>
        <p className="text-xs text-red-700">{start.isError ? (start.error as Error).message : (latest?.error ?? 'Erro desconhecido.')}</p>
        <p className="text-xs text-red-700">Possíveis causas: falha na IA, avaliações sem texto suficiente ou limite de uso atingido.</p>
        <Button size="sm" onClick={() => start.mutate()} disabled={start.isPending}>Tentar novamente</Button>
      </div>
    )
  }

  if (insufficient) {
    const missing = Math.max(0, REQUIRED_LONG_REVIEWS - insufficient.count)
    return (
      <div className="rounded-lg border border-dashed bg-card p-6 space-y-4">
        <div>
          <p className="text-sm font-semibold">Dados insuficientes</p>
          <p className="text-xs text-muted-foreground">A análise precisa de pelo menos {REQUIRED_LONG_REVIEWS} avaliações com 10 palavras ou mais.</p>
        </div>
        <div className="space-y-1">
          <div className="flex justify-between text-xs"><span>{insufficient.count} de {REQUIRED_LONG_REVIEWS}</span><span>faltam {missing}</span></div>
          <ProgressBar value={insufficient.count} max={REQUIRED_LONG_REVIEWS} />
        </div>
        <ul className="list-inside list-disc space-y-1 text-sm">
          {TIPS.map((t) => <li key={t}>{t}</li>)}
        </ul>
      </div>
    )
  }

  if (latest?.status === 'done' && latest.result) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>Gerada em {new Date(latest.finished_at ?? latest.created_at).toLocaleString('pt-BR')}</span>
          <div className="flex items-center gap-2">
            {!canRegenerate && <span className="text-xs">Precisa de {minNew} avaliações longas (hoje: {longNow}) para gerar uma nova análise.</span>}
            <Button size="sm" variant="outline" onClick={() => start.mutate()} disabled={start.isPending || !canRegenerate}>Gerar nova análise</Button>
          </div>
        </div>
        <ReputacaoResultado result={latest.result} reviewCount={latest.review_count} stars={stars} />
      </div>
    )
  }

  return (
    <div className="rounded-lg border border-dashed bg-card p-6 space-y-3 text-sm">
      <p>Ainda não há análise de reputação para este local.</p>
      <p className="text-xs text-muted-foreground">A análise usa IA e gera custo. Ela só começa se houver avaliações suficientes.</p>
      <Button size="sm" onClick={() => start.mutate()} disabled={start.isPending}>
        {start.isPending ? 'Verificando…' : 'Gerar análise de reputação'}
      </Button>
    </div>
  )
}
