import { useMemo, useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Check, Printer } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { AppShell } from '@/components/layout/AppShell'
import { Skeleton } from '@/components/ui/skeleton'
import { Gauge } from '@/components/gbp-check/Gauge'
import { CriteriaList } from '@/components/gbp-check/CriteriaList'
import { ProfileCard } from '@/components/gbp-check/ProfileCard'
import { BAND_BORDER, BAND_TEXT, bandFromScore } from '@/components/gbp-check/bands'
import { downloadGbpAdvancedPdf, getGbpCheckLocations, getGbpCriteriaMeta, getGbpHealthHistory, getGbpHealthItems } from '@/lib/api'
import { healthBand, itemBand } from '@/lib/relatorio/formulas'
import { AvaliacoesModulo } from '@/components/relatorio/AvaliacoesModulo'
import { MetricasModulo } from '@/components/relatorio/MetricasModulo'
import { EngajamentoModulo } from '@/components/relatorio/EngajamentoModulo'
import { PalavrasModulo } from '@/components/relatorio/PalavrasModulo'
import { PostagensModulo } from '@/components/relatorio/PostagensModulo'
import { MidiaModulo } from '@/components/relatorio/MidiaModulo'
import { ReputacaoModulo } from '@/components/relatorio/ReputacaoModulo'
import { ReportSettingsDialog } from '@/components/relatorio/ReportSettingsDialog'
import { ShareDialog } from '@/components/relatorio/ShareDialog'
import { GroupDialog } from '@/components/relatorio/GroupDialog'
import { CommentBox } from '@/components/relatorio/CommentBox'
import { ComparativoView } from '@/components/relatorio/ComparativoView'
import { GrupoView } from '@/components/relatorio/GrupoView'

const MODULES = [
  { key: 'saude', label: 'Saúde' },
  { key: 'avaliacoes', label: 'Avaliações' },
  { key: 'metricas', label: 'Métricas' },
  { key: 'engajamento', label: 'Engajamento' },
  { key: 'palavras', label: 'Palavras-chave' },
  { key: 'postagens', label: 'Postagens' },
  { key: 'midia', label: 'Mídia' },
  { key: 'reputacao', label: 'Reputação' },
] as const

const PERIODS = [
  { value: 'tudo', label: 'Tudo' },
  { value: '30', label: '30 dias' },
  { value: '90', label: '90 dias' },
  { value: '180', label: '6 meses' },
  { value: '365', label: '12 meses' },
] as const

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

export default function GbpRelatorio() {
  const locations = useQuery({ queryKey: ['gbp-check-locations'], queryFn: getGbpCheckLocations })
  const [pickedId, setPickedId] = useState<number | null>(null)
  const [period, setPeriod] = useState<(typeof PERIODS)[number]['value']>('tudo')
  const [tipo, setTipo] = useState<'avancado' | 'comparativo' | 'grupo'>('avancado')
  const [groupId, setGroupId] = useState<number | null>(null)
  const [dialog, setDialog] = useState<null | 'settings' | 'share' | 'groups'>(null)
  const [selected, setSelected] = useState<Record<string, boolean>>(() => Object.fromEntries(MODULES.map((m) => [m.key, true])))
  const selectedId = pickedId ?? locations.data?.[0]?.id ?? null
  const location = (locations.data ?? []).find((l) => l.id === selectedId)

  const history = useQuery({
    queryKey: ['gbp-check-history', selectedId],
    queryFn: () => getGbpHealthHistory(selectedId!),
    enabled: selectedId !== null,
  })
  const latest = history.data?.[0]
  const items = useQuery({
    queryKey: ['gbp-check-items', latest?.id],
    queryFn: () => getGbpHealthItems(latest!.id),
    enabled: !!latest,
  })
  const criteria = useQuery({ queryKey: ['gbp-check-criteria'], queryFn: getGbpCriteriaMeta })

  const score = latest ? Math.round(latest.score) : null
  const counts = useMemo(() => {
    const list = items.data ?? []
    return {
      weak: list.filter((i) => itemBand(i.status) === 'fraco').length,
      fair: list.filter((i) => itemBand(i.status) === 'razoavel').length,
      good: list.filter((i) => itemBand(i.status) === 'bom').length,
    }
  }, [items.data])
  const band = score !== null ? bandFromScore(score) : null
  const interpretation = score !== null ? INTERPRETATION[healthBand(score) === 'fraco' ? 'weak' : healthBand(score) === 'razoavel' ? 'fair' : 'good'] : null

  const pdf = useMutation({
    mutationFn: () => downloadGbpAdvancedPdf(selectedId!, `relatorio-avancado-${(location?.title ?? 'gbp').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.pdf`),
  })

  const toggle = (key: string) => setSelected((prev) => ({ ...prev, [key]: !prev[key] }))
  const jump = (key: string) => document.getElementById(`mod-${key}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  return (
    <AppShell title="Relatório avançado" subtitle="Saúde, avaliações, métricas, engajamento, palavras-chave, postagens, mídia e reputação em um só relatório">
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-wrap items-end gap-3">
          <label className="space-y-1 text-sm">
            <span className="font-medium">Local</span>
            <select className="h-9 w-72 rounded-md border bg-background px-2" value={selectedId ?? ''} onChange={(e) => setPickedId(Number(e.target.value))}>
              {(locations.data ?? []).map((l) => <option key={l.id} value={l.id}>{l.title}</option>)}
            </select>
          </label>
          <label className="space-y-1 text-sm">
            <span className="font-medium">Tipo</span>
            <select className="h-9 w-56 rounded-md border bg-background px-2" value={tipo} onChange={(e) => setTipo(e.target.value as typeof tipo)}>
              <option value="avancado">Relatório avançado</option>
              <option value="comparativo">Relatório comparativo</option>
              <option value="grupo">Relatório de grupo</option>
            </select>
          </label>
          <label className="space-y-1 text-sm">
            <span className="font-medium">Período</span>
            <select className="h-9 w-40 rounded-md border bg-background px-2" value={period} onChange={(e) => setPeriod(e.target.value as typeof period)}>
              {PERIODS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
            </select>
          </label>
        </div>
        <div className="flex flex-col items-start gap-2 lg:items-end">
          <p className="text-xs text-muted-foreground">
            {latest ? `Última análise de saúde: ${new Date(latest.created_at).toLocaleString('pt-BR')}` : 'Ainda sem análise de saúde'}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => setDialog('settings')}>Dados da agência</Button>
            <Button size="sm" variant="outline" onClick={() => setDialog('share')} disabled={selectedId === null}>Compartilhar</Button>
            <Button size="sm" variant="outline" onClick={() => setDialog('groups')}>Grupos</Button>
          </div>
          <Button size="sm" variant="outline" onClick={() => pdf.mutate()} disabled={selectedId === null || pdf.isPending}>
            <Printer className="size-3.5" aria-hidden /> {pdf.isPending ? 'Gerando PDF…' : 'Baixar PDF'}
          </Button>
          {pdf.isError && <p className="text-xs text-red-700">Não foi possível gerar o PDF. Tente novamente.</p>}
        </div>
      </div>

      <div className="mb-6 flex flex-wrap gap-2" aria-label="Módulos do relatório">
        {MODULES.map((m) => (
          <div key={m.key} className="flex items-center gap-1 rounded-full border bg-card px-2 py-1 text-xs">
            <input type="checkbox" className="size-3.5" checked={selected[m.key]} onChange={() => toggle(m.key)} aria-label={`Incluir ${m.label} no PDF`} />
            <button type="button" className="font-medium hover:underline" onClick={() => jump(m.key)}>{m.label}</button>
            <span className="text-muted-foreground">{m.key === 'saude' ? (latest ? 'Pronto' : 'Sem dados') : ['avaliacoes', 'metricas', 'engajamento', 'palavras', 'postagens', 'midia', 'reputacao'].includes(m.key) ? 'Pronto' : 'Em breve'}</span>
          </div>
        ))}
      </div>

      {(locations.isLoading || history.isLoading) && <Skeleton className="h-96 w-full" />}

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="min-w-0 space-y-8">
          {tipo === 'comparativo' && (selectedId !== null
            ? <ComparativoView locationId={selectedId} />
            : null)}
          {tipo === 'grupo' && <GrupoView groupId={groupId} onGroupChange={setGroupId} />}
          {tipo === 'avancado' && <>
          <section id="mod-saude" className="space-y-4 scroll-mt-20">
            <div>
              <h2 className="text-lg font-semibold">Análise de saúde</h2>
              <p className="text-sm text-muted-foreground">É como um check-up do negócio no Google. Mostra a nota geral, o que está fraco ou bom e o que fazer em seguida.</p>
            </div>
            {score !== null && band && interpretation ? (
              <>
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

                {items.data && criteria.data && <CriteriaList items={items.data} meta={criteria.data} />}
              </>
            ) : (
              <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                Este local ainda não tem análise de saúde. Faça a análise completa para ver este módulo.
              </p>
            )}
                      {selectedId !== null && <CommentBox locationId={selectedId} module="saude" />}
          </section>

          <section id="mod-avaliacoes" className="space-y-4 scroll-mt-20">
            <div>
              <h2 className="text-lg font-semibold">Avaliações</h2>
              <p className="text-sm text-muted-foreground">Mostra como os clientes avaliam o negócio, a taxa de resposta, o crescimento das avaliações e os padrões de tempo.</p>
            </div>
            {selectedId !== null && <AvaliacoesModulo locationId={selectedId} period={period} />}
                      {selectedId !== null && <CommentBox locationId={selectedId} module="avaliacoes" />}
          </section>

          <section id="mod-metricas" className="space-y-4 scroll-mt-20">
            <div>
              <h2 className="text-lg font-semibold">Métricas</h2>
              <p className="text-sm text-muted-foreground">Análise das métricas de desempenho do negócio no Google: visualizações, interações, taxa de interesse e padrões.</p>
            </div>
            {selectedId !== null && <MetricasModulo locationId={selectedId} period={period} />}
                      {selectedId !== null && <CommentBox locationId={selectedId} module="metricas" />}
          </section>

          <section id="mod-engajamento" className="space-y-4 scroll-mt-20">
            <div>
              <h2 className="text-lg font-semibold">Engajamento</h2>
              <p className="text-sm text-muted-foreground">Ações e interações dos usuários com o perfil: ligações, rotas, cliques no site e outras ações.</p>
            </div>
            {selectedId !== null && <EngajamentoModulo locationId={selectedId} period={period} />}
                      {selectedId !== null && <CommentBox locationId={selectedId} module="engajamento" />}
          </section>

          <section id="mod-palavras" className="space-y-4 scroll-mt-20">
            <div>
              <h2 className="text-lg font-semibold">Palavras-chave</h2>
              <p className="text-sm text-muted-foreground">Palavras que as pessoas usaram para encontrar o negócio no Google, com tendências e novidades.</p>
            </div>
            {selectedId !== null && <PalavrasModulo locationId={selectedId} />}
                      {selectedId !== null && <CommentBox locationId={selectedId} module="palavras" />}
          </section>

          <section id="mod-postagens" className="space-y-4 scroll-mt-20">
            <div>
              <h2 className="text-lg font-semibold">Postagens</h2>
              <p className="text-sm text-muted-foreground">Frequência, qualidade e consistência das postagens publicadas pelo negócio.</p>
            </div>
            {selectedId !== null && <PostagensModulo locationId={selectedId} />}
                      {selectedId !== null && <CommentBox locationId={selectedId} module="postagens" />}
          </section>

          <section id="mod-midia" className="space-y-4 scroll-mt-20">
            <div>
              <h2 className="text-lg font-semibold">Mídia</h2>
              <p className="text-sm text-muted-foreground">Fotos e vídeos do negócio e dos clientes, com a evolução dos uploads e alertas de atualização.</p>
            </div>
            {selectedId !== null && <MidiaModulo locationId={selectedId} />}
                      {selectedId !== null && <CommentBox locationId={selectedId} module="midia" />}
          </section>

          <section id="mod-reputacao" className="space-y-4 scroll-mt-20">
            <div>
              <h2 className="text-lg font-semibold">Reputação</h2>
              <p className="text-sm text-muted-foreground">Análise com IA das avaliações com texto: pontuação, sentimento, temas, matriz de riscos e oportunidades.</p>
            </div>
            {selectedId !== null && <ReputacaoModulo locationId={selectedId} period={period} />}
                      {selectedId !== null && <CommentBox locationId={selectedId} module="reputacao" />}
          </section>
          </>}
        </div>

        <div className="space-y-6">
          {selectedId !== null && <ProfileCard locationId={selectedId} />}
          {location && <p className="text-xs text-muted-foreground">Identificador do local: {location.id}</p>}
        </div>
      </div>
      {selectedId !== null && (
        <>
          <ReportSettingsDialog open={dialog === 'settings'} onOpenChange={(v) => setDialog(v ? 'settings' : null)} />
          <ShareDialog locationId={selectedId} open={dialog === 'share'} onOpenChange={(v) => setDialog(v ? 'share' : null)} />
        </>
      )}
      <GroupDialog open={dialog === 'groups'} onOpenChange={(v) => setDialog(v ? 'groups' : null)} />
    </AppShell>
  )
}
