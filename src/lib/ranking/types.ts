// Ranking em grade: para cada ponto ao redor do negócio, qual posição ele aparece numa busca.
// O provedor real (DataForSEO) fica atrás desta interface, para trocar sem mexer na tela.
export interface GridPoint {
  row: number
  col: number
  lat: number
  lng: number
}

export interface RankCheckInput {
  keyword: string
  point: GridPoint
  targetPlaceId: string
}

export interface RankCheckResult {
  point: GridPoint
  // Posição do negócio nos resultados locais; null quando não aparece no limite consultado.
  rank: number | null
}

export interface RankingProvider {
  readonly name: 'mock' | 'dataforseo'
  checkPoint(input: RankCheckInput): Promise<RankCheckResult>
}

export interface GridSummary {
  points: number
  averageRank: number | null
  top3Pct: number
  top10Pct: number
  notFoundPct: number
}
