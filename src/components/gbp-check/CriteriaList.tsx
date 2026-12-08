import { forwardRef, useImperativeHandle, useMemo, useState } from 'react'
import { Check, ChevronDown, MinusCircle, X } from 'lucide-react'
import type { GbpCriterionMeta, GbpHealthCheckItem } from '@/types'
import { displayValue, idealText, thermometerPosition } from './thermometer'

export interface CriteriaListHandle {
  expandAll: () => void
  collapseAll: () => void
}

type Row = GbpHealthCheckItem & { meta?: GbpCriterionMeta }

const STATUS_GRADIENT: Record<0 | 50 | 100, string> = {
  0: 'linear-gradient(135deg,#FF6B6B,#EE5A24)',
  50: 'linear-gradient(135deg,#FFD93D,#FFB800)',
  100: 'linear-gradient(135deg,#51CF66,#40C057)',
}
const STATUS_LABEL: Record<0 | 50 | 100, string> = { 0: 'Fraco', 50: 'Razoável', 100: 'Bom' }

// Divide o texto em "**negrito**" sem interpretar HTML (evita dangerouslySetInnerHTML numa mensagem vinda do servidor).
function BoldText({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g)
  return (
    <>
      {parts.map((part, i) =>
        part.startsWith('**') && part.endsWith('**') ? <strong key={i}>{part.slice(2, -2)}</strong> : <span key={i}>{part}</span>,
      )}
    </>
  )
}

function StatusIcon({ status }: { status: 0 | 50 | 100 }) {
  return (
    <span className="flex size-11 shrink-0 items-center justify-center rounded-full text-white shadow" style={{ background: STATUS_GRADIENT[status] }}>
      {status === 100 ? <Check className="size-5" strokeWidth={3} aria-hidden /> : <X className="size-5" strokeWidth={3} aria-hidden />}
    </span>
  )
}

const SEGMENTS: { band: 0 | 50 | 100; width: number; gradient: string; chip: string; chipBg: string }[] = [
  { band: 0, width: 33.4, gradient: 'linear-gradient(90deg,#FF6B6B,#FF8E8E)', chip: '#E53E3E', chipBg: 'rgba(229,62,62,.1)' },
  { band: 50, width: 46.7, gradient: 'linear-gradient(90deg,#FFD93D,#FFE66D)', chip: '#D69E2E', chipBg: 'rgba(214,158,46,.1)' },
  { band: 100, width: 19.9, gradient: 'linear-gradient(90deg,#51CF66,#69DB7C)', chip: '#38A169', chipBg: 'rgba(56,161,105,.1)' },
]

// Termômetro: valor medido em destaque + marcador na posição real dentro da faixa, barra de 3 segmentos
// (33,4/46,7/19,9%) com o segmento e o chip da faixa atual em destaque.
function Thermometer({ row }: { row: Row & { status: 0 | 50 | 100 } }) {
  const status = row.status
  const pct = thermometerPosition(row.criterion_key, status, row.current_value)
  const value = displayValue(row.current_value)
  const ideal = idealText(row.recommended_value)
  // o texto fica centrado no ponteiro, mas sem passar da borda
  const labelLeft = Math.min(88, Math.max(12, pct))
  return (
    <div className="pt-2">
      <div className="relative h-9">
        {value && (
          <div className="absolute -translate-x-1/2 whitespace-nowrap text-[28px] font-extrabold leading-9 text-foreground" style={{ left: `${labelLeft}%` }}>
            {value}
          </div>
        )}
      </div>
      <div className="relative mt-1">
        <div className="flex h-2 overflow-hidden rounded-full">
          {SEGMENTS.map((s) => (
            <div key={s.band} style={{ width: `${s.width}%`, background: s.gradient, opacity: s.band === status ? 1 : 0.5 }} />
          ))}
        </div>
        <div className="absolute -top-1.5 text-foreground" style={{ left: `calc(${pct}% - 6px)` }}>▼</div>
      </div>
      <div className="mt-1.5 flex justify-between text-[12px] font-semibold uppercase tracking-wide">
        {SEGMENTS.map((s) => (
          <span key={s.band} className="rounded-[6px] px-2 py-0.5" style={{ color: s.chip, background: s.chipBg, opacity: s.band === status ? 1 : 0.5 }}>
            {STATUS_LABEL[s.band]}
          </span>
        ))}
      </div>
      {ideal && <p className="mt-2 text-xs text-muted-foreground">Ideal: {ideal}</p>}
    </div>
  )
}

export const CriteriaList = forwardRef<CriteriaListHandle, { items: GbpHealthCheckItem[]; meta: GbpCriterionMeta[]; unavailable?: GbpCriterionMeta[]; blur?: boolean; requestAccessHint?: boolean }>(function CriteriaList({ items, meta, unavailable = [], blur = false, requestAccessHint = false }, ref) {
  const metaByKey = useMemo(() => new Map(meta.map((m) => [m.key, m])), [meta])
  const rows: Row[] = useMemo(
    () =>
      items
        // critério desativado depois da análise (sem meta) não aparece
        .filter((i) => metaByKey.size === 0 || metaByKey.has(i.criterion_key))
        .map((i) => ({ ...i, status: (i.status >= 80 ? 100 : i.status >= 50 ? 50 : 0) as 0 | 50 | 100, meta: metaByKey.get(i.criterion_key) }))
        .sort((a, b) => a.status - b.status || (a.meta?.sort_order ?? 0) - (b.meta?.sort_order ?? 0)),
    [items, metaByKey],
  )
  const [open, setOpen] = useState<Set<number>>(new Set())

  useImperativeHandle(ref, () => ({
    expandAll: () => setOpen(new Set(rows.map((r) => r.id))),
    collapseAll: () => setOpen(new Set()),
  }), [rows])

  const toggle = (id: number) =>
    setOpen((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  return (
    <section aria-labelledby="criteria-title">
      <div className="mb-3">
        <h2 id="criteria-title" className="text-base font-semibold">
          Critérios ({rows.length})
        </h2>
      </div>
      <ul className="space-y-4">
        {rows.map((row) => {
          const isOpen = open.has(row.id)
          const panelId = `criterion-${row.id}`
          return (
            <li key={row.id} className={`rounded-[64px] border-2 bg-card transition-colors ${isOpen ? 'border-[#0099EE]' : 'border-[#CCC] hover:border-[#0099EE]'}`}>
              <button
                type="button"
                className="flex w-full items-center gap-3 p-6 text-left sm:p-10"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => toggle(row.id)}
              >
                <span className={`flex min-w-0 flex-1 items-center gap-3 ${blur && row.status !== 100 ? 'blur-[5px]' : ''}`}>
                  <StatusIcon status={row.status} />
                  <span className="min-w-0 flex-1 text-lg font-normal text-foreground">{row.meta?.name ?? row.criterion_key}</span>
                </span>
                <ChevronDown className={`size-3.5 shrink-0 text-muted-foreground transition-transform ${isOpen ? 'rotate-180' : ''}`} aria-hidden />
              </button>
              {isOpen && (
                <div id={panelId} className="space-y-4 px-6 pb-10 sm:px-10 print:block">
                  {row.meta?.why && <p className="text-[13px] leading-5 text-[#333]">{row.meta.why}</p>}
                  {row.message && <p className="text-[13px] leading-5 text-[#333]"><BoldText text={row.message} /></p>}
                  <Thermometer row={row} />
                  {row.status !== 100 && row.action && (
                    <div className="rounded-md bg-muted/60 p-3 text-sm">
                      <span className="font-medium">Ação sugerida: </span>
                      {row.action}
                    </div>
                  )}
                </div>
              )}
            </li>
          )
        })}
      </ul>
      {unavailable.length > 0 && (
        <ul className="mt-4 space-y-2" aria-label="Critérios sem dado público">
          {unavailable.map((m) => (
            <li
              key={m.key}
              className="flex items-center gap-3 rounded-[64px] border-2 border-dashed border-[#CCC] bg-card p-6 sm:p-10"
              title={requestAccessHint ? 'Solicite acesso ao perfil para ver este item' : undefined}
            >
              <span className="flex size-11 shrink-0 items-center justify-center rounded-full border-2 border-dashed border-muted-foreground text-muted-foreground">
                <MinusCircle className="size-5" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="text-lg text-muted-foreground">{m.name}</span>
                  <span className="text-xs font-medium text-muted-foreground">Sem dado público (fora da nota)</span>
                </div>
                {m.why && <p className="mt-1 text-xs text-muted-foreground">{m.why}</p>}
                {requestAccessHint && !m.why && (
                  <p className="mt-1 text-xs text-muted-foreground">Solicite acesso ao perfil para ver este item — botão "Solicitar acesso" no painel ao lado.</p>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
})
