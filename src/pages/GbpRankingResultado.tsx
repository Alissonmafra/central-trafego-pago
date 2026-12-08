import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, ChevronDown, ExternalLink, RotateCw, Star } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { RankingMap } from '@/components/ranking/RankingMap'
import { RankingHeatMap, type RankingHeatPin } from '@/components/ranking/RankingHeatMap'
import { ScheduleAnalysisModal } from '@/components/ranking/ScheduleAnalysisModal'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import {
  getLocalRankingAnalysis,
  getPreviousLocalRankingAnalysis,
  recordRankingSpend,
  saveLocalRankingAnalysis,
  setLocalRankingAutoMonthly,
  type LocalRankingAnalysisRow,
} from '@/lib/api'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Info } from 'lucide-react'
import { gridCells, runLocalAnalysis } from '@/lib/ranking/local-analysis'
import { downloadGridPng } from '@/lib/ranking/export'
import { toMapPoints } from '@/lib/ranking/local-analysis'
import { positionColor } from '@/lib/ranking/local-spec'
import { createDataForSeoLocalProvider } from '@/lib/ranking/dataforseo-provider'
import { createMockLocalProvider } from '@/lib/ranking/local-processor'
import type { TargetSummary } from '@/lib/ranking/local-processor'

const DATAFORSEO_USD_PER_POINT = 0.002

function fmt(value: number | null | undefined, digits: number) {
  if (value == null) return '—'
  return value.toLocaleString('pt-BR', { minimumFractionDigits: digits, maximumFractionDigits: digits })
}

const METRIC_INFO: Record<string, string> = {
  'P.E.': 'Pontos encontrados: em quantos pontos da grade o negócio aparece entre os 20 primeiros.',
  ARP: 'Posição média nos pontos onde o negócio foi encontrado.',
  ATRP: 'Posição média considerando todos os pontos. Onde não aparece, conta como 21.',
  SoLV: 'Porcentagem dos pontos em que o negócio aparece entre os 3 primeiros.',
}

// Selo de métrica em pílula dupla: rótulo (cor de marca) colado ao valor (fundo branco, borda escura) — doc 18, seção 9.3.
function MetricBadge({ label, value, color }: { label: string; value: string; color?: string }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="inline-flex items-stretch overflow-hidden rounded-full text-[11px]">
      <span className="flex items-center gap-1 bg-emerald-600 px-2 py-1 font-bold uppercase tracking-wide text-white">
        {label}
        {METRIC_INFO[label] && (
          <button type="button" aria-label={`O que é ${label}`} onClick={() => setOpen(true)} className="text-white/80 hover:text-white">
            <Info className="size-2.5" aria-hidden />
          </button>
        )}
      </span>
      <span className="flex min-w-[46px] items-center justify-center border border-l-0 border-foreground/70 bg-white px-1.5 font-semibold text-foreground">
        <span style={color ? { color } : undefined}>{value}</span>
      </span>
      {METRIC_INFO[label] && (
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{label}</DialogTitle>
              <DialogDescription>{METRIC_INFO[label]}</DialogDescription>
            </DialogHeader>
          </DialogContent>
        </Dialog>
      )}
    </div>
  )
}

function ScaleBadge({ value }: { value: number | null }) {
  if (value == null) return <span className="text-muted-foreground">—</span>
  return (
    <span className="inline-block w-[57px] rounded-[10px] px-1 py-0.5 text-center text-[13px] text-[#EEE]" style={{ background: positionColor(Math.floor(value)) }}>
      {fmt(value, 2)}
    </span>
  )
}

function mapsUrl(placeId: string) {
  return `https://www.google.com/maps/place/?q=place_id:${encodeURIComponent(placeId)}`
}

function summaryOf(analysis: LocalRankingAnalysisRow): TargetSummary {
  return analysis.summary as TargetSummary
}

export default function GbpRankingResultado() {
  const { id } = useParams()
  const analysisId = Number(id)
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const query = useQuery({
    queryKey: ['ranking-local', analysisId],
    queryFn: () => getLocalRankingAnalysis(analysisId),
    enabled: Number.isFinite(analysisId),
  })
  const autoMonthly = useMutation({
    mutationFn: (value: boolean) => setLocalRankingAutoMonthly(analysisId, value),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['ranking-local', analysisId] }),
  })
  const [repeatConfirmOpen, setRepeatConfirmOpen] = useState(false)
  const repeat = useMutation({
    mutationFn: async () => {
      const d = query.data!
      const a = d.analysis!
      const points = d.points
        .slice()
        .sort((x, y) => x.ordem - y.ordem)
        .map((p) => ({ lat: p.lat, lng: p.lng, active: p.ativo, custom: p.personalizado }))
      const target = { placeId: a.place_id, name: a.place_name, address: a.place_address, lat: a.center_lat, lng: a.center_lng }
      const rows = await runLocalAnalysis({
        place: target,
        keyword: a.keyword,
        radiusKm: a.radius_m / 1000,
        gridSize: a.grid_size,
        points,
        provider: a.provider === 'dataforseo' ? createDataForSeoLocalProvider() : createMockLocalProvider({ placeId: a.place_id, name: a.place_name, lat: a.center_lat, lng: a.center_lng }),
      })
      const newId = await saveLocalRankingAnalysis(rows)
      if (a.provider === 'dataforseo') await recordRankingSpend(rows.cost, DATAFORSEO_USD_PER_POINT)
      return newId
    },
    onSuccess: (newId) => navigate(`/gbp/ranking/${newId}`),
  })
  const [focusPlaceId, setFocusPlaceId] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)

  const data = query.data
  const analysis = data?.analysis ?? null
  const previous = useQuery({
    queryKey: ['ranking-local-previous', analysis?.id],
    queryFn: () => getPreviousLocalRankingAnalysis(analysis!.place_id, analysis!.keyword, analysis!.id),
    enabled: !!analysis,
  })
  const focus = focusPlaceId ?? analysis?.place_id ?? ''

  const mapPoints = useMemo(
    () => (data ? toMapPoints(data.points, data.results, focus) : []),
    [data, focus],
  )

  const others = useMemo(() => {
    const list = (data?.competitors ?? []).filter((c) => !c.is_cliente)
    const q = search.trim().toLowerCase()
    return q ? list.filter((c) => c.nome.toLowerCase().includes(q) || (c.endereco ?? '').toLowerCase().includes(q)) : list
  }, [data, search])

  const allCount = data?.points.filter((p) => p.ativo).length ?? 0
  const heatPins: RankingHeatPin[] = useMemo(() => {
    const byPlace = new Map<string, RankingHeatPin>()
    for (const r of data?.results ?? []) {
      if (!byPlace.has(r.place_id)) byPlace.set(r.place_id, { placeId: r.place_id, name: r.nome, lat: r.lat, lng: r.lng, isTarget: r.place_id === analysis?.place_id })
    }
    return [...byPlace.values()]
  }, [data, analysis])
  const tableRows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (data?.competitors ?? []).filter((c) => !q || c.nome.toLowerCase().includes(q) || (c.endereco ?? '').toLowerCase().includes(q))
  }, [data, search])
  const pageCount = Math.max(1, Math.ceil(tableRows.length / 10))
  const pageRows = tableRows.slice(page * 10, page * 10 + 10)

  if (query.isLoading) {
    return (
      <AppShell title="Análise de ranking" subtitle="">
        <Skeleton className="h-96 w-full" />
      </AppShell>
    )
  }

  if (!analysis || !data) {
    return (
      <AppShell title="Análise de ranking" subtitle="">
        <p className="text-sm text-muted-foreground">Análise não encontrada.</p>
        <Link to="/gbp/ranking/historico" className="text-primary hover:underline">Voltar ao histórico</Link>
      </AppShell>
    )
  }

  const client = summaryOf(analysis)
  const focusIsClient = focus === analysis.place_id
  const focusName = focusIsClient ? analysis.place_name : (data.competitors.find((c) => c.place_id === focus)?.nome ?? '')
  const radiusKm = analysis.radius_m / 1000
  const createdAt = new Date(analysis.created_at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })

  const sortedPoints = data.points.slice().sort((x, y) => x.ordem - y.ordem).map((p) => ({ ordem: p.ordem, lat: p.lat, lng: p.lng, ativo: p.ativo, personalizado: p.personalizado }))

  return (
    <AppShell title="Análise de ranking" subtitle={`“${analysis.keyword}” para ${analysis.place_name}`}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <Link to="/gbp/ranking/historico" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden /> Histórico de análises
        </Link>
        <div className="flex items-center gap-2 print:hidden">
          <DropdownMenu>
            <DropdownMenuTrigger render={
              <Button variant="outline" size="sm">Ações <ChevronDown className="size-3.5" aria-hidden /></Button>
            } />
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => setRepeatConfirmOpen(true)}>
                <RotateCw className="size-3.5" aria-hidden /> Repetir análise
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <ScheduleAnalysisModal
            sourceAnalysisId={analysis.id}
            placeId={analysis.place_id}
            placeName={analysis.place_name}
            placeAddress={analysis.place_address}
            centerLat={analysis.center_lat}
            centerLng={analysis.center_lng}
            keyword={analysis.keyword}
            radiusM={analysis.radius_m}
            gridSize={analysis.grid_size}
            points={sortedPoints}
          />
        </div>
      </div>

      <Dialog open={repeatConfirmOpen} onOpenChange={setRepeatConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Repetir análise</DialogTitle>
            <DialogDescription>
              Repetir mantém todos os parâmetros desta análise (local, ponto central, palavra-chave, raio, grade e pontos ativos), mas os resultados serão atualizados. Uma nova análise será criada, ligada a esta.
            </DialogDescription>
          </DialogHeader>
          {repeat.isError && <p className="text-sm text-red-700">Não foi possível repetir a análise. Tente novamente.</p>}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setRepeatConfirmOpen(false)} disabled={repeat.isPending}>Cancelar</Button>
            <Button onClick={() => repeat.mutate()} disabled={repeat.isPending}>{repeat.isPending ? 'Analisando…' : 'Repetir análise'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {analysis.provider === 'mock' && (
        <p className="mb-4 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          Dados de teste: os concorrentes e as posições desta análise são simulados. Para os resultados reais do Google, é preciso ativar o provedor de dados (DataForSEO), que tem custo por consulta.
        </p>
      )}
      {analysis.provider === 'dataforseo' && (
        <label className="mb-4 flex items-start gap-2 rounded-md border bg-muted/30 p-3 text-sm">
          <input
            type="checkbox"
            className="mt-0.5"
            checked={analysis.auto_monthly}
            disabled={autoMonthly.isPending}
            onChange={(e) => autoMonthly.mutate(e.target.checked)}
          />
          <span>
            <strong>Reanálise mensal automática.</strong> A cada ~30 dias, refaz esta análise sozinha com o DataForSEO e grava uma nova versão no histórico.
            Entra num teto conjunto de R$ 50/mês para todas as reanálises automáticas; se o teto for atingido, ela espera o mês seguinte.
            {analysis.last_auto_run && <> Última reanálise automática: {new Date(analysis.last_auto_run).toLocaleDateString('pt-BR')}.</>}
          </span>
        </label>
      )}
      <div className="flex flex-col gap-[1%] lg:flex-row" style={{ margin: '10px 0' }}>
        <aside className="overflow-y-auto rounded-lg border lg:w-[34.5%]" style={{ maxHeight: '69vh' }}>
          <div className="sticky top-0 z-10 space-y-2 bg-[#E9F5EE] p-3">
            <div className="flex items-start gap-2">
              <span className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white" style={{ background: client.arp != null ? positionColor(Math.floor(client.arp)) : positionColor(null) }}>
                {client.found > 0 ? Math.floor(client.arp ?? 21) : '–'}
              </span>
              <div className="min-w-0 flex-1">
                <a href={mapsUrl(analysis.place_id)} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-sm font-semibold text-[#2196F3] hover:underline">
                  {analysis.place_name} <ExternalLink className="size-3 shrink-0" aria-hidden />
                </a>
                {analysis.place_address && <p className="text-xs text-muted-foreground">{analysis.place_address}</p>}
              </div>
            </div>
            <div className="flex flex-wrap gap-1">
              <MetricBadge label="ARP" value={fmt(client.arp, 2)} color={client.arp != null ? positionColor(Math.floor(client.arp)) : undefined} />
              <MetricBadge label="ATRP" value={fmt(client.atrp, 2)} color={client.atrp != null ? positionColor(Math.floor(client.atrp)) : undefined} />
              <MetricBadge label="SoLV" value={`${client.solv}%`} />
              <MetricBadge label="P.E." value={`${client.found}/${client.total}`} />
            </div>
            {!focusIsClient && (
              <button type="button" className="text-xs text-primary underline" onClick={() => setFocusPlaceId(analysis.place_id)}>
                Voltar para a grade do local principal
              </button>
            )}
            <Input
              placeholder={`Pesquisar concorrentes (${others.length})`}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(0)
              }}
            />
          </div>
          <hr />

          <ul>
            {others.map((c) => (
              <li key={c.place_id} className="border-b p-3">
                <div className="flex items-start gap-2">
                  <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full bg-[#0099EE] text-xs font-semibold text-white">
                    {c.ranking_geral}
                  </span>
                  <div className="min-w-0 flex-1">
                    <a href={mapsUrl(c.place_id)} target="_blank" rel="noreferrer" className="flex items-center gap-1 truncate text-sm font-medium text-[#2196F3] hover:underline">
                      {c.nome} <ExternalLink className="size-3 shrink-0" aria-hidden />
                    </a>
                    <p className="truncate text-xs text-muted-foreground">{c.endereco ?? 'Endereço não informado'}</p>
                    <p className="text-xs text-muted-foreground">
                      <Star className="inline size-3 fill-amber-400 text-amber-400" aria-hidden /> {fmt(c.nota, 1)} ({c.avaliacoes ?? 0} avaliações)
                    </p>
                  </div>
                  <button
                    type="button"
                    className="shrink-0 text-muted-foreground hover:text-foreground disabled:opacity-40"
                    disabled={focus === c.place_id}
                    onClick={() => setFocusPlaceId(c.place_id)}
                    aria-label="Ver a grade deste concorrente"
                    title="Ver a grade deste concorrente"
                  >
                    ⋮⋮
                  </button>
                </div>
                <div className="mt-2 flex flex-wrap gap-1">
                  <MetricBadge label="ARP" value={fmt(c.arp, 2)} color={c.arp != null ? positionColor(Math.floor(c.arp)) : undefined} />
                  <MetricBadge label="ATRP" value={fmt(c.atrp, 2)} color={c.atrp != null ? positionColor(Math.floor(c.atrp)) : undefined} />
                  <MetricBadge label="SoLV" value={`${c.solv}%`} />
                  <MetricBadge label="P.E." value={`${c.pontos_encontrados}/${data.points.filter((p) => p.ativo).length}`} />
                </div>
              </li>
            ))}
          </ul>
        </aside>

        <section className="relative overflow-hidden rounded-lg border lg:w-[64.5%]" style={{ height: '69vh' }}>
          <div className="absolute inset-x-0 top-0 z-[500] flex flex-wrap items-center justify-between gap-2 bg-black/50 px-4 py-2 text-xs text-white">
            <span>
              Pesquisando <strong>“{analysis.keyword}”</strong> para <strong>{focusName}</strong>
            </span>
            <span className="flex items-center gap-4">
              <span>📏 {fmt(radiusKm, 1)}km</span>
              <span>⋮⋮ {analysis.grid_size}x{analysis.grid_size}</span>
            </span>
          </div>

          {!focusIsClient && (
            <div className="absolute left-1/2 top-12 z-[500] flex -translate-x-1/2 items-center gap-2">
              <span className="rounded-full bg-[#0099EE] px-5 py-1 text-xs font-medium text-white shadow">Filtrando resultados para o ponto selecionado</span>
              <button
                type="button"
                aria-label="Voltar para todos os pontos"
                className="flex size-6 items-center justify-center rounded-full bg-red-600 text-white shadow"
                onClick={() => setFocusPlaceId(analysis.place_id)}
              >
                ✕
              </button>
            </div>
          )}

          <RankingMap center={{ lat: analysis.center_lat, lng: analysis.center_lng }} radiusKm={radiusKm} points={mapPoints} labels className="absolute inset-0" />

          <div className="absolute inset-x-0 bottom-0 z-[500] flex items-center justify-between p-2.5">
            <button
              type="button"
              className="flex size-9 items-center justify-center rounded bg-white text-foreground shadow"
              aria-label="Baixar grade em PNG"
              title="Baixar grade em PNG"
              onClick={() => downloadGridPng(gridCells(mapPoints.map((p) => ({ ...p, active: true }))), analysis.grid_size, `“${analysis.keyword}” — ${analysis.place_name}`, `ranking-${analysis.keyword.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.png`)}
            >
              ↓
            </button>
            <span className="mx-auto flex items-center gap-1.5 rounded-full bg-white px-5 py-1 text-xs shadow">
              <span className="text-[#0099EE]">⟲</span> {createdAt}
            </span>
          </div>
        </section>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        Clique em um ponto para ver a posição nele. Pontos fora do top 20 aparecem como fora do ranking.
      </p>

      {previous.data && analysis && (() => {
        const before = previous.data.summary as TargetSummary
        const rowsCmp = [
          { label: 'ARP', now: client.arp, was: before.arp, lowerIsBetter: true },
          { label: 'ATRP', now: client.atrp, was: before.atrp, lowerIsBetter: true },
          { label: 'SoLV', now: client.solv, was: before.solv, lowerIsBetter: false },
        ]
        return (
          <section className="mt-6 space-y-2">
            <h2 className="text-sm font-semibold">Comparação com a análise anterior ({new Date(previous.data.created_at).toLocaleDateString('pt-BR')})</h2>
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 text-left text-xs text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 font-medium">Métrica</th>
                    <th className="px-3 py-2 text-right font-medium">Anterior</th>
                    <th className="px-3 py-2 text-right font-medium">Agora</th>
                    <th className="px-3 py-2 text-right font-medium">Variação</th>
                  </tr>
                </thead>
                <tbody>
                  {rowsCmp.map((r) => {
                    const delta = r.now != null && r.was != null ? r.now - r.was : null
                    const better = delta == null || delta === 0 ? null : r.lowerIsBetter ? delta < 0 : delta > 0
                    return (
                      <tr key={r.label} className="border-t">
                        <td className="px-3 py-2">{r.label}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{fmt(r.was, r.label === 'SoLV' ? 0 : 2)}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{fmt(r.now, r.label === 'SoLV' ? 0 : 2)}</td>
                        <td className={`px-3 py-2 text-right tabular-nums ${better == null ? 'text-muted-foreground' : better ? 'text-emerald-700' : 'text-red-700'}`}>
                          {delta == null ? '—' : `${delta > 0 ? '+' : ''}${fmt(delta, r.label === 'SoLV' ? 0 : 2)}${r.label === 'SoLV' ? ' p.p.' : ''}`}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )
      })()}

      <section className="mt-6 space-y-2">
        <h2 className="text-sm font-semibold">Localizações encontradas ({tableRows.length})</h2>
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-sm">
            <thead className="bg-[#0099EE] text-left text-xs text-white">
              <tr>
                <th className="px-3 py-2 font-medium">Nº</th>
                <th className="px-3 py-2 font-medium">Localização</th>
                <th className="px-3 py-2 font-medium">Verificada</th>
                <th className="px-3 py-2 text-right font-medium">Média de avaliações</th>
                <th className="px-3 py-2 text-right font-medium">Total de avaliações</th>
                <th className="px-3 py-2 text-right font-medium">Encontrado em</th>
                <th className="px-3 py-2 text-right font-medium">ARP</th>
                <th className="px-3 py-2 text-right font-medium">ATRP</th>
                <th className="px-3 py-2 text-right font-medium">solV</th>
              </tr>
            </thead>
            <tbody>
              {pageRows.map((c) => (
                <tr key={c.place_id} className={`border-t ${c.is_cliente ? 'bg-primary/5' : ''}`}>
                  <td className="px-3 py-2 tabular-nums">
                    <span className="flex size-9 items-center justify-center rounded-full bg-[#0099EE] text-xs font-semibold text-white">{c.ranking_geral}</span>
                  </td>
                  <td className="px-3 py-2">
                    <div className="font-medium text-[#2196F3]">{c.nome}</div>
                    <div className="text-xs text-muted-foreground">{c.endereco ?? 'Endereço não informado'}</div>
                    {c.is_cliente && <span className="mt-0.5 inline-block rounded-full bg-emerald-600 px-1.5 py-0.5 text-[10px] font-medium text-white">Localização principal</span>}
                  </td>
                  <td className="px-3 py-2 text-xs">
                    <span className={`rounded px-1.5 py-0.5 ${c.verificado ? 'bg-muted text-muted-foreground' : 'bg-rose-100 text-rose-700'}`}>{c.verificado ? 'Sim' : 'Não'}</span>
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums"><Star className="inline size-3 fill-amber-400 text-amber-400" aria-hidden /> {fmt(c.nota, 1)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{c.avaliacoes ?? 0}</td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {c.pontos_encontrados} / {allCount}<br />
                    <span className="text-xs text-muted-foreground">{fmt(allCount ? (c.pontos_encontrados / allCount) * 100 : 0, 0)}%</span>
                  </td>
                  <td className="px-3 py-2 text-right"><ScaleBadge value={c.arp} /></td>
                  <td className="px-3 py-2 text-right"><ScaleBadge value={c.atrp} /></td>
                  <td className="px-3 py-2 text-right tabular-nums">{c.solv}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-end gap-2 text-sm">
          <Button size="sm" variant="outline" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>Anterior</Button>
          <span className="tabular-nums text-muted-foreground">
            {page + 1} de {pageCount}
          </span>
          <Button size="sm" variant="outline" disabled={page + 1 >= pageCount} onClick={() => setPage((p) => p + 1)}>Próxima</Button>
        </div>
      </section>

      <div className="mt-6">
        <RankingHeatMap pins={heatPins} />
      </div>
    </AppShell>
  )
}
