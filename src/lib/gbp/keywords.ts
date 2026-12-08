// Tabela de palavras-chave: uma coluna por mês e total. Funções puras.
export interface KeywordInput {
  month: string
  keyword: string
  impressions: number | null
  below_threshold: boolean
}

export interface KeywordCell {
  value: number | null
  below: boolean
}

export interface KeywordRow {
  keyword: string
  byMonth: Record<string, KeywordCell>
  total: number
}

export interface KeywordTable {
  months: string[] // do mais recente para o mais antigo
  rows: KeywordRow[]
}

// "<15" (abaixo do limite de privacidade do Google) vale 15 no total e na variação (doc 25, §7),
// porque é o maior valor possível que ainda arredonda para "menos de 15". Mês sem nenhum dado fica null.
export function effectiveValue(cell: KeywordCell | undefined): number | null {
  if (!cell) return null
  if (cell.below) return 15
  return cell.value
}

export function buildKeywordTable(rows: KeywordInput[]): KeywordTable {
  const months = [...new Set(rows.map((r) => r.month))].sort((a, b) => b.localeCompare(a))
  const byKeyword = new Map<string, KeywordRow>()
  for (const r of rows) {
    const row = byKeyword.get(r.keyword) ?? { keyword: r.keyword, byMonth: {}, total: 0 }
    row.byMonth[r.month] = { value: r.impressions, below: r.below_threshold }
    row.total += r.below_threshold ? 15 : (r.impressions ?? 0)
    byKeyword.set(r.keyword, row)
  }
  const list = [...byKeyword.values()].sort((a, b) => b.total - a.total || a.keyword.localeCompare(b.keyword))
  return { months, rows: list }
}

// Variação em % do mês mais recente contra o anterior. Null quando não dá para comparar.
export function changeVsPrevious(row: KeywordRow, months: string[]): number | null {
  if (months.length < 2) return null
  const latest = effectiveValue(row.byMonth[months[0]])
  const previous = effectiveValue(row.byMonth[months[1]])
  if (latest == null || previous == null || previous === 0) return null
  return Math.round(((latest - previous) / previous) * 1000) / 10
}

// Opções do menu (doc 25, §7): cada filtro é independente; `months` já vem do mais recente para o mais antigo.
export interface KeywordFilters {
  ignoreInsufficient?: boolean
  newMonths?: number | null
  lostMonths?: number | null
  growthMonths?: number | null
  declineMonths?: number | null
}

function hasAnyData(row: KeywordRow, months: string[]): boolean {
  return months.some((m) => row.byMonth[m] != null)
}

function hasConcreteData(row: KeywordRow, months: string[]): boolean {
  return months.some((m) => row.byMonth[m] != null && !row.byMonth[m].below)
}

export function isNewKeyword(row: KeywordRow, months: string[], n: number): boolean {
  const recent = months.slice(0, n)
  const before = months.slice(n)
  return hasAnyData(row, recent) && !hasAnyData(row, before)
}

export function isLostKeyword(row: KeywordRow, months: string[], n: number): boolean {
  const recent = months.slice(0, n)
  const before = months.slice(n)
  return !hasAnyData(row, recent) && hasAnyData(row, before)
}

function streak(row: KeywordRow, months: string[], n: number, direction: 'up' | 'down'): boolean {
  const recent = months.slice(0, n)
  if (recent.length < n || n < 2) return false
  const values = recent.map((m) => effectiveValue(row.byMonth[m]))
  if (values.some((v) => v == null)) return false
  // `recent` vem do mais novo para o mais antigo; percorremos do mais antigo ao mais novo.
  for (let i = values.length - 1; i > 0; i--) {
    const older = values[i] as number
    const newer = values[i - 1] as number
    if (direction === 'up' && !(newer > older)) return false
    if (direction === 'down' && !(newer < older)) return false
  }
  return true
}

export function rowTotalForMonths(row: KeywordRow, months: string[]): number {
  return months.reduce((sum, m) => sum + (effectiveValue(row.byMonth[m]) ?? 0), 0)
}

export function applyKeywordFilters(rows: KeywordRow[], months: string[], filters: KeywordFilters): KeywordRow[] {
  return rows.filter((row) => {
    if (filters.ignoreInsufficient && !hasConcreteData(row, months)) return false
    if (filters.newMonths && !isNewKeyword(row, months, filters.newMonths)) return false
    if (filters.lostMonths && !isLostKeyword(row, months, filters.lostMonths)) return false
    if (filters.growthMonths && !streak(row, months, filters.growthMonths, 'up')) return false
    if (filters.declineMonths && !streak(row, months, filters.declineMonths, 'down')) return false
    return true
  })
}

function csvCell(v: string | number) {
  const s = String(v)
  return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function buildKeywordsCsv(rows: KeywordRow[], months: string[], monthLabel: (m: string) => string): string {
  const header = ['Palavra-chave', ...months.map(monthLabel), 'Total'].map(csvCell).join(';')
  const lines = rows.map((r) => {
    const cells = months.map((m) => {
      const v = effectiveValue(r.byMonth[m])
      return v == null ? '' : r.byMonth[m]?.below ? `<15` : String(v)
    })
    return [csvCell(r.keyword), ...cells.map(csvCell), csvCell(rowTotalForMonths(r, months))].join(';')
  })
  return [header, ...lines].join('\n')
}
