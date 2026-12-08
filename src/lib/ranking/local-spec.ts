// Ranking local (especificação 18). Funções puras: grade, custo, ARP/ATRP/SoLV e cores.

export interface SpecPoint {
  lat: number
  lng: number
  active: boolean
  custom: boolean
}

const METERS_PER_DEGREE = 111_320
export const NOT_FOUND_POSITION = 21

export function gridSpacingKm(radiusKm: number, size: number): number {
  return size <= 1 ? 0 : (2 * radiusKm) / (size - 1)
}

// Grade n×n em torno do centro. Pontos vão de −R a +R nos dois eixos, igualmente espaçados.
export function buildGrid(center: { lat: number; lng: number }, radiusKm: number, size: number): SpecPoint[] {
  const n = Math.max(1, Math.round(size))
  const step = gridSpacingKm(radiusKm, n)
  const points: SpecPoint[] = []
  for (let row = 0; row < n; row++) {
    for (let col = 0; col < n; col++) {
      const northKm = n === 1 ? 0 : radiusKm - row * step
      const eastKm = n === 1 ? 0 : -radiusKm + col * step
      const lat = center.lat + (northKm * 1000) / METERS_PER_DEGREE
      const lng = center.lng + (eastKm * 1000) / (METERS_PER_DEGREE * Math.cos((center.lat * Math.PI) / 180))
      points.push({ lat, lng, active: true, custom: false })
    }
  }
  return points
}

export function activeCount(points: SpecPoint[]): number {
  return points.filter((p) => p.active).length
}

// Créditos = pontos ativos × palavras-chave analisadas.
export function analysisCost(points: SpecPoint[], keywords: number): number {
  return activeCount(points) * keywords
}

// Separa por vírgula ou ponto e vírgula, sem vazios e sem duplicados.
export function splitKeywords(input: string): string[] {
  const parts = input.split(/[,;]/).map((p) => p.trim()).filter(Boolean)
  return [...new Set(parts)]
}

export interface PointRank {
  position: number | null // 1–20, ou null se não apareceu
}

// ARP: posição média apenas nos pontos onde apareceu.
export function arp(ranks: PointRank[]): number | null {
  const found = ranks.filter((r) => r.position != null).map((r) => r.position as number)
  if (found.length === 0) return null
  return Math.round((found.reduce((a, b) => a + b, 0) / found.length) * 100) / 100
}

// ATRP: (soma das posições encontradas + 21 × pontos não encontrados) ÷ N.
export function atrp(ranks: PointRank[]): number | null {
  if (ranks.length === 0) return null
  const found = ranks.filter((r) => r.position != null).map((r) => r.position as number)
  const missing = ranks.length - found.length
  const sum = found.reduce((a, b) => a + b, 0) + NOT_FOUND_POSITION * missing
  return Math.round((sum / ranks.length) * 100) / 100
}

// SoLV: % dos pontos em que aparece no top 3.
export function solv(ranks: PointRank[]): number {
  if (ranks.length === 0) return 0
  const top3 = ranks.filter((r) => r.position != null && r.position <= 3).length
  return Math.round((top3 / ranks.length) * 100)
}

// Escala de cores por posição (1 a 20+), valores exatos extraídos da referência (doc 18, seção 9.6).
export const POSITION_COLOR_SCALE: readonly string[] = [
  '#00995C', '#3FA44F', '#7EB042', '#BDBB35', '#FCC729',
  '#F3B32B', '#E6962F', '#D67034', '#C64A3A', '#C5483A',
  '#C4463A', '#C3443A', '#C3433B', '#C2413B', '#C13F3B',
  '#C03D3B', '#C03C3C', '#BF3A3C', '#BE383C', '#BE373D',
]

export function positionColor(position: number | null): string {
  if (position == null) return POSITION_COLOR_SCALE[POSITION_COLOR_SCALE.length - 1]
  const idx = Math.min(Math.max(Math.floor(position), 1), POSITION_COLOR_SCALE.length) - 1
  return POSITION_COLOR_SCALE[idx]
}
