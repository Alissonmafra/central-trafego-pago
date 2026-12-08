import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, CalendarClock } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { getLocalRankingAnalyses, getRankingPaidUsage, type LocalRankingAnalysisRow } from '@/lib/api'

const PAGE_SIZES = [10, 30, 50, 100]
const fmtUsd = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'USD' })
const fmtDate = (iso: string) => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })

function startOfMonth(d: Date, offsetMonths = 0) {
  return new Date(d.getFullYear(), d.getMonth() + offsetMonths, 1)
}

// Consumo de ranking (doc 18, §8.1 e doc 25, §16): aqui não vendemos créditos, então em vez do "saldo
// e recarga" da referência, mostramos o custo real do provedor por mês, registrado a cada análise.
export default function GbpRankingConsumo() {
  const [search, setSearch] = useState('')
  const [pageSize, setPageSize] = useState(30)

  const since = useMemo(() => startOfMonth(new Date(), -1).toISOString(), [])
  const usage = useQuery({ queryKey: ['ranking-paid-usage', since], queryFn: () => getRankingPaidUsage(since) })
  const analyses = useQuery({ queryKey: ['local-ranking-analyses'], queryFn: getLocalRankingAnalyses })

  const now = new Date()
  const thisMonthStart = startOfMonth(now).getTime()
  const lastMonthStart = startOfMonth(now, -1).getTime()
  const costThisMonth = (usage.data ?? []).filter((u) => new Date(u.created_at).getTime() >= thisMonthStart).reduce((a, u) => a + (u.cost_usd ?? 0), 0)
  const costLastMonth = (usage.data ?? []).filter((u) => {
    const t = new Date(u.created_at).getTime()
    return t >= lastMonthStart && t < thisMonthStart
  }).reduce((a, u) => a + (u.cost_usd ?? 0), 0)
  // Análises de teste (provedor simulado) não consomem créditos, por isso ficam fora do consumo.
  const paidAnalyses = useMemo(() => (analyses.data ?? []).filter((a) => a.provider !== 'mock'), [analyses.data])
  const analysesThisMonth = paidAnalyses.filter((a) => new Date(a.created_at).getTime() >= thisMonthStart).length

  const filtered = useMemo(() => {
    const list = paidAnalyses
    const q = search.trim().toLowerCase()
    return (q ? list.filter((a) => a.place_name.toLowerCase().includes(q) || a.keyword.toLowerCase().includes(q)) : list).slice(0, pageSize)
  }, [paidAnalyses, search, pageSize])

  return (
    <AppShell title="Consumo" subtitle="Custo do provedor de ranking por análise e por mês">
      <Link to="/gbp/ranking" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Ranking local
      </Link>

      <section className="mb-6 grid gap-4 sm:grid-cols-3">
        <div className="rounded-lg border bg-card p-4" style={{ borderColor: '#00AA66' }}>
          <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Custo este mês</div>
          <div className="text-2xl font-bold tabular-nums" style={{ color: '#00AA66' }}>{usage.isLoading ? '…' : fmtUsd(costThisMonth)}</div>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Custo no mês anterior</div>
          <div className="text-2xl font-bold tabular-nums">{usage.isLoading ? '…' : fmtUsd(costLastMonth)}</div>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Análises este mês</div>
          <div className="text-2xl font-bold tabular-nums">{analyses.isLoading ? '…' : analysesThisMonth}</div>
        </div>
      </section>
      <p className="mb-6 text-xs text-muted-foreground">
        Valores em dólar, o que o provedor de dados cobra por análise (não vendemos créditos para os clientes; isso é custo interno da agência).
      </p>

      <div className="rounded-lg border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 p-4">
          <h2 className="text-base font-medium">Histórico de uso</h2>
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
        {!analyses.isLoading && filtered.length === 0 && <p className="py-12 text-center text-sm text-muted-foreground">Nenhuma análise com dados reais ainda.</p>}

        {filtered.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs font-bold text-white" style={{ background: '#00AA66' }}>
                <tr>
                  <th className="px-[18px] py-2.5 font-bold">Localização</th>
                  <th className="px-[18px] py-2.5 font-bold">Palavra-chave</th>
                  <th className="px-[18px] py-2.5 text-right font-bold">Grade</th>
                  <th className="px-[18px] py-2.5 font-bold">Agendado</th>
                  <th className="px-[18px] py-2.5 font-bold">Data</th>
                  <th className="px-[18px] py-2.5 text-right font-bold">Créditos</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((a: LocalRankingAnalysisRow) => (
                  <tr key={a.id} className="border-b" style={{ background: 'rgba(0,0,0,.02)' }}>
                    <td className="px-[10px] py-2">
                      <div className="font-medium">{a.place_name}</div>
                      <div className="text-xs text-muted-foreground">{a.place_address ?? ''}</div>
                    </td>
                    <td className="px-[10px] py-2">{a.keyword}</td>
                    <td className="px-[10px] py-2 text-right tabular-nums">{a.grid_size}x{a.grid_size}</td>
                    <td className="px-[10px] py-2">
                      {a.schedule_id != null ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2 py-0.5 text-xs font-medium text-sky-800">
                          <CalendarClock className="size-3" aria-hidden /> Sim
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground">Não</span>
                      )}
                    </td>
                    <td className="px-[10px] py-2 text-xs">{fmtDate(a.created_at)}</td>
                    <td className="px-[10px] py-2 text-right tabular-nums">{a.cost_units}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AppShell>
  )
}
