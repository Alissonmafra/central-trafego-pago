// Totais de métricas do perfil. Funções puras.
export interface MetricDay {
  date: string
  impressions_desktop_maps: number
  impressions_desktop_search: number
  impressions_mobile_maps: number
  impressions_mobile_search: number
  call_clicks: number
  direction_requests: number
  website_clicks: number
  conversations: number
  bookings?: number
  food_orders?: number
}

export function impressionTotals(rows: MetricDay[]) {
  const sum = (f: (r: MetricDay) => number) => rows.reduce((a, r) => a + (f(r) || 0), 0)
  const search = sum((r) => r.impressions_desktop_search + r.impressions_mobile_search)
  const maps = sum((r) => r.impressions_desktop_maps + r.impressions_mobile_maps)
  return {
    total: search + maps,
    search,
    maps,
    mobileSearch: sum((r) => r.impressions_mobile_search),
    desktopSearch: sum((r) => r.impressions_desktop_search),
    mobileMaps: sum((r) => r.impressions_mobile_maps),
    desktopMaps: sum((r) => r.impressions_desktop_maps),
  }
}

export function interactionTotals(rows: MetricDay[]) {
  const sum = (f: (r: MetricDay) => number) => rows.reduce((a, r) => a + (f(r) || 0), 0)
  return {
    calls: sum((r) => r.call_clicks),
    directions: sum((r) => r.direction_requests),
    website: sum((r) => r.website_clicks),
    conversations: sum((r) => r.conversations),
  }
}

// Interações somadas por dia da semana (0 = domingo).
export function interactionsByWeekday(rows: MetricDay[]): number[] {
  const out = [0, 0, 0, 0, 0, 0, 0]
  for (const r of rows) {
    const d = new Date(r.date + 'T00:00:00').getDay()
    out[d] += (r.call_clicks || 0) + (r.direction_requests || 0) + (r.website_clicks || 0) + (r.conversations || 0)
  }
  return out
}

export const WEEKDAY_LABELS_MON_SUN = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo']
const WEEKDAY_ORDER_MON_SUN = [1, 2, 3, 4, 5, 6, 0]

export interface WeekdayTypeRow {
  day: string
  calls: number
  directions: number
  website: number
}

// Interações por dia da semana, de segunda a domingo, abertas por tipo (para a barra horizontal empilhada).
export function interactionsByWeekdayByType(rows: MetricDay[]): WeekdayTypeRow[] {
  const buckets = WEEKDAY_ORDER_MON_SUN.map((dow, i) => ({ dow, day: WEEKDAY_LABELS_MON_SUN[i], calls: 0, directions: 0, website: 0 }))
  for (const r of rows) {
    const dow = new Date(r.date + 'T00:00:00').getDay()
    const bucket = buckets.find((b) => b.dow === dow)
    if (!bucket) continue
    bucket.calls += r.call_clicks || 0
    bucket.directions += r.direction_requests || 0
    bucket.website += r.website_clicks || 0
  }
  return buckets.map(({ day, calls, directions, website }) => ({ day, calls, directions, website }))
}

export interface MetricComparison {
  label: string
  current: number
  previous: number
  diff: number
  percent: number | null
}

// Compara duas somas de métricas. A porcentagem fica nula quando o período anterior é zero.
export function compareMetrics(current: Record<string, number>, previous: Record<string, number>, labels: Record<string, string>): MetricComparison[] {
  return Object.keys(labels).map((key) => {
    const c = current[key] ?? 0
    const p = previous[key] ?? 0
    return {
      label: labels[key],
      current: c,
      previous: p,
      diff: c - p,
      percent: p === 0 ? null : Math.round(((c - p) / p) * 1000) / 10,
    }
  })
}

export type MetricAggregation = 'day' | 'week' | 'month'

const NUMERIC_FIELDS = [
  'impressions_desktop_maps', 'impressions_desktop_search', 'impressions_mobile_maps', 'impressions_mobile_search',
  'call_clicks', 'direction_requests', 'website_clicks', 'conversations', 'bookings', 'food_orders',
] as const

// Segunda-feira (ISO) da semana da data informada.
export function weekStartIso(dateIso: string): string {
  const d = new Date(dateIso + 'T00:00:00')
  const day = d.getDay()
  const diff = day === 0 ? -6 : 1 - day
  d.setDate(d.getDate() + diff)
  return d.toISOString().slice(0, 10)
}

export function monthStartIso(dateIso: string): string {
  return `${dateIso.slice(0, 7)}-01`
}

// Agrega a série diária por semana (começando na segunda) ou mês, somando as métricas. 'day' devolve a série ordenada sem alterações.
export function aggregateMetrics(rows: MetricDay[], agg: MetricAggregation): MetricDay[] {
  const sorted = [...rows].sort((a, b) => a.date.localeCompare(b.date))
  if (agg === 'day') return sorted
  const keyFor = agg === 'week' ? weekStartIso : monthStartIso
  const buckets = new Map<string, MetricDay>()
  for (const r of sorted) {
    const key = keyFor(r.date)
    const bucket = buckets.get(key) ?? { date: key, impressions_desktop_maps: 0, impressions_desktop_search: 0, impressions_mobile_maps: 0, impressions_mobile_search: 0, call_clicks: 0, direction_requests: 0, website_clicks: 0, conversations: 0, bookings: 0, food_orders: 0 }
    for (const f of NUMERIC_FIELDS) bucket[f] = (bucket[f] ?? 0) + (r[f] ?? 0)
    buckets.set(key, bucket)
  }
  return [...buckets.values()].sort((a, b) => a.date.localeCompare(b.date))
}

export function average(values: number[]): number {
  if (values.length === 0) return 0
  return values.reduce((a, v) => a + v, 0) / values.length
}

export const METRIC_COLORS = {
  verde: '#10b981',
  azul: '#0ea5e9',
  amarelo: '#f59e0b',
  vermelho: '#ef4444',
  roxo: '#8b5cf6',
  rosa: '#ec4899',
  laranja: '#f97316',
  total: '#1e293b',
}

export interface DonutSlice {
  key: string
  label: string
  value: number
  color: string
}

// Fatias da rosca "Impressões do negócio" — as 4 sempre aparecem, mesmo zeradas.
export function impressionDonutSlices(rows: MetricDay[]): DonutSlice[] {
  const sum = (f: (r: MetricDay) => number) => rows.reduce((a, r) => a + (f(r) || 0), 0)
  return [
    { key: 'mobile_search', label: 'Mobile – Busca', value: sum((r) => r.impressions_mobile_search), color: METRIC_COLORS.verde },
    { key: 'desktop_search', label: 'Desktop – Busca', value: sum((r) => r.impressions_desktop_search), color: METRIC_COLORS.azul },
    { key: 'mobile_maps', label: 'Mobile – Mapa', value: sum((r) => r.impressions_mobile_maps), color: METRIC_COLORS.amarelo },
    { key: 'desktop_maps', label: 'Desktop – Mapa', value: sum((r) => r.impressions_desktop_maps), color: METRIC_COLORS.vermelho },
  ]
}

// Fatias da rosca "Interações com o perfil" — mensagens/reservas/pedidos só entram quando > 0.
export function interactionDonutSlices(rows: MetricDay[]): DonutSlice[] {
  const sum = (f: (r: MetricDay) => number) => rows.reduce((a, r) => a + (f(r) || 0), 0)
  const slices: DonutSlice[] = [
    { key: 'calls', label: 'Chamadas', value: sum((r) => r.call_clicks), color: METRIC_COLORS.verde },
    { key: 'directions', label: 'Solicitações de rota', value: sum((r) => r.direction_requests), color: METRIC_COLORS.vermelho },
    { key: 'website', label: 'Visitas ao website', value: sum((r) => r.website_clicks), color: METRIC_COLORS.amarelo },
  ]
  const conversations = sum((r) => r.conversations)
  const bookings = sum((r) => r.bookings ?? 0)
  const foodOrders = sum((r) => r.food_orders ?? 0)
  if (conversations > 0) slices.push({ key: 'conversations', label: 'Mensagens', value: conversations, color: METRIC_COLORS.roxo })
  if (bookings > 0) slices.push({ key: 'bookings', label: 'Reservas', value: bookings, color: METRIC_COLORS.rosa })
  if (foodOrders > 0) slices.push({ key: 'food_orders', label: 'Pedidos de comida', value: foodOrders, color: METRIC_COLORS.laranja })
  return slices
}

export interface PeriodRange {
  start: string
  end: string
}

export function addDaysIso(dateIso: string, n: number): string {
  const d = new Date(dateIso + 'T00:00:00')
  d.setDate(d.getDate() + n)
  return d.toISOString().slice(0, 10)
}

function daysBetweenIso(startIso: string, endIso: string): number {
  return Math.round((new Date(endIso + 'T00:00:00').getTime() - new Date(startIso + 'T00:00:00').getTime()) / 86_400_000) + 1
}

export function lastNDaysRange(endIso: string, n: number): PeriodRange {
  return { start: addDaysIso(endIso, -(n - 1)), end: endIso }
}

// Período de mesma duração imediatamente anterior ao informado.
export function previousRange(range: PeriodRange): PeriodRange {
  const days = daysBetweenIso(range.start, range.end)
  return { start: addDaysIso(range.start, -days), end: addDaysIso(range.start, -1) }
}

// Mesmo intervalo de dias, um ano antes.
export function sameRangeLastYear(range: PeriodRange): PeriodRange {
  const shift = (d: string) => {
    const date = new Date(d + 'T00:00:00')
    date.setFullYear(date.getFullYear() - 1)
    return date.toISOString().slice(0, 10)
  }
  return { start: shift(range.start), end: shift(range.end) }
}

export function monthToDateRange(endIso: string): PeriodRange {
  return { start: monthStartIso(endIso), end: endIso }
}

export interface PeriodComparisonCard {
  key: string
  label: string
  current: number
  previous: number
  diff: number
  percent: number | null
}

// Cards do "Comparativo de períodos": valor do período B (current) contra A (previous), com variação % em 2 casas.
export function comparePeriodTotals(curRows: MetricDay[], prevRows: MetricDay[]): PeriodComparisonCard[] {
  const sum = (rows: MetricDay[], f: (r: MetricDay) => number) => rows.reduce((a, r) => a + (f(r) || 0), 0)
  const totals = (rows: MetricDay[]) => ({
    mobile_search: sum(rows, (r) => r.impressions_mobile_search),
    desktop_search: sum(rows, (r) => r.impressions_desktop_search),
    mobile_maps: sum(rows, (r) => r.impressions_mobile_maps),
    desktop_maps: sum(rows, (r) => r.impressions_desktop_maps),
    search_total: sum(rows, (r) => r.impressions_desktop_search + r.impressions_mobile_search),
    maps_total: sum(rows, (r) => r.impressions_desktop_maps + r.impressions_mobile_maps),
    mobile_total: sum(rows, (r) => r.impressions_mobile_search + r.impressions_mobile_maps),
    desktop_total: sum(rows, (r) => r.impressions_desktop_search + r.impressions_desktop_maps),
    impressions_total: sum(rows, (r) => r.impressions_desktop_maps + r.impressions_desktop_search + r.impressions_mobile_maps + r.impressions_mobile_search),
    client_actions: sum(rows, (r) => r.call_clicks + r.direction_requests + r.website_clicks + r.conversations + (r.bookings ?? 0) + (r.food_orders ?? 0)),
    calls: sum(rows, (r) => r.call_clicks),
    directions: sum(rows, (r) => r.direction_requests),
    website: sum(rows, (r) => r.website_clicks),
    conversations: sum(rows, (r) => r.conversations),
    bookings: sum(rows, (r) => r.bookings ?? 0),
    food_orders: sum(rows, (r) => r.food_orders ?? 0),
  })
  const c = totals(curRows)
  const p = totals(prevRows)
  const labels: Record<keyof typeof c, string> = {
    mobile_search: 'Visualizações – busca mobile',
    desktop_search: 'Visualizações – busca desktop',
    mobile_maps: 'Visualizações – mapas mobile',
    desktop_maps: 'Visualizações – mapas desktop',
    search_total: 'Visualizações totais – busca',
    maps_total: 'Visualizações totais – mapas',
    mobile_total: 'Visualizações totais – mobile',
    desktop_total: 'Visualizações totais – desktop',
    impressions_total: 'Visualizações totais',
    client_actions: 'Ações de clientes',
    calls: 'Chamadas',
    directions: 'Direções',
    website: 'Website',
    conversations: 'Mensagens',
    bookings: 'Reservas',
    food_orders: 'Pedidos de comida',
  }
  const optional = new Set(['conversations', 'bookings', 'food_orders'])
  return (Object.keys(labels) as (keyof typeof c)[])
    .filter((key) => !optional.has(key) || c[key] > 0 || p[key] > 0)
    .map((key) => ({
      key,
      label: labels[key],
      current: c[key],
      previous: p[key],
      diff: c[key] - p[key],
      percent: p[key] === 0 ? null : Math.round(((c[key] - p[key]) / p[key]) * 10000) / 100,
    }))
}

// Uma linha por dia/semana/mês (conforme a agregação), uma coluna por métrica e as colunas de totais.
export function buildInsightsCsv(rows: MetricDay[], agg: MetricAggregation): string {
  const aggregated = aggregateMetrics(rows, agg)
  const headers = [
    'data', 'mobile_busca', 'desktop_busca', 'mobile_mapa', 'desktop_mapa', 'busca_total', 'mapas_total', 'impressoes_totais',
    'chamadas', 'solicitacoes_de_rota', 'visitas_ao_website', 'mensagens', 'reservas', 'pedidos_de_comida', 'interacoes_totais',
  ]
  const esc = (v: string | number) => String(v)
  const lines = aggregated.map((r) => {
    const search = r.impressions_mobile_search + r.impressions_desktop_search
    const maps = r.impressions_mobile_maps + r.impressions_desktop_maps
    const interactions = r.call_clicks + r.direction_requests + r.website_clicks + r.conversations + (r.bookings ?? 0) + (r.food_orders ?? 0)
    return [
      r.date, r.impressions_mobile_search, r.impressions_desktop_search, r.impressions_mobile_maps, r.impressions_desktop_maps,
      search, maps, search + maps, r.call_clicks, r.direction_requests, r.website_clicks, r.conversations, r.bookings ?? 0,
      r.food_orders ?? 0, interactions,
    ].map(esc).join(';')
  })
  return [headers.join(';'), ...lines].join('\n')
}
