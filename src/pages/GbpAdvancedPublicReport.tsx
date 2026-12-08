import { useMemo, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, Printer } from 'lucide-react'
import { getGbpAdvancedPublicReport, type GbpAdvancedPublicReport } from '@/lib/api'
import { AvaliacoesModulo } from '@/components/relatorio/AvaliacoesModulo'
import { MetricasModulo } from '@/components/relatorio/MetricasModulo'
import { EngajamentoModulo } from '@/components/relatorio/EngajamentoModulo'
import { PalavrasModulo } from '@/components/relatorio/PalavrasModulo'
import { PostagensModulo } from '@/components/relatorio/PostagensModulo'
import { MidiaModulo } from '@/components/relatorio/MidiaModulo'
import { ReputacaoResultado } from '@/components/relatorio/ReputacaoModulo'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import brand from '@/lib/gbp/brand.config.json'
import { starBuckets } from '@/lib/relatorio/reputacao'
import { periodFromParams } from '@/lib/relatorio/periodo'
import { Gauge } from '@/components/gbp-check/Gauge'
import { CriteriaList } from '@/components/gbp-check/CriteriaList'
import { BAND_BORDER, BAND_TEXT, bandFromScore } from '@/components/gbp-check/bands'
import { healthBand, itemBand } from '@/lib/relatorio/formulas'
import type { GbpCriterionMeta, GbpHealthCheckItem } from '@/types'

const INTERPRETATION: Record<'weak' | 'fair' | 'good', { title: string; text: string; steps: string[] }> = {
  weak: {
    title: 'Seu perfil precisa de atenção',
    text: 'Com esta nota, o perfil ainda perde clientes que procuram o negócio no Google. Comece pelos itens em vermelho e complete as informações básicas.',
    steps: ['Preencha telefone, site, horário e descrição', 'Publique fotos recentes do negócio', 'Responda as avaliações sem resposta'],
  },
  fair: {
    title: 'Bom caminho, com oportunidades',
    text: 'O perfil já está organizado, e os itens em amarelo são os que mais podem melhorar a nota. Ataque-os um a um.',
    steps: ['Revise os itens em amarelo', 'Peça avaliações com comentário aos clientes', 'Publique novidades com frequência'],
  },
  good: {
    title: 'Perfil bem otimizado',
    text: 'O perfil está completo e visível. Mantenha as informações atualizadas, responda as avaliações e publique com regularidade.',
    steps: ['Mantenha horários e telefone atualizados', 'Continue respondendo avaliações', 'Publique conteúdo com frequência'],
  },
}

function SaudeModulo({ health }: { health: NonNullable<GbpAdvancedPublicReport['health']> }) {
  const score = Math.round(health.score)
  const band = bandFromScore(score)
  const interpretation = INTERPRETATION[healthBand(score) === 'fraco' ? 'weak' : healthBand(score) === 'razoavel' ? 'fair' : 'good']
  const counts = {
    weak: health.items.filter((i) => itemBand(i.status) === 'fraco').length,
    fair: health.items.filter((i) => itemBand(i.status) === 'razoavel').length,
    good: health.items.filter((i) => itemBand(i.status) === 'bom').length,
  }
  const items: GbpHealthCheckItem[] = health.items.map((i, idx) => ({
    id: idx, health_check_id: 0, criterion_key: i.key, status: i.status,
    current_value: i.current_value ?? null, recommended_value: i.recommended_value ?? null, message: i.message, action: i.action,
  }))
  const meta: GbpCriterionMeta[] = health.items.map((i, idx) => ({ key: i.key, name: i.name, why: i.why ?? '', category: '', sort_order: idx }))

  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        <div className={`rounded-lg border bg-card p-4 ${BAND_BORDER[band]}`}>
          <div className="mb-2 text-center text-sm font-semibold">Pontuação geral</div>
          <Gauge score={score} />
        </div>
        <div className="grid gap-3">
          {([
            { key: 'weak', label: 'Fraco', text: 'Itens que precisam de atenção', value: counts.weak },
            { key: 'fair', label: 'Razoável', text: 'Itens com potencial de melhoria', value: counts.fair },
            { key: 'good', label: 'Bom', text: 'Itens em excelente estado', value: counts.good },
          ] as const).map((c) => (
            <div key={c.key} className="flex items-center gap-3 rounded-lg border bg-card p-3">
              <div className={`text-2xl font-bold tabular-nums ${BAND_TEXT[c.key]}`}>{c.value}</div>
              <div>
                <div className="text-sm font-medium">{c.label}</div>
                <div className="text-xs text-muted-foreground">{c.text}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-lg border bg-card p-4">
        <h3 className="text-base font-semibold">Interpretação da sua pontuação</h3>
        <p className="mt-1 text-sm font-medium">{interpretation.title}</p>
        <p className="mt-1 text-sm text-muted-foreground">{interpretation.text}</p>
        <div className="mt-3 text-xs font-semibold">Próximos passos</div>
        <ul className="mt-1 space-y-1 text-sm">
          {interpretation.steps.map((s) => <li key={s} className="flex items-start gap-1.5"><Check className="mt-0.5 size-3.5 shrink-0 text-emerald-600" aria-hidden /> {s}</li>)}
        </ul>
      </div>

      <CriteriaList items={items} meta={meta} />
    </div>
  )
}

const HISTORY_DAYS = 730

function sinceIso() {
  const d = new Date()
  d.setDate(d.getDate() - HISTORY_DAYS)
  return d.toISOString().slice(0, 10)
}


function Section({ module, title, description, comments, children }: {
  module: string
  title: string
  description: string
  comments: GbpAdvancedPublicReport['comments']
  children: React.ReactNode
}) {
  const mine = comments.filter((c) => c.module === module)
  return (
    <section className="space-y-4 print:break-before-page">
      <div>
        <h2 className="text-lg font-semibold">{title}</h2>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      {children}
      {mine.map((c, i) => (
        <blockquote key={i} className="rounded-md border-l-4 bg-muted/40 p-3 text-sm">
          <p>{c.body}</p>
          <footer className="mt-1 text-xs text-muted-foreground">{c.author ?? 'Sua Agência'}</footer>
        </blockquote>
      ))}
    </section>
  )
}

function CodeGate({ onSubmit }: { onSubmit: (code: string) => void }) {
  const [value, setValue] = useState('')
  return (
    <div className="mx-auto max-w-sm space-y-4 p-10 text-center">
      <p className="text-lg font-semibold">Relatório protegido</p>
      <p className="text-sm text-muted-foreground">Digite o código de acesso enviado pela Sua Agência.</p>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (value.trim()) onSubmit(value.trim())
        }}
      >
        <Input aria-label="Código de acesso" value={value} onChange={(e) => setValue(e.target.value)} autoComplete="off" />
        <Button type="submit">Entrar</Button>
      </form>
    </div>
  )
}

export default function GbpAdvancedPublicReportPage() {
  const { token = '' } = useParams<{ token: string }>()
  const [params] = useSearchParams()
  const queryClient = useQueryClient()
  const [typedCode, setTypedCode] = useState<string | null>(null)
  const code = params.get('code') ?? typedCode
  const range = useMemo(() => periodFromParams(params.get('from'), params.get('to')), [params])
  const since = useMemo(() => range?.from ?? sinceIso(), [range])

  const report = useQuery({
    queryKey: ['gbp-advanced-public', token, code, range?.from, range?.to],
    queryFn: () => getGbpAdvancedPublicReport(token, since, code, range?.to ?? null),
    enabled: !!token,
    retry: false,
  })

  if (report.isLoading) {
    return <div className="mx-auto max-w-4xl p-6"><Skeleton className="h-96 w-full" /></div>
  }

  const r = report.data
  if (!r) {
    return (
      <div className="mx-auto max-w-md p-10 text-center">
        <p className="text-lg font-semibold">Link inválido ou expirado</p>
        <p className="mt-2 text-sm text-muted-foreground">Peça à Sua Agência um novo link de acesso ao relatório.</p>
      </div>
    )
  }

  if (r.locked) {
    return <CodeGate onSubmit={(c) => {
      setTypedCode(c)
      queryClient.invalidateQueries({ queryKey: ['gbp-advanced-public', token] })
    }} />
  }

  const agency = r.agency ?? { agency_name: null, phone: null, website: null, email: null, address: null, logo_url: null }
  const agencyName = agency.agency_name || brand.agencyName
  const contactLine = [agency.phone, agency.email, agency.website].filter(Boolean).join(' · ')
  const address = [r.location.address_lines, r.location.locality, r.location.administrative_area].filter(Boolean).join(' · ')
  const generated = new Date().toLocaleDateString('pt-BR')
  const comments = r.comments
  const hidden = !r.showData

  return (
    <div className="mx-auto max-w-4xl space-y-10 px-4 py-6 print:max-w-none print:space-y-0 print:p-0">
      <div className="rounded-xl p-8 text-white print:rounded-none" style={{ background: brand.primaryColor }}>
        <div className="flex items-center gap-3">
          {agency.logo_url && <img src={agency.logo_url} alt={agencyName} className="h-12 w-auto rounded bg-white p-1" />}
          <p className="text-sm opacity-80">{agencyName}</p>
        </div>
        <h1 className="mt-6 text-3xl font-bold">Relatório Avançado</h1>
        <p className="mt-2 text-lg">Preparado exclusivamente para {r.location.title}</p>
        {address && <p className="mt-1 text-sm opacity-80">{address}</p>}
        {range && <p className="mt-3 inline-block rounded bg-white/15 px-2 py-1 text-sm font-medium">Período: {range.label}</p>}
        <div className="mt-8 flex flex-wrap items-center justify-between gap-2 text-xs opacity-80">
          <span>Gerado em {generated}{contactLine ? ` · ${contactLine}` : ''}</span>
          <span className="rounded border border-white/40 px-2 py-0.5">Documento confidencial</span>
        </div>
        <button type="button" onClick={() => window.print()} className="mt-6 inline-flex items-center gap-2 rounded-md bg-white/15 px-3 py-1.5 text-sm print:hidden">
          <Printer className="size-4" aria-hidden /> Imprimir
        </button>
      </div>

      {hidden ? (
        <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
          Os dados deste relatório não estão disponíveis para consulta. Fale com a Sua Agência.
        </p>
      ) : (
        <>
          <Section module="saude" title="Análise de saúde" description="É como um check-up do negócio no Google. Mostra a nota geral, o que está fraco ou bom e o que fazer em seguida." comments={comments}>
            {r.health ? (
              <SaudeModulo health={r.health} />
            ) : (
              <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">Sem análise de saúde para este local.</p>
            )}
          </Section>

          <Section module="avaliacoes" title="Avaliações" description="Como os clientes avaliam o negócio, taxa de resposta, crescimento das avaliações e padrões de tempo." comments={comments}>
            <AvaliacoesModulo locationId={0} period="tudo" data={r.reviews} />
          </Section>

          <Section module="metricas" title="Métricas" description="Visualizações, interações, taxa de interesse e padrões de desempenho do perfil." comments={comments}>
            <MetricasModulo locationId={0} period="tudo" data={r.metrics} periodLabel={range?.label} />
          </Section>

          <Section module="engajamento" title="Engajamento" description="Ações dos usuários com o perfil: ligações, rotas, cliques no site e outras ações." comments={comments}>
            <EngajamentoModulo locationId={0} period="tudo" data={r.metrics} />
          </Section>

          <Section module="palavras" title="Palavras-chave" description="Palavras que as pessoas usaram para encontrar o negócio no Google, com tendências." comments={comments}>
            <PalavrasModulo locationId={0} data={r.keywords} />
          </Section>

          <Section module="postagens" title="Postagens" description="Frequência, qualidade e consistência das postagens publicadas pelo negócio." comments={comments}>
            <PostagensModulo
              locationId={0}
              data={range ? r.posts.filter((p) => !!p.create_time && p.create_time.slice(0, 10) >= range.from && p.create_time.slice(0, 10) <= range.to) : r.posts}
              periodLabel={range?.label}
              lastBefore={range ? (r.posts.find((p) => !!p.create_time && p.create_time.slice(0, 10) < range.from)?.create_time ?? null) : null}
            />
          </Section>

          <Section module="midia" title="Mídia" description="Fotos e vídeos do negócio e dos clientes, com a evolução dos uploads." comments={comments}>
            <MidiaModulo locationId={0} data={r.media.map((m) => ({ ...m, thumbnail_url: m.thumbnail_url ?? null, source_url: null }))} posts={r.posts} />
          </Section>

          <Section module="reputacao" title="Reputação" description="Análise com IA das avaliações com texto: pontuação, sentimento, temas e riscos." comments={comments}>
            {r.reputation ? (
              <ReputacaoResultado result={r.reputation} reviewCount={null} stars={starBuckets(r.reviews.map((x) => x.star_rating))} />
            ) : (
              <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">Análise de reputação ainda não gerada.</p>
            )}
          </Section>
        </>
      )}
    </div>
  )
}
