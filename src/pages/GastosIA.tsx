import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { AppShell } from '@/components/layout/AppShell'
import { Skeleton } from '@/components/ui/skeleton'
import { ZoomChart } from '@/components/gbp/ZoomChart'
import { getAiSpendSources } from '@/lib/api'
import { summarizeUsage, usageRowsFromSources } from '@/lib/ai-usage'

const brl = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const num = (n: number) => n.toLocaleString('pt-BR')

// Custos variáveis do sistema: OpenAI, DataForSEO e Google Places.
export default function GastosIA() {
  const usage = useQuery({ queryKey: ['ai-spend-sources'], queryFn: getAiSpendSources, refetchInterval: 60_000 })
  const s = useMemo(
    () => (usage.data ? summarizeUsage(usageRowsFromSources(usage.data), new Date()) : summarizeUsage([], new Date())),
    [usage.data],
  )
  const capPct = Math.min(100, Math.round((s.artsMonthBrl / s.artsCapBrl) * 100))

  return (
    <AppShell title="Gastos" subtitle="OpenAI, DataForSEO e Google Places em todas as telas do sistema">
      {usage.isLoading && <Skeleton className="h-64 w-full" />}
      {!usage.isLoading && (
        <div className="space-y-6">
          <section aria-labelledby="month-title" className="space-y-3">
            <h2 id="month-title" className="text-sm font-semibold">Este mês</h2>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <Card label="Custo em reais" value={brl(s.month.brl)} />
              <Card label="Chamadas" value={num(s.month.calls)} />
              <Card label="Tokens de entrada" value={num(s.month.promptTokens)} />
              <Card label="Tokens de saída" value={num(s.month.completionTokens)} />
            </div>
          </section>

          <section aria-labelledby="cap-title" className="rounded-lg border bg-card p-4">
            <h2 id="cap-title" className="mb-2 text-sm font-semibold">Teto das artes com IA</h2>
            <div className="mb-2 flex items-center justify-between text-sm">
              <span>{brl(s.artsMonthBrl)} de {brl(s.artsCapBrl)}</span>
              <span className="tabular-nums text-muted-foreground">{capPct}%</span>
            </div>
            <div className="h-3 rounded bg-muted" aria-hidden><div className={`h-3 rounded ${capPct >= 100 ? 'bg-red-500' : 'bg-primary'}`} style={{ width: `${capPct}%` }} /></div>
            <p className="mt-2 text-xs text-muted-foreground">Quando o teto é atingido, novas artes ficam pendentes até o mês seguinte.</p>
          </section>

          <section aria-labelledby="src-title" className="space-y-2">
            <h2 id="src-title" className="text-sm font-semibold">Gasto por tela</h2>
            {s.bySource.length === 0 ? <p className="text-sm text-muted-foreground">Nenhum gasto neste mês.</p> : (
              <div className="overflow-x-auto rounded-lg border">
                <table className="w-full text-sm">
                  <thead className="bg-muted/40 text-left text-xs text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2 font-medium">Tela ou função</th>
                      <th className="px-3 py-2 text-right font-medium">Chamadas</th>
                      <th className="px-3 py-2 text-right font-medium">Tokens entrada</th>
                      <th className="px-3 py-2 text-right font-medium">Tokens saída</th>
                      <th className="px-3 py-2 text-right font-medium">Imagens</th>
                      <th className="px-3 py-2 text-right font-medium">Custo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {s.bySource.map((r) => (
                      <tr key={r.source} className="border-t">
                        <td className="px-3 py-2">{r.source}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{num(r.calls)}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{num(r.promptTokens)}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{num(r.completionTokens)}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{num(r.images)}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{brl(r.brl)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section aria-labelledby="daily-title" className="rounded-lg border bg-card p-4">
            <h2 id="daily-title" className="mb-3 text-sm font-semibold">Custo por dia (R$)</h2>
            {s.daily.length === 0 ? <p className="text-sm text-muted-foreground">Sem gastos neste mês.</p> : <ZoomChart title="Custo por dia" color="#7c3aed" data={s.daily.map((d) => ({ date: d.date, value: d.value }))} />}
          </section>

          <section aria-labelledby="hist-title" className="rounded-lg border bg-card p-4">
            <h2 id="hist-title" className="mb-2 text-sm font-semibold">Histórico desde o início</h2>
            <p className="text-sm">
              <strong>{brl(s.total.brl)}</strong> em {num(s.total.calls)} chamadas, com {num(s.total.promptTokens + s.total.completionTokens)} tokens e {num(s.total.images)} imagens.
            </p>
            <p className="mt-2 text-xs text-muted-foreground">
              Câmbio de R$ 5,50 por dólar. OpenAI, DataForSEO e artes usam o custo cobrado pela API. Itens marcados como estimado são pela tabela de preços do Google e devem ser conferidos na fatura.
            </p>
          </section>
        </div>
      )}
    </AppShell>
  )
}

function Card({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border bg-card p-3">
      <div className="text-lg font-semibold tabular-nums">{value}</div>
      <div className="text-xs text-muted-foreground">{label}</div>
    </div>
  )
}
