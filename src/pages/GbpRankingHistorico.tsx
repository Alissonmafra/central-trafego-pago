import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, CalendarClock, Pencil, Trash2 } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import {
  deleteLocalRankingAnalysis,
  deleteRankingSchedule,
  getLocalRankingAnalyses,
  getRankingPointsForAnalyses,
  getRankingSchedules,
  setRankingScheduleActive,
  updateRankingSchedule,
  type LocalRankingAnalysisRow,
  type RankingScheduleFrequency,
  type RankingScheduleRow,
} from '@/lib/api'
import { gridCells } from '@/lib/ranking/local-analysis'
import { positionColor } from '@/lib/ranking/local-spec'
import type { TargetSummary } from '@/lib/ranking/local-processor'

const FREQUENCY_LABEL: Record<RankingScheduleFrequency, string> = {
  once: 'Uma vez',
  daily: 'Diariamente',
  weekly: 'Semanalmente',
  biweekly: 'A cada duas semanas',
  monthly: 'Mensalmente',
}

// Miniatura ~78×55px (doc 18, seção 9.4): a grade inteira cabe nesse retângulo, não importa o tamanho n×n.
function MiniGrid({ size, cells }: { size: number; cells: { row: number; col: number; rank: number | null }[] }) {
  const byKey = new Map(cells.map((c) => [`${c.row}|${c.col}`, c.rank]))
  return (
    <div className="inline-grid gap-px bg-white p-[1px]" style={{ width: 78, height: 55, gridTemplateColumns: `repeat(${size}, 1fr)`, gridTemplateRows: `repeat(${size}, 1fr)` }} aria-hidden>
      {Array.from({ length: size * size }).map((_, i) => {
        const row = Math.floor(i / size)
        const col = i % size
        const has = byKey.has(`${row}|${col}`)
        const rank = byKey.get(`${row}|${col}`) ?? null
        return <span key={i} style={{ background: has ? positionColor(rank) : 'transparent' }} />
      })}
    </div>
  )
}

const STATUS_LABEL: Record<string, string> = { completed: 'Completo', processing: 'Processando', failed: 'Erro' }
const STATUS_CLASS: Record<string, string> = { completed: 'text-emerald-700', processing: 'text-amber-700', failed: 'text-red-600' }

function fmt(value: number | null | undefined, digits: number) {
  if (value == null) return '—'
  return value.toLocaleString('pt-BR', { minimumFractionDigits: digits, maximumFractionDigits: digits })
}

function Seal({ value }: { value: number | null }) {
  if (value == null) return <span className="text-muted-foreground">—</span>
  return (
    <span className="inline-block min-w-12 rounded px-1.5 py-0.5 text-center text-xs font-semibold text-white tabular-nums" style={{ background: positionColor(Math.floor(value)) }}>
      {fmt(value, 2)}
    </span>
  )
}

const PAGE_SIZES = [10, 30, 50, 100]

export default function GbpRankingHistorico() {
  const navigate = useNavigate()
  const [tab, setTab] = useState<'analises' | 'agendamentos'>('analises')
  const [search, setSearch] = useState('')
  const [pageSize, setPageSize] = useState(30)
  const queryClient = useQueryClient()
  const analyses = useQuery({ queryKey: ['ranking-local-history'], queryFn: getLocalRankingAnalyses, refetchInterval: 15_000 })
  const ids = (analyses.data ?? []).map((a) => a.id)
  const points = useQuery({ queryKey: ['ranking-local-history-points', ids.join(',')], queryFn: () => getRankingPointsForAnalyses(ids), enabled: ids.length > 0 })
  const pointsByAnalysis = useMemo(() => {
    const map = new Map<number, { lat: number; lng: number; active: boolean; rank: number | null }[]>()
    for (const p of points.data ?? []) {
      map.set(p.analysis_id, [...(map.get(p.analysis_id) ?? []), { lat: p.lat, lng: p.lng, active: p.ativo, rank: p.target_position }])
    }
    return map
  }, [points.data])
  const remove = useMutation({
    mutationFn: (id: number) => deleteLocalRankingAnalysis(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['ranking-local-history'] }),
  })

  const schedules = useQuery({ queryKey: ['ranking-schedules'], queryFn: getRankingSchedules, enabled: tab === 'agendamentos' })
  const [editingId, setEditingId] = useState<number | null>(null)
  const [editFrequency, setEditFrequency] = useState<RankingScheduleFrequency>('weekly')
  const [editNextRun, setEditNextRun] = useState('')
  const toggleScheduleActive = useMutation({
    mutationFn: ({ id, active }: { id: number; active: boolean }) => setRankingScheduleActive(id, active),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['ranking-schedules'] }),
  })
  const saveScheduleEdit = useMutation({
    mutationFn: (id: number) => updateRankingSchedule(id, { frequency: editFrequency, next_run: new Date(editNextRun).toISOString() }),
    onSuccess: () => {
      setEditingId(null)
      queryClient.invalidateQueries({ queryKey: ['ranking-schedules'] })
    },
  })
  const removeSchedule = useMutation({
    mutationFn: (id: number) => deleteRankingSchedule(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['ranking-schedules'] }),
  })
  const toDatetimeLocal = (iso: string) => {
    const d = new Date(iso)
    const pad = (n: number) => String(n).padStart(2, '0')
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
  }
  const startEdit = (s: RankingScheduleRow) => {
    setEditingId(s.id)
    setEditFrequency(s.frequency)
    setEditNextRun(toDatetimeLocal(s.next_run))
  }

  const filtered = useMemo(() => {
    const list = analyses.data ?? []
    const q = search.trim().toLowerCase()
    return q ? list.filter((a) => a.place_name.toLowerCase().includes(q) || a.keyword.toLowerCase().includes(q)) : list
  }, [analyses.data, search])
  const rows = filtered.slice(0, pageSize)

  return (
    <AppShell title="Histórico de análises" subtitle="Análises de ranking local já feitas">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <Link to="/gbp/ranking" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden /> Ranking local
        </Link>
        <Link to="/gbp/ranking/consumo" className="text-sm text-primary hover:underline">Ver consumo</Link>
      </div>

      <div role="tablist" className="mb-3 inline-flex rounded-md border p-0.5">
        <button type="button" role="tab" aria-selected={tab === 'analises'} className={`px-3 py-1.5 text-sm ${tab === 'analises' ? 'rounded bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'}`} onClick={() => setTab('analises')}>Análises</button>
        <button type="button" role="tab" aria-selected={tab === 'agendamentos'} className={`px-3 py-1.5 text-sm ${tab === 'agendamentos' ? 'rounded bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'}`} onClick={() => setTab('agendamentos')}>Agendamentos</button>
      </div>

      {tab === 'analises' && (
      <div className="rounded-lg border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 p-4">
          <h2 className="text-base font-medium">Histórico de análises</h2>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 pb-3">
          <div className="max-w-sm flex-1">
            <Input placeholder="Buscar registros" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
            Exibir
            <select className="h-8 rounded-md border bg-background px-1.5 text-xs" value={pageSize} onChange={(e) => setPageSize(Number(e.target.value))}>
              {PAGE_SIZES.map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
            resultados por página
          </label>
        </div>

      {analyses.isLoading && <Skeleton className="h-64 w-full" />}
      {!analyses.isLoading && rows.length === 0 && <p className="py-12 text-center text-sm text-muted-foreground">Nenhuma análise ainda.</p>}

      {rows.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs font-bold text-white" style={{ background: '#00AA66' }}>
              <tr>
                <th className="px-[18px] py-2.5 font-bold">Local</th>
                <th className="px-[18px] py-2.5 font-bold">Palavra-chave</th>
                <th className="px-[18px] py-2.5 text-right font-bold">Raio</th>
                <th className="px-[18px] py-2.5 text-right font-bold">Grade</th>
                <th className="px-[18px] py-2.5 text-right font-bold">Pontos</th>
                <th className="px-[18px] py-2.5 font-bold">Data</th>
                <th className="px-[18px] py-2.5 text-right font-bold">ARP</th>
                <th className="px-[18px] py-2.5 text-right font-bold">ATRP</th>
                <th className="px-[18px] py-2.5 text-right font-bold">solV</th>
                <th className="px-[18px] py-2.5 font-bold">Resultado</th>
                <th className="px-[18px] py-2.5 font-bold">Status</th>
                <th className="px-[18px] py-2.5" />
              </tr>
            </thead>
            <tbody>
              {rows.map((a: LocalRankingAnalysisRow) => {
                const s = a.summary as TargetSummary | null
                const clickable = a.status === 'completed'
                return (
                  <tr
                    key={a.id}
                    className={`h-[58px] border-b border-[#DDD] bg-black/[.02] ${clickable ? 'cursor-pointer hover:bg-muted/30' : ''}`}
                    onClick={() => clickable && navigate(`/gbp/ranking/${a.id}`)}
                  >
                    <td className="px-2.5 py-2">
                      <div className="flex items-center gap-1.5">
                        <span className="font-medium text-[#2196F3]">{a.place_name}</span>
                        {a.schedule_id != null && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-violet-100 px-1.5 py-0.5 text-[10px] font-medium text-violet-700">
                            <CalendarClock className="size-2.5" aria-hidden /> Agendada
                          </span>
                        )}
                      </div>
                      {a.place_address && <div className="text-xs text-muted-foreground">{a.place_address}</div>}
                    </td>
                    <td className="px-2.5 py-2">{a.keyword}</td>
                    <td className="px-2.5 py-2 text-right tabular-nums">{fmt(a.radius_m / 1000, 2)}km</td>
                    <td className="px-2.5 py-2 text-right tabular-nums">{a.grid_size}×{a.grid_size}</td>
                    <td className="px-2.5 py-2 text-right tabular-nums">{a.active_points}</td>
                    <td className="px-2.5 py-2 text-xs text-muted-foreground">{new Date(a.created_at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).replace(',', '')}</td>
                    <td className="px-2.5 py-2 text-right"><Seal value={s?.arp ?? null} /></td>
                    <td className="px-2.5 py-2 text-right"><Seal value={s?.atrp ?? null} /></td>
                    <td className="px-2.5 py-2 text-right tabular-nums">{s ? `${s.solv}%` : '—'}</td>
                    <td className="px-2.5 py-2">
                      <MiniGrid size={a.grid_size} cells={gridCells(pointsByAnalysis.get(a.id) ?? []).map((c) => ({ row: c.row, col: c.col, rank: c.rank }))} />
                    </td>
                    <td className="px-2.5 py-2 text-xs"><span className={STATUS_CLASS[a.status] ?? 'text-muted-foreground'}>{STATUS_LABEL[a.status] ?? a.status}</span></td>
                    <td className="px-2.5 py-2 text-right">
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label="Apagar análise"
                        disabled={remove.isPending}
                        onClick={(e) => {
                          e.stopPropagation()
                          if (window.confirm(`Apagar a análise de “${a.keyword}” para ${a.place_name}?`)) remove.mutate(a.id)
                        }}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      </div>
      )}

      {tab === 'agendamentos' && (
        <div className="rounded-lg border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-3 p-4">
            <h2 className="text-base font-medium">Agendamentos</h2>
          </div>
          {schedules.isLoading && <Skeleton className="h-48 w-full" />}
          {!schedules.isLoading && (schedules.data ?? []).length === 0 && (
            <p className="px-4 pb-6 text-sm text-muted-foreground">Nenhum agendamento criado. Abra uma análise e use o botão "Agendar análise".</p>
          )}
          {(schedules.data ?? []).length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-xs font-bold text-white" style={{ background: '#00AA66' }}>
                  <tr>
                    <th className="px-[18px] py-2.5 font-bold">Local</th>
                    <th className="px-[18px] py-2.5 font-bold">Palavra-chave</th>
                    <th className="px-[18px] py-2.5 text-right font-bold">Raio</th>
                    <th className="px-[18px] py-2.5 text-right font-bold">Grade</th>
                    <th className="px-[18px] py-2.5 font-bold">Frequência</th>
                    <th className="px-[18px] py-2.5 font-bold">Próxima execução</th>
                    <th className="px-[18px] py-2.5 font-bold">Ativo</th>
                    <th className="px-[18px] py-2.5" />
                  </tr>
                </thead>
                <tbody>
                  {(schedules.data ?? []).map((s) => {
                    const editing = editingId === s.id
                    return (
                      <tr key={s.id} className="h-[58px] border-b border-[#DDD] bg-black/[.02]">
                        <td className="px-2.5 py-2">
                          <div className="font-medium">{s.place_name}</div>
                          {s.place_address && <div className="text-xs text-muted-foreground">{s.place_address}</div>}
                        </td>
                        <td className="px-2.5 py-2">{s.keyword}</td>
                        <td className="px-2.5 py-2 text-right tabular-nums">{fmt(s.radius_m / 1000, 2)}km</td>
                        <td className="px-2.5 py-2 text-right tabular-nums">{s.grid_size}×{s.grid_size}</td>
                        <td className="px-2.5 py-2">
                          {editing ? (
                            <select className="h-8 rounded-md border bg-background px-1.5 text-xs" value={editFrequency} onChange={(e) => setEditFrequency(e.target.value as RankingScheduleFrequency)}>
                              {(Object.keys(FREQUENCY_LABEL) as RankingScheduleFrequency[]).map((f) => <option key={f} value={f}>{FREQUENCY_LABEL[f]}</option>)}
                            </select>
                          ) : FREQUENCY_LABEL[s.frequency]}
                        </td>
                        <td className="px-2.5 py-2 text-xs text-muted-foreground">
                          {editing ? (
                            <input type="datetime-local" className="h-8 rounded-md border bg-background px-1.5 text-xs" value={editNextRun} onChange={(e) => setEditNextRun(e.target.value)} />
                          ) : (
                            new Date(s.next_run).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).replace(',', '')
                          )}
                        </td>
                        <td className="px-2.5 py-2">
                          <input
                            type="checkbox"
                            checked={s.active}
                            disabled={toggleScheduleActive.isPending}
                            onChange={(e) => toggleScheduleActive.mutate({ id: s.id, active: e.target.checked })}
                            aria-label={s.active ? 'Desativar agendamento' : 'Ativar agendamento'}
                          />
                        </td>
                        <td className="px-2.5 py-2 text-right">
                          {editing ? (
                            <div className="flex justify-end gap-1">
                              <Button size="sm" disabled={saveScheduleEdit.isPending} onClick={() => saveScheduleEdit.mutate(s.id)}>Salvar</Button>
                              <Button size="sm" variant="ghost" onClick={() => setEditingId(null)}>Cancelar</Button>
                            </div>
                          ) : (
                            <div className="flex justify-end gap-1">
                              <Button size="icon" variant="ghost" aria-label="Editar agendamento" onClick={() => startEdit(s)}><Pencil className="size-4" /></Button>
                              <Button
                                size="icon"
                                variant="ghost"
                                aria-label="Excluir agendamento"
                                disabled={removeSchedule.isPending}
                                onClick={() => { if (window.confirm(`Excluir o agendamento de “${s.keyword}” para ${s.place_name}?`)) removeSchedule.mutate(s.id) }}
                              >
                                <Trash2 className="size-4" />
                              </Button>
                            </div>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </AppShell>
  )
}
