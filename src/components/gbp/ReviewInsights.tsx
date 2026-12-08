import { useMemo } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, Rocket, Sparkles, Tag, ThumbsDown, ThumbsUp } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { createGbpAiJob, getGbpAiJobs } from '@/lib/api'
import { reviewPt } from '@/lib/gbp/text'
import { SectionCard } from '@/components/gbp/ReviewAnalysisBody'

interface Highlight { title: string; explanation: string; quotes: string[] }
interface Side { summary: string; highlights3: string[]; highlights: Highlight[] }
interface Insights {
  positive: Side
  negative: Side
  products: { name: string; attributes: string[] }[]
  opportunities: { title: string; benefit: string }[]
}

type ReviewText = { star_rating: number | null; comment: string | null }

const MIN_CHARS = 400
const MIN_REVIEWS = 5

const POSITIVE_LABELS = ['★ Principal encanto', '🏆 Diferencial competitivo', '💡 Recomendação nº1']
const NEGATIVE_LABELS = ['⚠ Principal queixa', '🔻 Ponto crítico', '🛠 Ação recomendada']

// Insights com IA (doc 21, 7.6). As citações são só trechos reais das avaliações (o executor descarta as demais).
export function ReviewInsights({ locationId, reviews }: { locationId: number; reviews: ReviewText[] }) {
  const queryClient = useQueryClient()
  const jobs = useQuery({
    queryKey: ['gbp-review-insight-jobs', locationId],
    queryFn: () => getGbpAiJobs(locationId, 'review_insights'),
    refetchInterval: (q) => {
      const s = q.state.data?.[0]?.status
      return s === 'pending' || s === 'running' ? 3000 : false
    },
  })
  const latest = jobs.data?.[0]
  // Normaliza: análises geradas antes do campo `highlights3` existir não trazem esse array.
  const normalizeSide = (s: Partial<Side> | undefined): Side => ({ summary: s?.summary ?? '', highlights3: s?.highlights3 ?? [], highlights: s?.highlights ?? [] })
  const rawInsights = latest?.status === 'done' ? (latest.result as Partial<Insights> | null) : null
  const insights: Insights | null = rawInsights
    ? { positive: normalizeSide(rawInsights.positive), negative: normalizeSide(rawInsights.negative), products: rawInsights.products ?? [], opportunities: rawInsights.opportunities ?? [] }
    : null

  const payload = useMemo(() => {
    const clip = (t: string) => t.trim().slice(0, 400)
    const positive = reviews.filter((r) => (r.star_rating ?? 0) >= 4 && reviewPt(r)).slice(0, 60).map((r) => clip(reviewPt(r)!))
    const negative = reviews.filter((r) => (r.star_rating ?? 9) <= 3 && reviewPt(r)).slice(0, 60).map((r) => clip(reviewPt(r)!))
    return { positive, negative }
  }, [reviews])

  const start = useMutation({
    mutationFn: () => createGbpAiJob(locationId, 'review_insights', payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['gbp-review-insight-jobs', locationId] }),
  })

  const busy = latest?.status === 'pending' || latest?.status === 'running'
  const noText = payload.positive.length + payload.negative.length === 0

  const enoughData = (texts: string[]) => texts.length >= MIN_REVIEWS && texts.reduce((a, t) => a + t.length, 0) >= MIN_CHARS
  const charsOf = (texts: string[]) => texts.reduce((a, t) => a + t.length, 0)

  return (
    <div className="space-y-6" aria-labelledby="ai-title">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <h2 id="ai-title" className="text-xl font-bold text-foreground">Insights com IA</h2>
        <Button size="sm" onClick={() => start.mutate()} disabled={busy || start.isPending || noText}>
          <Sparkles className="size-3.5" aria-hidden /> {busy ? 'Analisando…' : insights ? 'Atualizar análise' : 'Gerar análise'}
        </Button>
      </div>
      {noText && <p className="text-sm text-muted-foreground">Não há avaliações com comentário para analisar.</p>}
      {busy && <Skeleton className="h-32 w-full" />}
      {latest?.status === 'error' && <p role="alert" className="text-sm text-red-600">Falhou: {latest.error}</p>}
      {!insights && !busy && latest?.status !== 'error' && !noText && (
        <p className="text-sm text-muted-foreground">Gere a análise para ver os temas, com citações das próprias avaliações.</p>
      )}

      {insights && (
        <>
          <InsightSide
            tone="purple"
            icon={<ThumbsUp className="size-6 fill-white" aria-hidden />}
            title="Insights positivos (4–5★)"
            side={insights.positive}
            labels={POSITIVE_LABELS}
            enough={enoughData(payload.positive)}
            chars={charsOf(payload.positive)}
            products={insights.products}
            opportunities={insights.opportunities}
          />
          <InsightSide
            tone="red"
            icon={<ThumbsDown className="size-6 fill-white" aria-hidden />}
            title="Insights negativos (1–3★)"
            side={insights.negative}
            labels={NEGATIVE_LABELS}
            enough={enoughData(payload.negative)}
            chars={charsOf(payload.negative)}
          />
        </>
      )}
    </div>
  )
}

const TONE = {
  purple: {
    header: 'linear-gradient(135deg,#8300CC,#A11EEA)',
    text: '#8300CC',
    border: '#8300CC',
    pill: 'border-[#8300CC] text-[#8300CC]',
    aspectIcon: '💜',
  },
  red: {
    header: 'linear-gradient(135deg,#D33D44,#B91C1C)',
    text: '#D33D44',
    border: '#D33D44',
    pill: 'border-[#D33D44] text-[#D33D44]',
    aspectIcon: '❤️‍🩹',
  },
} as const

function InsightSide({
  tone,
  icon,
  title,
  side,
  labels,
  enough,
  chars,
  products,
  opportunities,
}: {
  tone: 'purple' | 'red'
  icon: React.ReactNode
  title: string
  side: Side
  labels: string[]
  enough: boolean
  chars: number
  products?: Insights['products']
  opportunities?: Insights['opportunities']
}) {
  const c = TONE[tone]
  return (
    <div className="space-y-6">
      <section className="flex items-center gap-3 rounded-[24px] bg-card/95 p-6 shadow-[0_4px_20px_rgba(0,0,0,.08)] sm:p-[30px]">
        <span className="flex size-14 shrink-0 items-center justify-center rounded-xl text-white" style={{ background: c.header }}>{icon}</span>
        <h3 className="text-xl font-bold text-foreground">{title}</h3>
      </section>

      {!enough ? (
        <SectionCard>
          <div className="flex flex-col items-center gap-2 py-6 text-center">
            <span className="flex size-12 items-center justify-center rounded-full bg-amber-100 text-amber-600"><AlertTriangle className="size-6" aria-hidden /></span>
            <p className="text-base font-bold text-foreground">Não há informações suficientes para a análise</p>
            <p className="text-xs text-muted-foreground">Apenas {chars} caracteres disponíveis. Mínimo: {MIN_CHARS}.</p>
          </div>
        </SectionCard>
      ) : (
        <>
          <SectionCard title="Resumo das avaliações">
            <p className="text-sm leading-relaxed text-[#4A5568]">{side.summary}</p>
            {side.highlights3.length > 0 && (
              <div className="grid gap-4 sm:grid-cols-3">
                {side.highlights3.map((text, i) => (
                  <div key={i} className="rounded-2xl bg-white p-5 shadow-[0_4px_20px_rgba(0,0,0,.08)]">
                    <div className="text-[12px] font-semibold uppercase tracking-wide text-[#718096]">{labels[i] ?? ''}</div>
                    <p className="mt-1.5 text-[13px] font-semibold text-[#2D3748]">{text}</p>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>

          {side.highlights.length > 0 && (
            <SectionCard title={tone === 'purple' ? 'Aspectos mais elogiados' : 'Problemas identificados'}>
              <div className="grid gap-4 sm:grid-cols-3">
                {side.highlights.map((h, i) => (
                  <div key={i} className="rounded-2xl border border-[#E2E8F0] p-5">
                    <div className="flex items-center gap-1.5 text-[15px] font-bold text-[#2D3748]">
                      <span>{c.aspectIcon}</span> {h.title}
                    </div>
                    {h.explanation && <p className="mt-1 text-[13px] text-[#4A5568]">{h.explanation}</p>}
                    {h.quotes.length > 0 && (
                      <div className="mt-3 space-y-2">
                        <div className="text-[11px] font-bold uppercase tracking-wide" style={{ color: c.text }}>Citações:</div>
                        {h.quotes.map((q, j) => (
                          <blockquote key={j} className="rounded-lg bg-white px-3.5 py-2 text-[13px] italic text-[#4A5568] shadow-[0_2px_8px_rgba(0,0,0,.06)]" style={{ borderLeft: `3px solid ${c.border}` }}>
                            “{q}”
                          </blockquote>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </SectionCard>
          )}

          {products && products.length > 0 && (
            <SectionCard title="Produtos citados">
              <div className="grid gap-4 sm:grid-cols-2">
                {products.map((p) => (
                  <div key={p.name} className="rounded-2xl border border-[#E2E8F0] p-5">
                    <div className="flex items-center gap-1.5 text-[15px] font-bold text-[#2D3748]"><Tag className="size-4" style={{ color: c.text }} aria-hidden /> {p.name}</div>
                    {p.attributes.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {p.attributes.map((a) => (
                          <span key={a} className={`rounded-2xl border-2 px-3.5 py-1.5 text-xs font-semibold ${c.pill}`}>{a}</span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </SectionCard>
          )}

          {opportunities && opportunities.length > 0 && (
            <SectionCard title="Oportunidades">
              <div className="grid gap-4 sm:grid-cols-3">
                {opportunities.map((o, i) => (
                  <div key={i} className="rounded-2xl border border-[#E2E8F0] p-5">
                    <div className="flex items-center gap-1.5 text-sm font-bold text-[#2D3748]"><Rocket className="size-4" style={{ color: c.text }} aria-hidden /> {o.title}</div>
                    <p className="mt-1 text-[13px] text-[#4A5568]">{o.benefit}</p>
                  </div>
                ))}
              </div>
            </SectionCard>
          )}
        </>
      )}
    </div>
  )
}
