import type { GridPoint, GridSummary, RankCheckResult } from './types'

const KM_PER_DEG_LAT = 110.574

// Gera uma grade quadrada de size x size pontos centrada em (lat, lng).
// radiusKm é a distância do centro até a borda externa da grade.
export function generateGrid(center: { lat: number; lng: number }, radiusKm: number, size: number): GridPoint[] {
  if (size < 1 || size % 2 === 0) throw new Error('size deve ser ímpar, para o centro cair num ponto')
  if (radiusKm <= 0) throw new Error('radiusKm deve ser positivo')
  const half = Math.floor(size / 2)
  const stepKm = radiusKm / half
  const kmPerDegLng = KM_PER_DEG_LAT * Math.cos((center.lat * Math.PI) / 180)
  const points: GridPoint[] = []
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      const northKm = (half - row) * stepKm
      const eastKm = (col - half) * stepKm
      points.push({
        row,
        col,
        lat: center.lat + northKm / KM_PER_DEG_LAT,
        lng: center.lng + eastKm / kmPerDegLng,
      })
    }
  }
  return points
}

// Resume os resultados da grade em percentuais e posição média.
export function summarizeGrid(results: RankCheckResult[]): GridSummary {
  const n = results.length
  if (n === 0) return { points: 0, averageRank: null, top3Pct: 0, top10Pct: 0, notFoundPct: 0 }
  const found = results.map((r) => r.rank).filter((r): r is number => r != null)
  const pct = (count: number) => Math.round((count / n) * 1000) / 10
  return {
    points: n,
    averageRank: found.length ? Math.round((found.reduce((a, b) => a + b, 0) / found.length) * 10) / 10 : null,
    top3Pct: pct(found.filter((r) => r <= 3).length),
    top10Pct: pct(found.filter((r) => r <= 10).length),
    notFoundPct: pct(n - found.length),
  }
}
