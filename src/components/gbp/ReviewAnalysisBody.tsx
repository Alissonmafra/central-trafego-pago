// Corpo da Análise de Avaliações (cards, gráficos, palavras, principais avaliações e IA).
// Compartilhado entre a tela autenticada e o relatório público (PDF).
import { useMemo, useState } from 'react'
import { DonutChart } from '@/components/gbp-check/DonutChart'
import { AreaLineChart } from '@/components/gbp-check/AreaLineChart'
import { ReviewInsights } from '@/components/gbp/ReviewInsights'
import { ExplainButton, ExplainTrigger, useChartExplanations } from '@/components/gbp/ChartExplanations'
import { Dialog, DialogClose, DialogContent } from '@/components/ui/dialog'
import {
  BarChart3, HelpCircle, Image as ImageIcon, MessageCircle, MessageSquare, MessageSquareOff,
  Reply, Star, ThumbsDown, ThumbsUp, User, UserCheck, X,
} from 'lucide-react'
import {
  cardIndicators,
  commentedSplit,
  evolution12Months,
  extractWords,
  imagesSplit,
  likesByStar,
  localGuideSplit,
  ratingDistribution,
  respondedSplit,
  reviewsByPeriod,
  reviewsWithWord,
  topReviews,
  type FullReview,
  type WordChip,
} from '@/lib/gbp/reviews-full'

const fmtPct = (v: number | null) => (v == null ? '—' : `${v.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`)
const fmtNum = (v: number | null) => (v == null ? '—' : v.toLocaleString('pt-BR'))

// Card de seção (doc 21, 7.1): fundo quase-branco, raio 24px, sombra suave, cabeçalho com borda inferior.
export function SectionCard({ title, action, children }: { title?: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="space-y-4 rounded-[24px] bg-card/95 p-6 shadow-[0_4px_20px_rgba(0,0,0,.08)] print:break-inside-avoid sm:p-[30px]">
      {title && (
        <div className="flex items-center justify-between gap-2 border-b-2 border-[#E2E8F0] pb-4">
          <h2 className="text-lg font-bold text-foreground sm:text-xl">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  )
}

function Card({ icon: Icon, label, value, hint, tooltip }: { icon: typeof Star; label: string; value: string; hint?: string; tooltip?: string }) {
  return (
    <div className="flex items-center gap-4 rounded-2xl bg-card/95 p-5 shadow-[0_4px_20px_rgba(0,0,0,.08)]">
      <span className="flex size-14 shrink-0 items-center justify-center rounded-xl text-white shadow-[0_4px_12px_rgba(255,185,0,.3)]" style={{ background: 'linear-gradient(135deg,#FFD93D,#FFB800)' }}>
        <Icon className="size-6" aria-hidden />
      </span>
      <div className="min-w-0">
        <div className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-[#718096]">
          {label}
          {tooltip && <span title={tooltip}><HelpCircle className="size-3" aria-hidden /></span>}
        </div>
        <div className={`font-extrabold tabular-nums text-[#2D3748] ${value.length > 8 ? 'text-base' : 'text-[26px]'}`}>{value}</div>
        {hint && <div className="truncate text-[11px] text-[#A0AEC0]">{hint}</div>}
      </div>
    </div>
  )
}

function ChartCard({ title, chartKey, explanations, children }: { title: string; chartKey: string; explanations: Record<string, string> | null; children: React.ReactNode }) {
  return (
    <SectionCard title={title} action={<ExplainButton chartKey={chartKey} explanations={explanations} />}>
      <div className="min-h-[400px]">{children}</div>
    </SectionCard>
  )
}

function WordChips({ title, words, color, onPick }: { title: string; words: WordChip[]; color: 'emerald' | 'red'; onPick: (w: string) => void }) {
  const cls = color === 'emerald'
    ? 'border border-[rgba(0,170,102,.2)] text-[#00AA66]' : 'border border-[rgba(211,61,68,.2)] text-[#D33D44]'
  const bg = color === 'emerald' ? 'linear-gradient(135deg,#E6F7F0,#D4F1E6)' : 'linear-gradient(135deg,#FFE6E6,#FFD4D4)'
  return (
    <SectionCard title={title}>
      {words.length === 0 ? (
        <p className="text-sm text-muted-foreground">Sem palavras suficientes.</p>
      ) : (
        <div className="flex flex-wrap gap-2.5">
          {words.map((w) => (
            <button key={w.word} type="button" onClick={() => onPick(w.word)} className={`rounded-2xl px-4 py-2 text-sm font-semibold ${cls}`} style={{ background: bg }}>
              {w.word} <span className="ml-1 rounded-full bg-white/80 px-2 py-0.5 text-xs font-bold">{w.count}</span>
            </button>
          ))}
        </div>
      )}
    </SectionCard>
  )
}

function stars(n: number | null) {
  if (n == null) return '—'
  return '★'.repeat(Math.round(n)) + '☆'.repeat(5 - Math.round(n))
}

function relativeDate(iso: string | null) {
  if (!iso) return '—'
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000)
  if (days < 30) return `${days} dia${days === 1 ? '' : 's'} atrás`
  if (days < 365) { const m = Math.round(days / 30); return `${m} ${m === 1 ? 'mês' : 'meses'} atrás` }
  const y = Math.round(days / 365)
  return `${y} ${y === 1 ? 'ano' : 'anos'} atrás`
}

function highlightText(text: string, word?: string, color?: 'emerald' | 'red') {
  if (!word) return text
  const re = new RegExp(`(${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'giu')
  const cls = color === 'red' ? 'font-bold text-[#D33D44]' : 'font-bold text-[#00AA66]'
  return text.split(re).map((part, i) => (i % 2 === 1 ? <mark key={i} className={`bg-transparent ${cls}`}>{part}</mark> : part))
}

function ReviewCard({ r, highlight, highlightColor }: { r: FullReview; highlight?: string; highlightColor?: 'emerald' | 'red' }) {
  const [expanded, setExpanded] = useState(false)
  const text = r.text ?? ''
  const long = text.length > 220
  return (
    <li className="space-y-2 rounded-xl border border-[#E2E8F0] p-5 text-sm print:break-inside-avoid">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 font-bold text-[#2D3748]">
          <User className="size-3.5 text-muted-foreground" aria-hidden /> {r.reviewer ?? 'Cliente'}
        </span>
        <span className="text-base text-[#FFB800]">{stars(r.rating)}</span>
      </div>
      <p className={`leading-relaxed text-[#4A5568] ${expanded || !long ? '' : 'line-clamp-3 print:line-clamp-none'}`}>{highlightText(text, highlight, highlightColor)}</p>
      {long && (
        <button type="button" className="text-xs text-primary hover:underline print:hidden" onClick={() => setExpanded((v) => !v)}>
          {expanded ? 'Ler menos' : 'Ler mais'}
        </button>
      )}
      <div className="text-[11px] text-[#A0AEC0]">📅 {relativeDate(r.date)}{r.likes ? ` · ${r.likes} curtida${r.likes === 1 ? '' : 's'}` : ''}</div>
    </li>
  )
}

function WordList({ title, titleColor, words, active, onPick }: { title: string; titleColor: string; words: WordChip[]; active: string; onPick: (w: string) => void }) {
  if (words.length === 0) return null
  return (
    <div>
      <h3 className="mb-2 text-xs font-bold uppercase tracking-wide" style={{ color: titleColor }}>{title}</h3>
      <ul className="space-y-1.5">
        {words.map((w) => {
          const isActive = w.word === active
          return (
            <li key={w.word}>
              <button
                type="button"
                onClick={() => onPick(w.word)}
                className={`flex w-full items-center justify-between gap-2 rounded-full px-3 py-1.5 text-left text-sm ${isActive ? 'border border-[#00AA66] bg-[#E6F7F0] font-semibold text-[#00AA66]' : 'border border-transparent bg-white text-[#4A5568] hover:bg-muted/50'}`}
              >
                <span className="truncate">{w.word}</span>
                <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs font-bold text-muted-foreground">{w.count}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function WordModal({
  activeWord,
  words,
  reviews,
  onPick,
  onClose,
}: {
  activeWord: string
  words: { positive: WordChip[]; negative: WordChip[] }
  reviews: FullReview[]
  onPick: (w: string) => void
  onClose: () => void
}) {
  const matches = useMemo(() => reviewsWithWord(reviews, activeWord), [reviews, activeWord])
  const isNegativeWord = words.negative.some((w) => w.word === activeWord)
  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent showCloseButton={false} className="flex max-h-[85vh] w-full max-w-[980px] flex-col gap-0 overflow-hidden p-0 sm:max-w-[980px]">
        <div className="flex shrink-0 items-center justify-between gap-2 bg-[#00AA66] px-6 py-4 text-white">
          <h2 className="text-base font-bold sm:text-lg">Avaliações com a palavra: “{activeWord}”</h2>
          <DialogClose className="rounded-full p-1 text-white/80 hover:bg-white/10 hover:text-white" aria-label="Fechar">
            <X className="size-5" aria-hidden />
          </DialogClose>
        </div>
        <div className="flex min-h-0 flex-1 flex-col sm:flex-row">
          <div className="min-h-0 shrink-0 space-y-4 overflow-y-auto border-b bg-muted/20 p-4 sm:w-[30%] sm:border-b-0 sm:border-r">
            <WordList title="👍 Positivas" titleColor="#00AA66" words={words.positive} active={activeWord} onPick={onPick} />
            <WordList title="👎 Negativas" titleColor="#D33D44" words={words.negative} active={activeWord} onPick={onPick} />
          </div>
          <ul className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
            {matches.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma avaliação com esta palavra.</p>}
            {matches.map((r, i) => (
              <ReviewCard key={i} r={r} highlight={activeWord} highlightColor={isNegativeWord ? 'red' : 'emerald'} />
            ))}
          </ul>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export function ReviewAnalysisBody({
  reviews,
  profileTotal,
  businessName,
  city,
  aiLocationId,
  mode,
}: {
  reviews: FullReview[]
  profileTotal: number | null
  businessName: string | null
  city: string | null
  aiLocationId: number | null
  mode: 'client' | 'external'
}) {
  const [wordModal, setWordModal] = useState<string | null>(null)
  const now = useMemo(() => new Date(), [])

  const indicators = useMemo(() => cardIndicators(reviews, profileTotal), [reviews, profileTotal])
  const distribution = useMemo(() => ratingDistribution(reviews), [reviews])
  const evolution = useMemo(() => evolution12Months(reviews, now, profileTotal), [reviews, now, profileTotal])
  const byPeriod = useMemo(() => reviewsByPeriod(reviews, now), [reviews, now])
  const likesStar = useMemo(() => likesByStar(reviews), [reviews])
  const responded = useMemo(() => respondedSplit(reviews), [reviews])
  const commented = useMemo(() => commentedSplit(reviews), [reviews])
  const withImages = useMemo(() => imagesSplit(reviews), [reviews])
  const guides = useMemo(() => localGuideSplit(reviews), [reviews])
  const words = useMemo(() => extractWords(reviews, businessName, city), [reviews, businessName, city])
  const topPositive = useMemo(() => topReviews(reviews, 'positive'), [reviews])
  const topNegative = useMemo(() => topReviews(reviews, 'negative'), [reviews])
  const maxDist = Math.max(1, ...Object.values(distribution))
  const maxLikesStar = Math.max(1, ...Object.values(likesStar))
  const maxPeriod = Math.max(1, ...byPeriod.map((p) => p.count))

  const chartsPayload = useMemo(() => ({
    distribuicao_notas: distribution,
    evolucao_quantidade: evolution.map((p) => ({ mes: p.label, total: p.total })),
    evolucao_quantidade_media: evolution.map((p) => ({ mes: p.label, total: p.total, media: p.average })),
    media_por_periodo: byPeriod.map((p) => ({ periodo: p.label, quantidade: p.count, media: p.average })),
    votos_positivos: indicators.likesPositive == null ? null : likesStar,
    respondidas: responded,
    comentarios: commented,
    imagens: withImages,
    local_guides: guides,
  }), [distribution, evolution, byPeriod, indicators.likesPositive, likesStar, responded, commented, withImages, guides])
  const chartExplain = useChartExplanations(aiLocationId, chartsPayload)

  if (indicators.sample === 0) {
    return <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">Sem avaliações para analisar.</p>
  }

  return (
    <div className="space-y-6">
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card icon={Star} label="Total de avaliações do perfil" value={fmtNum(indicators.profileTotal)} hint="No perfil do Google" />
        <Card icon={MessageSquareOff} label="Avaliações sem resposta" value={fmtNum(indicators.unanswered)} hint="Aguardando resposta" />
        <Card icon={MessageCircle} label="Avaliações sem comentário" value={fmtNum(indicators.withoutComment)} hint="Apenas nota" />
        <Card icon={BarChart3} label="Média das avaliações" value={indicators.average != null ? indicators.average.toFixed(1).replace('.', ',') : '—'} hint="De 5 estrelas" />
        <Card icon={MessageSquare} label="Tamanho médio dos comentários" value={fmtNum(indicators.avgCommentChars)} hint="Caracteres" />
        <Card icon={Reply} label="Taxa de resposta" value={fmtPct(indicators.responseRate)} hint={`${indicators.sample - indicators.unanswered} respondidas`} />
        <Card
          icon={Star}
          label="Avaliações analisadas"
          value={fmtNum(indicators.sample)}
          hint={mode === 'external' && indicators.profileTotal ? `${indicators.sample} de ${indicators.profileTotal} do perfil` : mode === 'client' ? 'Todas as avaliações do perfil' : undefined}
          tooltip="Todos os indicadores são calculados com base nas avaliações mais recentes coletadas para esta análise."
        />
        <Card icon={MessageSquare} label="Com comentários" value={fmtPct(indicators.commentRate)} hint={`${indicators.sample - indicators.withoutComment} avaliações`} />
        <Card icon={UserCheck} label="Local Guides" value={indicators.localGuidePct == null ? 'Não disponível' : fmtPct(indicators.localGuidePct)} />
        <Card icon={ImageIcon} label="Com imagens" value={indicators.withImagesPct == null ? 'Não disponível' : fmtPct(indicators.withImagesPct)} hint={`${indicators.imagesTotal} imagens totais`} />
        <Card icon={ThumbsUp} label="Curtidas em positivas" value={indicators.likesPositive == null ? 'Não disponível' : fmtNum(indicators.likesPositive)} hint="Reações positivas" />
        <Card icon={ThumbsDown} label="Curtidas em negativas" value={indicators.likesNegative == null ? 'Não disponível' : fmtNum(indicators.likesNegative)} hint="Reações negativas" />
      </section>

      {aiLocationId != null && (
        <div className="flex items-center justify-end print:hidden">
          <ExplainTrigger busy={chartExplain.busy} generated={chartExplain.generated} onGenerate={chartExplain.generate} />
        </div>
      )}

      <ChartCard title="Evolução da quantidade de avaliações no último ano" chartKey="evolucao_quantidade" explanations={chartExplain.explanations}>
        <AreaLineChart points={evolution.map((p) => ({ label: p.label, total: p.total }))} />
      </ChartCard>

      <ChartCard title="Distribuição de notas" chartKey="distribuicao_notas" explanations={chartExplain.explanations}>
        <div className="flex h-64 items-end justify-around gap-3">
          {([1, 2, 3, 4, 5] as const).map((n) => (
            <div key={n} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
              <span className="text-xs font-bold text-[#2D3748]">{distribution[n]}</span>
              <span className="text-[10px] text-muted-foreground">({fmtPct(indicators.sample ? Math.round((distribution[n] / indicators.sample) * 1000) / 10 : null)})</span>
              <div
                className="w-full max-w-16 rounded-t-lg"
                style={{ height: `${Math.max(4, Math.round((distribution[n] / maxDist) * 180))}px`, background: 'linear-gradient(180deg,#00CC7A,#00AA66)' }}
              />
              <span className="text-xs font-medium text-muted-foreground">{n} ★</span>
            </div>
          ))}
        </div>
      </ChartCard>

      <ChartCard title="Evolução da quantidade e média no último ano" chartKey="evolucao_quantidade_media" explanations={chartExplain.explanations}>
        <AreaLineChart points={evolution.map((p) => ({ label: p.label, total: p.total, secondary: p.average }))} secondaryLabel="Média do mês" />
      </ChartCard>

      <ChartCard title="Média das avaliações por período" chartKey="media_por_periodo" explanations={chartExplain.explanations}>
        <div className="flex items-end gap-3 overflow-x-auto pt-4">
          {byPeriod.map((p) => (
            <div key={p.key} className="flex min-w-14 flex-col items-center gap-1">
              <span className="text-[10px] tabular-nums text-muted-foreground">{p.count} · {p.average != null ? p.average.toFixed(1) : '—'}★</span>
              <div className="flex h-28 w-7 items-end">
                <div className="w-full rounded-t-lg" style={{ height: `${Math.max(2, Math.round((p.count / maxPeriod) * 112))}px`, background: 'linear-gradient(180deg,#9D5CFF,#7C3AED)' }} />
              </div>
              <span className="w-16 text-center text-[10px] leading-tight text-muted-foreground">{p.label}</span>
            </div>
          ))}
        </div>
      </ChartCard>

      <ChartCard title="Votos positivos em avaliações" chartKey="votos_positivos" explanations={chartExplain.explanations}>
        {indicators.likesPositive == null ? (
          <p className="text-sm text-muted-foreground">Não disponível para este perfil.</p>
        ) : (
          <ul className="space-y-2 text-sm">
            {([5, 4, 3, 2, 1] as const).map((n) => (
              <li key={n} className="grid grid-cols-[2.5rem_1fr_3rem] items-center gap-3">
                <span>{n} ★</span>
                <div className="h-3 rounded bg-muted"><div className="h-3 rounded" style={{ width: `${Math.round((likesStar[n] / maxLikesStar) * 100)}%`, background: 'linear-gradient(90deg,#4A90E2,#357ABD)' }} /></div>
                <span className="text-right tabular-nums text-muted-foreground">{likesStar[n]}</span>
              </li>
            ))}
          </ul>
        )}
      </ChartCard>

      <ChartCard title="Avaliações respondidas" chartKey="respondidas" explanations={chartExplain.explanations}>
        <DonutChart yes={responded.yes} no={responded.no} yesLabel="Respondidas" noLabel="Sem resposta" color="#4f46e5" />
      </ChartCard>

      <ChartCard title="Avaliações com comentários" chartKey="comentarios" explanations={chartExplain.explanations}>
        <DonutChart yes={commented.yes} no={commented.no} yesLabel="Com comentário" noLabel="Apenas nota" color="#2563eb" />
      </ChartCard>

      <ChartCard title="Avaliações com imagens" chartKey="imagens" explanations={chartExplain.explanations}>
        {withImages ? <DonutChart yes={withImages.yes} no={withImages.no} yesLabel="Com imagem" noLabel="Sem imagem" color="#a855f7" /> : <p className="text-sm text-muted-foreground">Não disponível para este perfil.</p>}
      </ChartCard>

      <ChartCard title="Avaliações feitas por Local Guides" chartKey="local_guides" explanations={chartExplain.explanations}>
        {guides ? <DonutChart yes={guides.yes} no={guides.no} yesLabel="Local Guides" noLabel="Usuários comuns" color="#f97316" /> : <p className="text-sm text-muted-foreground">Não disponível para este perfil.</p>}
      </ChartCard>

      <WordChips title="Palavras mais repetidas em avaliações positivas (4 a 5 estrelas)" words={words.positive} color="emerald" onPick={setWordModal} />
      <WordChips title="Palavras mais repetidas em avaliações negativas (1, 2 e 3 estrelas)" words={words.negative} color="red" onPick={setWordModal} />

      <SectionCard
        title="Principais avaliações positivas (4 e 5★)"
        action={<span className="flex size-14 shrink-0 items-center justify-center rounded-xl text-white" style={{ background: 'linear-gradient(135deg,#00AA66,#00CC7A)' }}><Star className="size-6 fill-white" aria-hidden /></span>}
      >
        {topPositive.length === 0 ? <p className="text-sm text-muted-foreground">Nenhuma avaliação positiva com texto.</p> : <ul className="space-y-3">{topPositive.map((r, i) => <ReviewCard key={i} r={r} />)}</ul>}
      </SectionCard>
      <SectionCard
        title="Principais avaliações negativas (1, 2 e 3★)"
        action={<span className="flex size-14 shrink-0 items-center justify-center rounded-xl text-white" style={{ background: 'linear-gradient(135deg,#D33D44,#B91C1C)' }}><ThumbsDown className="size-6 fill-white" aria-hidden /></span>}
      >
        {topNegative.length === 0 ? <p className="text-sm text-muted-foreground">Nenhuma avaliação negativa com texto.</p> : <ul className="space-y-3">{topNegative.map((r, i) => <ReviewCard key={i} r={r} />)}</ul>}
      </SectionCard>

      {aiLocationId != null ? (
        <ReviewInsights locationId={aiLocationId} reviews={reviews.map((r) => ({ star_rating: r.rating, comment: r.text }))} />
      ) : mode === 'external' ? (
        <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
          Gere o relatório completo deste perfil na Pré-análise para liberar os insights com IA.
        </p>
      ) : null}

      {wordModal && <WordModal activeWord={wordModal} words={words} reviews={reviews} onPick={setWordModal} onClose={() => setWordModal(null)} />}
    </div>
  )
}
