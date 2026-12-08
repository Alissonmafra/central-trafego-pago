/**
 * Benchmarks centralizados do Google Ads — seção 66 do briefing.
 * São referências INDICATIVAS, nunca regra absoluta — sempre cruzar com CPA/ROAS/
 * conversões/perda por orçamento/perda por classificação antes de concluir algo (seção 13).
 * Preparado pra evoluir de global → nicho → cliente → campanha no futuro (seção 66),
 * mas hoje só existe o nível "global".
 */

export type BenchmarkLevel = 'saudavel' | 'observar' | 'atencao'

export const googleAdsBenchmarks = {
  search: {
    impressionShare: {
      healthyFrom: 70, // >=70% saudável
      watchFrom: 50, // 50-69,99% observar; <50% oportunidade perdida relevante
    },
    lostBudget: {
      healthyMax: 10, // <=10% saudável
      watchMax: 20, // 10-20% observar; >20% atenção
    },
    lostRank: {
      healthyMax: 20, // <=20% saudável
      watchMax: 35, // 20-35% observar; >35% atenção
    },
    qualityScore: {
      target: 7,
      excellentFrom: 8, // 8-10 muito bom
      healthyFrom: 7, // 7 saudável
      watchFrom: 5, // 5-6 atenção; 1-4 crítico
    },
  },
} as const

export function levelForImpressionShare(pct: number | null): BenchmarkLevel | null {
  if (pct === null) return null
  const b = googleAdsBenchmarks.search.impressionShare
  if (pct >= b.healthyFrom) return 'saudavel'
  if (pct >= b.watchFrom) return 'observar'
  return 'atencao'
}

export function levelForLostBudget(pct: number | null): BenchmarkLevel | null {
  if (pct === null) return null
  const b = googleAdsBenchmarks.search.lostBudget
  if (pct <= b.healthyMax) return 'saudavel'
  if (pct <= b.watchMax) return 'observar'
  return 'atencao'
}

export function levelForLostRank(pct: number | null): BenchmarkLevel | null {
  if (pct === null) return null
  const b = googleAdsBenchmarks.search.lostRank
  if (pct <= b.healthyMax) return 'saudavel'
  if (pct <= b.watchMax) return 'observar'
  return 'atencao'
}

export type QualityScoreLevel = 'muito_bom' | 'saudavel' | 'atencao' | 'critico'

export function levelForQualityScore(qs: number | null): QualityScoreLevel | null {
  if (qs === null) return null
  const b = googleAdsBenchmarks.search.qualityScore
  if (qs >= b.excellentFrom) return 'muito_bom'
  if (qs >= b.healthyFrom) return 'saudavel'
  if (qs >= b.watchFrom) return 'atencao'
  return 'critico'
}

export const QUALITY_SCORE_LEVEL_LABEL: Record<QualityScoreLevel, string> = {
  muito_bom: 'Muito bom',
  saudavel: 'Saudável',
  atencao: 'Atenção',
  critico: 'Crítico',
}
