import { useEffect, useMemo, useState } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Star } from 'lucide-react'
import {
  dropRisk,
  fiveStarsNeeded,
  growthEffort,
  HEALTH_LEVELS,
  levelForRating,
  levelsAbove,
  magicNumberWarning,
  realAverage,
  starSum,
  timeProjection,
  totalReviews,
  type StarDistribution,
} from '@/lib/gbp/review-simulator'

const fmtInt = (n: number) => n.toLocaleString('pt-BR')
const fmt1 = (n: number) => n.toFixed(1).replace('.', ',')

// Larguras aproximadas das faixas da escala de saúde, para a régua visual (1,0–5,0 = 100%).
const HEALTH_WIDTHS = [
  { name: 'Ruim', pct: 19, color: '#D33D44' },
  { name: 'Alerta', pct: 16, color: '#F97316' },
  { name: 'Atenção', pct: 8, color: '#FCC111' },
  { name: 'Confiável', pct: 8, color: '#51CF66' },
  { name: 'Excelente', pct: 7.5, color: '#00995C' },
]

function StarMark({ className = 'fill-amber-400 text-amber-400' }: { className?: string }) {
  return <Star className={`inline size-3 -translate-y-px ${className}`} aria-hidden />
}

function Stars({ value }: { value: number }) {
  return (
    <span className="inline-flex" aria-hidden>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} className={`size-4 ${value >= n - 0.25 ? 'fill-amber-400 text-amber-400' : 'fill-muted text-muted'}`} />
      ))}
    </span>
  )
}

export function ReviewSimulatorModal({
  open,
  onOpenChange,
  businessName,
  distribution,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  businessName: string | null
  distribution: StarDistribution | null
}) {
  const total = distribution ? totalReviews(distribution) : 0
  const sum = distribution ? starSum(distribution) : 0
  const rating = distribution ? realAverage(distribution) : 0
  const displayed = Math.round(rating * 10) / 10
  const currentLevel = levelForRating(displayed)
  const above = levelsAbove(displayed)

  const defaultTarget = Math.round((above[0]?.min ?? displayed + 0.2) * 10) / 10
  const [target, setTarget] = useState(defaultTarget)
  const [rate, setRate] = useState(5)
  const [period, setPeriod] = useState<'day' | 'week' | 'month'>('week')

  // O modal fica montado antes dos dados reais chegarem (distribution começa null), então o valor inicial
  // de "target" precisa ser recalculado quando o modal é realmente aberto, não só uma vez no mount.
  useEffect(() => {
    if (open) setTarget(defaultTarget)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const magic = useMemo(() => fiveStarsNeeded(total, sum, target), [total, sum, target])
  const magicN = magic.n === 'impossible' ? null : magic.n
  const warning = magicN != null ? magicNumberWarning(magicN) : null
  const projection = magicN != null ? timeProjection(magicN, rate, period) : null
  const risk = useMemo(() => dropRisk(total, sum, currentLevel.min), [total, sum, currentLevel.min])

  const shortcuts: { label: string; rate: number }[] = [
    { label: 'Conservador', rate: 2 },
    { label: 'Moderado', rate: 5 },
    { label: 'Acelerado', rate: 10 },
  ]

  if (!distribution) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88vh] w-full max-w-5xl overflow-y-auto sm:max-w-5xl">
        <DialogHeader>
          <DialogTitle>🧮 Simulador de avaliações</DialogTitle>
        </DialogHeader>
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/30 p-3 text-sm">
          <span className="font-medium">{businessName ?? 'Perfil da Empresa no Google'}</span>
          <span className="text-muted-foreground">Total {fmtInt(total)} · Nota {fmt1(displayed)}<StarMark /></span>
        </div>

        <div className="grid gap-4 lg:grid-cols-[62%_1fr]">
          <div className="space-y-4">
            <div className="rounded-lg border p-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-col items-center gap-1">
                  {/* Anel de progresso verde (doc 24, §6.1). */}
                  <div
                    className="flex size-24 shrink-0 items-center justify-center rounded-full"
                    style={{ background: `conic-gradient(#10B981 ${Math.min(100, (displayed / 5) * 100)}%, #E2E8F0 0)` }}
                  >
                    <div className="flex size-20 flex-col items-center justify-center rounded-full bg-card text-center">
                      <span className="text-xl font-bold tabular-nums">{fmt1(displayed)}</span>
                      <Stars value={displayed} />
                      <span className="text-[9px] text-muted-foreground">{fmtInt(total)} avaliações</span>
                    </div>
                  </div>
                  <span className="mt-1 inline-block rounded-full border px-2.5 py-0.5 text-xs font-semibold uppercase" style={{ color: currentLevel.color, borderColor: currentLevel.color }}>
                    {currentLevel.name}
                  </span>
                </div>
                <div className="flex-1 space-y-1">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>Meta desejada</span>
                    <span className="font-semibold text-foreground">{fmt1(target)}<StarMark /> {levelForRating(target).name}</span>
                  </div>
                  <input
                    type="range"
                    min={Math.round((displayed + 0.1) * 10) / 10}
                    max={5}
                    step={0.1}
                    value={target}
                    onChange={(e) => setTarget(Number(e.target.value))}
                    className="w-full accent-emerald-600"
                  />
                </div>
              </div>
              <div className="mt-3 flex h-2 overflow-hidden rounded-full">
                {HEALTH_WIDTHS.map((h) => (
                  <div key={h.name} style={{ width: `${h.pct}%`, background: h.color, opacity: h.name === currentLevel.name ? 1 : 0.5 }} />
                ))}
              </div>
              <div className="mt-1 flex justify-between text-[10px] uppercase text-muted-foreground">
                {HEALTH_WIDTHS.map((h) => <span key={h.name}>{h.name}</span>)}
              </div>
            </div>

            <div className="rounded-lg border p-4">
              <h3 className="mb-2 text-sm font-semibold">⏱ Projeção de tempo</h3>
              <div className="flex flex-wrap items-end gap-2">
                <label className="text-xs">
                  <span className="block text-muted-foreground">Ritmo</span>
                  <input type="number" min={1} value={rate} onChange={(e) => setRate(Math.max(1, Number(e.target.value)))} className="h-8 w-16 rounded-md border bg-background px-2" />
                </label>
                <select className="h-8 rounded-md border bg-background px-2 text-xs" value={period} onChange={(e) => setPeriod(e.target.value as typeof period)}>
                  <option value="day">por dia</option>
                  <option value="week">por semana</option>
                  <option value="month">por mês</option>
                </select>
                <div className="flex gap-1.5">
                  {shortcuts.map((s) => (
                    <Button key={s.label} type="button" size="sm" variant={rate === s.rate && period === 'week' ? 'default' : 'outline'} onClick={() => { setRate(s.rate); setPeriod('week') }}>
                      {s.label} ({s.rate}/sem)
                    </Button>
                  ))}
                </div>
              </div>
              {projection && (
                <p className="mt-3 text-sm text-muted-foreground">
                  Previsão de conclusão: <strong className="text-foreground">~{projection.months} meses e {projection.remainderWeeks} sem.</strong> (~{fmtInt(projection.days)} dias), por volta de{' '}
                  <strong className="text-foreground">{new Date(Date.now() + projection.days * 86_400_000).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' })}</strong>.
                </p>
              )}
            </div>

            {above.length > 0 && (
              <div className="rounded-lg border p-4">
                <h3 className="mb-2 text-sm font-semibold">📈 Oportunidade de crescimento</h3>
                <div className="grid gap-2 sm:grid-cols-3">
                  {above.map((lvl) => {
                    const r = fiveStarsNeeded(total, sum, lvl.min)
                    const n = r.n === 'impossible' ? null : r.n
                    const effort = n != null ? growthEffort(n) : null
                    return (
                      <div key={lvl.name} className="rounded-md border p-3 text-center">
                        <div className="text-xs font-semibold uppercase" style={{ color: lvl.color }}>{lvl.name} ({fmt1(lvl.min)})</div>
                        <div className="text-xl font-bold tabular-nums">{n != null ? `+${fmtInt(n)}` : '—'}</div>
                        {effort && <div className="text-xs font-medium" style={{ color: effort.color }}>{effort.label}</div>}
                      </div>
                    )
                  })}
                </div>
              </div>
            )}

            <div className="rounded-lg border p-4">
              <h3 className="mb-2 text-sm font-semibold">🛡 Análise de risco de queda</h3>
              <p className="mb-2 text-xs text-muted-foreground">Use para mostrar ao cliente a importância de manter a qualidade do atendimento.</p>
              <div className="grid gap-2 sm:grid-cols-3">
                <div className="rounded-md border border-red-200 bg-red-50 p-3 text-center dark:border-red-900 dark:bg-red-950/30">
                  <div className="text-xs text-muted-foreground">Pior cenário (1<StarMark />)</div>
                  <div className="text-xl font-bold tabular-nums text-red-700 dark:text-red-400">{fmtInt(risk.oneStar)}</div>
                </div>
                <div className="rounded-md border border-orange-200 bg-orange-50 p-3 text-center dark:border-orange-900 dark:bg-orange-950/30">
                  <div className="text-xs text-muted-foreground">Cenário ruim (2<StarMark />)</div>
                  <div className="text-xl font-bold tabular-nums text-orange-700 dark:text-orange-400">{fmtInt(risk.twoStar)}</div>
                </div>
                <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-center dark:border-amber-900 dark:bg-amber-950/30">
                  <div className="text-xs text-muted-foreground">Cenário moderado (3<StarMark />)</div>
                  <div className="text-xl font-bold tabular-nums text-amber-700 dark:text-amber-400">{fmtInt(risk.threeStar)}</div>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div className="rounded-2xl p-5 text-white shadow-lg" style={{ background: 'linear-gradient(135deg,#2563EB,#1E40AF)' }}>
              <div className="text-xs font-medium uppercase tracking-wide text-blue-100">Número mágico</div>
              <div className="text-[72px] font-black leading-none tabular-nums">{magicN != null ? fmtInt(magicN) : '—'}</div>
              <div className="text-sm text-blue-100">Avaliações <StarMark className="fill-white text-white" />5 necessárias</div>
              <div className="mt-3 flex items-center justify-between rounded-md bg-black/20 px-3 py-1.5 text-xs">
                <span>Atual {fmt1(displayed)}</span>
                <span>→</span>
                <span>Meta {fmt1(target)}</span>
              </div>
              {magicN != null && (
                <p className="mt-2 text-xs text-blue-100">
                  Nova nota: {fmt1(target)} com {fmtInt(total + magicN)} avaliações
                </p>
              )}
              {warning && (
                <div className={`mt-2 rounded-md px-3 py-1.5 text-xs font-medium ${warning.level === 'red' ? 'bg-red-500/30' : 'bg-amber-400/30'}`}>
                  ⚠ {warning.text}
                </div>
              )}
            </div>
            <Button
              className="w-full rounded-full font-semibold uppercase tracking-wider text-white shadow-[0_4px_12px_rgba(37,99,235,.3)] hover:text-white"
              style={{ background: 'linear-gradient(135deg,#2563EB,#1E40AF)' }}
              onClick={() => window.print()}
            >
              ↓ Exportar plano
            </Button>

            <div className="rounded-lg border p-4">
              <h3 className="mb-2 text-sm font-semibold">Escala de saúde</h3>
              <ul className="space-y-1.5 text-xs">
                {[...HEALTH_LEVELS].reverse().map((l) => (
                  <li key={l.name} className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <span className="size-2.5 rounded-full" style={{ background: l.color }} />
                      {l.name}{l.name === currentLevel.name ? ' (Atual)' : l.name === levelForRating(target).name ? ' (Meta)' : ''}
                    </span>
                    <span className="text-muted-foreground">{fmt1(l.min)}–{fmt1(l.max)}</span>
                  </li>
                ))}
              </ul>
            </div>

            {above.length > 0 && (
              <div className="rounded-lg border p-4">
                <h3 className="mb-2 text-sm font-semibold">Próximos níveis</h3>
                <ul className="space-y-1.5 text-xs">
                  {above.map((lvl) => {
                    const r = fiveStarsNeeded(total, sum, lvl.min)
                    const n = r.n === 'impossible' ? null : r.n
                    return (
                      <li key={lvl.name} className="flex items-center justify-between">
                        <span><StarMark /> {lvl.name} ({fmt1(lvl.min)})</span>
                        <span className="font-semibold">{n != null ? `+${fmtInt(n)}` : '—'}</span>
                      </li>
                    )
                  })}
                </ul>
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
