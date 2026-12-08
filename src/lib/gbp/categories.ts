// Comparação de categorias entre clientes e concorrentes. Funções puras, sem rede.
export interface ClientCategoryRow {
  id: number
  title: string
  primary_category: string | null
  additional_categories: unknown
}

export function clientCategories(row: ClientCategoryRow): string[] {
  const extra = Array.isArray(row.additional_categories)
    ? row.additional_categories.filter((c): c is string => typeof c === 'string' && c.trim() !== '')
    : []
  return [row.primary_category, ...extra].filter((c): c is string => !!c && c.trim() !== '')
}

// Em quais clientes cada categoria aparece (como principal ou adicional).
export function clientsByCategory(rows: ClientCategoryRow[]): Map<string, { primary: string[]; additional: string[] }> {
  const map = new Map<string, { primary: string[]; additional: string[] }>()
  const entry = (name: string) => {
    const e = map.get(name) ?? { primary: [], additional: [] }
    map.set(name, e)
    return e
  }
  for (const r of rows) {
    if (r.primary_category) entry(r.primary_category).primary.push(r.title)
    const extra = Array.isArray(r.additional_categories) ? r.additional_categories : []
    for (const c of extra) if (typeof c === 'string' && c.trim()) entry(c).additional.push(r.title)
  }
  return map
}

// Quantos concorrentes usam cada categoria principal.
export function competitorCategoryCounts(categories: (string | null | undefined)[]): { category: string; count: number }[] {
  const counts = new Map<string, number>()
  for (const c of categories) if (c && c.trim()) counts.set(c, (counts.get(c) ?? 0) + 1)
  return [...counts.entries()].map(([category, count]) => ({ category, count })).sort((a, b) => b.count - a.count || a.category.localeCompare(b.category))
}

// Categorias que os concorrentes usam e o cliente não usa, da mais comum para a menos.
export function missingCategories(clientCats: string[], competitorCounts: { category: string; count: number }[]) {
  const mine = new Set(clientCats.map((c) => c.toLowerCase()))
  return competitorCounts.filter((c) => !mine.has(c.category.toLowerCase()))
}
