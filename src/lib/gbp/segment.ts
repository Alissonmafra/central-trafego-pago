export function average(values: number[]): number | null {
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : null
}

// Cidade a partir do endereço do Google ("Rua X, 100 - Centro, Cidade Exemplo - MG, 37200-000, Brasil").
export function cityFromAddress(address: string | null): string | null {
  if (!address) return null
  const m = address.match(/,\s*([^,]+?)\s*-\s*[A-Z]{2}\b/)
  return m ? m[1].trim() : null
}

export function segmentLabel(category: string | null): string {
  return (category ?? '').replace(/_/g, ' ').trim()
}
