// Termômetro dos critérios da análise do GMN: onde fica o ponteiro e qual valor mostrar em cima.
// Antes o número grande era fixo por faixa (16/57/90%) e parecia ser o resultado do cliente.
// Agora o ponteiro anda dentro da faixa conforme o valor real e o número grande é o valor medido.
import config from '@/lib/gbp/criteria.config.json'

type Status = 0 | 50 | 100

// Faixas da barra (em % da largura): fraco 0–33,4 · razoável 33,4–80,1 · bom 80,1–100.
export const SEGMENT_BOUNDS: Record<Status, [number, number]> = { 0: [0, 33.4], 50: [33.4, 80.1], 100: [80.1, 100] }
const MID: Record<Status, number> = { 0: 16, 50: 57, 100: 90 }

type Rule = { type: string; full?: number; partial?: number }
const RULES = new Map<string, Rule>((config as { criteria: { key: string; rule: Rule }[] }).criteria.map((c) => [c.key, c.rule]))

/** Primeiro número do texto salvo ("47%", "138 dias atrás", "4,84", "663 caracteres"). */
export function parseValue(text: string | null): number | null {
  const m = /-?\d+(?:[.,]\d+)?/.exec(text ?? '')
  return m ? Number(m[0].replace(',', '.')) : null
}

const lerp = (from: number, to: number, t: number) => from + (to - from) * Math.min(1, Math.max(0, t))

/** Posição contínua (0–100) para regras "quanto mais, melhor". */
function higherIsBetter(v: number, partial: number, full: number, top: number) {
  if (v < partial) return lerp(0, 33.4, partial > 0 ? v / partial : 1)
  if (v < full) return lerp(33.4, 80.1, (v - partial) / (full - partial))
  return lerp(80.1, 100, top > full ? (v - full) / (top - full) : 1)
}

/** Posição contínua (0–100) para "dias desde": quanto menos, melhor. */
function fewerDaysIsBetter(days: number, full: number, partial: number) {
  if (days <= full) return lerp(100, 80.1, days / full)
  if (days <= partial) return lerp(80.1, 33.4, (days - full) / (partial - full))
  return lerp(33.4, 0, (days - partial) / (partial * 3))
}

export function thermometerPosition(key: string, status: Status, currentValue: string | null): number {
  const rule = RULES.get(key)
  const v = parseValue(currentValue)
  let pos: number | null = null
  if (rule && v !== null && rule.full !== undefined && rule.partial !== undefined) {
    if (rule.type === 'ratio') pos = higherIsBetter(v, rule.partial, rule.full, 100)
    else if (rule.type === 'average') pos = higherIsBetter(v, rule.partial, rule.full, 5)
    else if (rule.type === 'min_count' || rule.type === 'min_length') pos = higherIsBetter(v, rule.partial, rule.full, rule.full * 2)
    else if (rule.type === 'days_since') pos = fewerDaysIsBetter(v, rule.full, rule.partial)
  }
  if (pos === null) return MID[status]
  // a faixa (status) é a verdade: limites por nicho podem mudar o corte, então o ponteiro nunca sai dela
  const [lo, hi] = SEGMENT_BOUNDS[status]
  return Math.round(Math.min(hi - 1, Math.max(lo + 1, pos)) * 10) / 10
}

/** Texto do valor medido para mostrar em destaque ("47%", "138 dias", "Preenchido"); null quando não há. */
export function displayValue(currentValue: string | null): string | null {
  const t = (currentValue ?? '').trim()
  if (!t || t === '—') return null
  const s = t.replace(/\s+atrás$/, '')
  return s.charAt(0).toUpperCase() + s.slice(1)
}

/** "70%+ (50% a partir de 40%)" → "70%+". */
export function idealText(recommended: string | null): string | null {
  const t = (recommended ?? '').replace(/\s*\(.*\)\s*$/, '').trim()
  return t || null
}
