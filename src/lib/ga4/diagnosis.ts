// Saúde de UTM (seção 19 do briefing) — nunca altera dado histórico, só sinaliza.

export interface UtmHealthIssue {
  type: 'not_set_excessivo' | 'fragmentacao_fonte' | 'fragmentacao_medium' | 'fragmentacao_campanha'
  severity: 'atencao' | 'alta'
  description: string
  evidence: string
}

// amostra mínima pra não sinalizar ruído — mesma disciplina de confiança usada no resto do sistema
const MIN_SESSIONS_FOR_DIAGNOSIS = 30
const NOT_SET_ALERT_THRESHOLD = 0.4 // 40% das sessões sem nenhum parâmetro de UTM

interface UtmRow {
  utm_campaign: string
  utm_source: string
  utm_medium: string
  sessions: number
}

function normalize(v: string): string {
  return v.trim().toLowerCase()
}

function findFragmentation(rows: UtmRow[], field: 'utm_source' | 'utm_medium' | 'utm_campaign'): Map<string, Set<string>> {
  const groups = new Map<string, Set<string>>()
  for (const r of rows) {
    const raw = r[field]
    if (!raw || raw === '(not set)') continue
    const norm = normalize(raw)
    const set = groups.get(norm) ?? new Set<string>()
    set.add(raw)
    groups.set(norm, set)
  }
  // só interessa quando o MESMO valor normalizado tem mais de uma grafia real diferente
  const fragmented = new Map<string, Set<string>>()
  for (const [norm, variants] of groups) {
    if (variants.size > 1) fragmented.set(norm, variants)
  }
  return fragmented
}

export function diagnoseUtmHealth(rows: UtmRow[]): UtmHealthIssue[] {
  const totalSessions = rows.reduce((s, r) => s + r.sessions, 0)
  if (totalSessions < MIN_SESSIONS_FOR_DIAGNOSIS) return []

  const issues: UtmHealthIssue[] = []

  const notSetSessions = rows
    .filter((r) => r.utm_campaign === '(not set)' && r.utm_source === '(not set)' && r.utm_medium === '(not set)')
    .reduce((s, r) => s + r.sessions, 0)
  const notSetShare = notSetSessions / totalSessions
  if (notSetShare >= NOT_SET_ALERT_THRESHOLD) {
    issues.push({
      type: 'not_set_excessivo',
      severity: notSetShare >= 0.7 ? 'alta' : 'atencao',
      description: `${(notSetShare * 100).toFixed(0)}% das sessões do período não têm nenhum parâmetro de UTM — pode ser tráfego direto/orgânico legítimo, mas vale checar se campanhas pagas estão sem tag.`,
      evidence: `${notSetSessions.toLocaleString('pt-BR')} de ${totalSessions.toLocaleString('pt-BR')} sessões`,
    })
  }

  for (const [field, label] of [
    ['utm_source', 'origem'],
    ['utm_medium', 'mídia'],
    ['utm_campaign', 'campanha'],
  ] as const) {
    const fragmented = findFragmentation(rows, field)
    for (const [, variants] of fragmented) {
      issues.push({
        type: field === 'utm_source' ? 'fragmentacao_fonte' : field === 'utm_medium' ? 'fragmentacao_medium' : 'fragmentacao_campanha',
        severity: 'atencao',
        description: `Mesma ${label} aparece com grafias diferentes, fragmentando os relatórios.`,
        evidence: [...variants].join(', '),
      })
    }
  }

  return issues
}

// ---------- Tracking Health + Alertas (seções 67-68, 86) ----------

export type AlertPriority = 'urgente' | 'alta' | 'media' | 'oportunidade'

export interface Ga4Alert {
  priority: AlertPriority
  category: string
  summary: string
  evidence: string
}

export const PRIORITY_LABEL: Record<AlertPriority, string> = {
  urgente: 'Urgente',
  alta: 'Alta',
  media: 'Média',
  oportunidade: 'Oportunidade',
}

const PRIORITY_ORDER: Record<AlertPriority, number> = { urgente: 0, alta: 1, media: 2, oportunidade: 3 }
export function sortGa4Alerts(alerts: Ga4Alert[]): Ga4Alert[] {
  return [...alerts].sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority])
}

const MIN_SESSIONS_FOR_TRACKING_ALERT = 50

/** Sessões estáveis (ou subindo) mas eventos-chave despencando — indício de tracking quebrado,
 * não de queda real de performance (seção 68). Nunca afirma causa, só levanta a suspeita. */
export function detectKeyEventDrop(curSessions: number, prevSessions: number, curKeyEvents: number, prevKeyEvents: number): Ga4Alert | null {
  if (prevSessions < MIN_SESSIONS_FOR_TRACKING_ALERT || prevKeyEvents < 5) return null
  const sessionChange = (curSessions - prevSessions) / prevSessions
  const keyEventChange = (curKeyEvents - prevKeyEvents) / prevKeyEvents
  if (sessionChange >= -0.1 && keyEventChange <= -0.5) {
    return {
      priority: 'urgente',
      category: 'RASTREAMENTO',
      summary: 'Sessões estáveis, mas eventos principais caíram de forma abrupta — possível quebra no rastreamento.',
      evidence: `Sessões: ${(sessionChange * 100).toFixed(0)}% · Eventos principais: ${(keyEventChange * 100).toFixed(0)}%`,
    }
  }
  return null
}

/** Compra registrada sem receita — evento de purchase disparando sem o parâmetro de valor (seção 67). */
export function detectPurchaseWithoutRevenue(purchases: number, revenue: number): Ga4Alert | null {
  if (purchases > 0 && revenue === 0) {
    return {
      priority: 'urgente',
      category: 'RASTREAMENTO',
      summary: 'Existem compras registradas sem nenhum valor de receita associado.',
      evidence: `${purchases} compra(s), R$0,00 de receita`,
    }
  }
  return null
}

/** Checkout sem carrinho, ou carrinho sem visualização de produto — funil com forma estranha,
 * sinal de implementação incompleta do ecommerce, não necessariamente de mau desempenho. */
export function detectFunnelShapeIssues(itemViews: number, addToCarts: number, checkouts: number): Ga4Alert[] {
  const issues: Ga4Alert[] = []
  if (checkouts > 0 && addToCarts === 0) {
    issues.push({
      priority: 'alta',
      category: 'RASTREAMENTO',
      summary: 'Existem checkouts sem nenhum add_to_cart registrado no mesmo período.',
      evidence: `${checkouts} checkout(s), 0 add_to_cart`,
    })
  }
  if (addToCarts > 0 && itemViews === 0) {
    issues.push({
      priority: 'alta',
      category: 'RASTREAMENTO',
      summary: 'Existem adições ao carrinho sem nenhuma visualização de produto (view_item) registrada.',
      evidence: `${addToCarts} add_to_cart, 0 view_item`,
    })
  }
  return issues
}

const MIN_SESSIONS_FOR_LOW_CONVERSION_ALERT = 100
const LOW_CONVERSION_VS_AVG_RATIO = 0.5

/** Página com tráfego relevante convertendo bem abaixo da média das outras páginas (seção 39, 86-alta). */
export function detectLowConvertingHighTrafficPage(
  pages: { name: string; sessions: number; keyEvents: number }[],
): Ga4Alert | null {
  const eligible = pages.filter((p) => p.sessions >= MIN_SESSIONS_FOR_LOW_CONVERSION_ALERT)
  if (eligible.length < 3) return null
  const totalSessions = pages.reduce((s, p) => s + p.sessions, 0)
  const totalKeyEvents = pages.reduce((s, p) => s + p.keyEvents, 0)
  const avgRate = totalSessions > 0 ? totalKeyEvents / totalSessions : 0
  if (avgRate <= 0) return null
  const worst = eligible
    .map((p) => ({ ...p, rate: p.sessions > 0 ? p.keyEvents / p.sessions : 0 }))
    .filter((p) => p.rate <= avgRate * LOW_CONVERSION_VS_AVG_RATIO)
    .sort((a, b) => b.sessions - a.sessions)[0]
  if (!worst) return null
  return {
    priority: 'alta',
    category: 'LANDING_PAGE',
    summary: `A página "${worst.name}" recebe tráfego relevante mas converte bem abaixo da média das demais páginas.`,
    evidence: `${worst.sessions} sessões, taxa de ${(worst.rate * 100).toFixed(1)}% vs. média de ${(avgRate * 100).toFixed(1)}%`,
  }
}
