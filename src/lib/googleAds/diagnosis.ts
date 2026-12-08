/**
 * Motor de diagnóstico do Google Ads — Fase 7 (seções 82-98 do briefing).
 * Tudo aqui é cálculo determinístico e puro — nenhuma chamada de IA. A IA (quando houver)
 * recebe o resultado destas funções já pronto, nunca faz conta por conta própria (seção 88).
 */

import type { GoogleCampaignDailyRow } from '@/types'
import { googleAdsBenchmarks, levelForLostBudget, levelForLostRank } from './benchmarks'
import { classifyCampaignType } from './classifier'

export type Confidence = 'low' | 'medium' | 'high'

/** Nunca concluir ranking/diagnóstico com amostra pequena — seção 85. */
export function computeConfidence(clicks: number, conversions: number): Confidence {
  if (clicks >= 100 && conversions >= 10) return 'high'
  if (clicks >= 30 && conversions >= 3) return 'medium'
  return 'low'
}

export const CONFIDENCE_LABEL: Record<Confidence, string> = {
  low: 'Amostra baixa',
  medium: 'Amostra média',
  high: 'Amostra confiável',
}

export type AlertPriority = 'urgente' | 'atencao' | 'oportunidade' | 'positivo'
export type AlertCategory =
  | 'ORCAMENTO'
  | 'CONVERSAO'
  | 'CPA'
  | 'CTR'
  | 'CPC'
  | 'SEARCH_TERMS'
  | 'QUALITY_SCORE'
  | 'IMPRESSION_SHARE'
  | 'TRACKING'
  | 'YOUTUBE'
  | 'SHOPPING'
  | 'PMAX'
  | 'SEM_DADOS'

export interface Alert {
  category: AlertCategory
  priority: AlertPriority
  headline: string
  explanation: string
  evidence: Record<string, string | number | null>
}

const PRIORITY_ORDER: Record<AlertPriority, number> = { urgente: 0, atencao: 1, oportunidade: 2, positivo: 3 }
export function sortAlerts(alerts: Alert[]): Alert[] {
  return [...alerts].sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority])
}

export const PRIORITY_LABEL: Record<AlertPriority, string> = {
  urgente: 'Urgente',
  atencao: 'Atenção',
  oportunidade: 'Oportunidade',
  positivo: 'Positivo',
}

/** Variação percentual entre dois números — null se não houver base de comparação. */
export function pctChange(current: number, previous: number): number | null {
  if (previous === 0) return current === 0 ? 0 : null
  return ((current - previous) / previous) * 100
}

/** Seção 62 — detecta se o ritmo de investimento mudou de forma relevante. */
export function diagnoseSpendTrend(spendCurrent: number, spendPrevious: number): string | null {
  const pct = pctChange(spendCurrent, spendPrevious)
  if (pct === null || Math.abs(pct) < 15) return null
  const dir = pct > 0 ? 'acima' : 'abaixo'
  return `O ritmo de investimento do período atual está aproximadamente ${Math.abs(pct).toFixed(0)}% ${dir} do período anterior.`
}

/** Gasto sem conversão: urgente só com R$ 100 ou mais e 2x o custo normal (mesma regra do status da conta). */
export function noConversionPriority(spend: number, normalCpa: number | null): 'urgente' | 'atencao' | null {
  if (spend >= Math.max(100, 2 * (normalCpa ?? 0))) return 'urgente'
  return spend >= Math.max(50, normalCpa ?? 0) ? 'atencao' : null
}

/** Alta do custo por conversão: pede volume nos dois períodos para não alarmar com poucas conversões. */
export function cpaRisePriority(pct: number | null, spend: number, previousConversions: number): 'urgente' | 'atencao' | null {
  if (pct === null || pct < 30 || spend < 50 || previousConversions < 5) return null
  return pct >= 100 ? 'urgente' : 'atencao'
}

export interface SpendPace {
  avgSpend7d: number
  avgSpend14d: number
  avgSpend30d: number
  text: string | null
}

/**
 * Seção 62 — compara o ritmo médio diário de gasto em 3 janelas fixas (7/14/30 dias),
 * sempre a partir de hoje, independente do período selecionado na tela.
 */
export function computeSpendPace(spend7d: number, spend14d: number, spend30d: number): SpendPace {
  const avgSpend7d = spend7d / 7
  const avgSpend14d = spend14d / 14
  const avgSpend30d = spend30d / 30

  let text: string | null = null
  const pct = pctChange(avgSpend7d, avgSpend30d)
  if (pct !== null && Math.abs(pct) >= 20 && avgSpend30d > 0) {
    const dir = pct > 0 ? 'acima' : 'abaixo'
    text = `O ritmo médio de investimento dos últimos 7 dias (${avgSpend7d.toFixed(2)}/dia) está ${Math.abs(pct).toFixed(0)}% ${dir} da média diária dos últimos 30 dias (${avgSpend30d.toFixed(2)}/dia).`
  }

  return { avgSpend7d, avgSpend14d, avgSpend30d, text }
}

export interface DeliveryDiagnosis {
  headline: string
  explanation: string
}

/** Seções 63-65 — diagnóstico de entrega em campanhas Search a partir da participação de impressão. */
export function diagnoseDelivery(
  topImpressionShare: number | null,
  rankLostShare: number | null,
  budgetLostShare: number | null,
): DeliveryDiagnosis | null {
  if (topImpressionShare === null) return null
  const rank = rankLostShare ?? 0
  const budget = budgetLostShare ?? 0
  // limiares oficiais — seções 13-15 / benchmarks.ts (googleAdsBenchmarks.search)
  const budgetLevel = levelForLostBudget(budget)
  const rankLevel = levelForLostRank(rank)

  if (budgetLevel === 'atencao' && budget > rank) {
    return {
      headline: 'Perdendo oportunidades por orçamento',
      explanation: `A campanha perde ${budget.toFixed(0)}% da participação de impressão na parte superior por limitação de orçamento (acima do limiar saudável de ${googleAdsBenchmarks.search.lostBudget.healthyMax}%) — maior que a perda por classificação (${rank.toFixed(0)}%). Existe potencial pra avaliar expansão do investimento.`,
    }
  }
  if (rankLevel === 'atencao') {
    return {
      headline: 'Perdendo oportunidades por classificação',
      explanation: `A campanha perde ${rank.toFixed(0)}% da participação de impressão na parte superior por classificação/Ad Rank (acima do limiar saudável de ${googleAdsBenchmarks.search.lostRank.healthyMax}%), e apenas ${budget.toFixed(0)}% por orçamento. O principal ponto de atenção não é verba — avaliar Índice de Qualidade, relevância dos anúncios, palavras-chave e página de destino.`,
    }
  }
  return null
}

// ============================================================================
// Status de palavra-chave e de termo de pesquisa — seções 17-26. Nunca decide
// pausa/negativação automaticamente, só classifica pra apoiar decisão humana.
// ============================================================================

export type KeywordStatus = 'MANTER' | 'ESCALAR' | 'OBSERVAR' | 'REVISAR' | 'CANDIDATA_A_PAUSA'

export const KEYWORD_STATUS_LABEL: Record<KeywordStatus, string> = {
  MANTER: 'Manter',
  ESCALAR: 'Escalar',
  OBSERVAR: 'Observar',
  REVISAR: 'Revisar',
  CANDIDATA_A_PAUSA: 'Candidata a pausa',
}

export interface KeywordStatusInput {
  clicks: number
  conversions: number
  spend: number
  costPerConversion: number | null
  accountAvgCostPerConversion: number | null
  /** IS perdida na parte superior por orçamento, da campanha à qual a keyword pertence — seção 20. */
  campaignBudgetLostShare: number | null
}

// limiares mínimos de amostra pra qualquer classificação de keyword — seção 85
const KW_MIN_CLICKS = 20
const KW_MIN_SPEND = 30

/**
 * Classifica a palavra-chave em 5 estados (seção 21) comparando o CPA dela com o CPA médio
 * da conta — nunca com um valor fixo arbitrário (seção 22: "gastar R$20 sem conversão não
 * significa desperdício se o CPA médio é R$150"). Potencial de escala (seção 20) exige CPA
 * saudável + volume + a campanha estar de fato perdendo IS por orçamento.
 */
export function classifyKeywordStatus(input: KeywordStatusInput): KeywordStatus {
  const { clicks, conversions, spend, costPerConversion, accountAvgCostPerConversion, campaignBudgetLostShare } = input

  if (clicks < KW_MIN_CLICKS && spend < KW_MIN_SPEND) return 'OBSERVAR'

  if (conversions > 0 && costPerConversion !== null && accountAvgCostPerConversion !== null && accountAvgCostPerConversion > 0) {
    const ratio = costPerConversion / accountAvgCostPerConversion
    if (ratio <= 0.85) {
      const budgetLimited = campaignBudgetLostShare !== null && levelForLostBudget(campaignBudgetLostShare) === 'atencao'
      return budgetLimited ? 'ESCALAR' : 'MANTER'
    }
    if (ratio <= 1.3) return 'MANTER'
    if (ratio <= 2) return 'REVISAR'
    if (clicks >= KW_MIN_CLICKS) return 'CANDIDATA_A_PAUSA'
    return 'REVISAR'
  }

  // zero conversão: só considera candidata a pausa com volume real (seção 22)
  if (conversions === 0 && clicks >= KW_MIN_CLICKS && spend >= KW_MIN_SPEND) {
    // sem CPA médio de referência pra comparar — trata como revisar, nunca pausa direto
    return accountAvgCostPerConversion !== null && spend >= accountAvgCostPerConversion * 1.5 ? 'CANDIDATA_A_PAUSA' : 'REVISAR'
  }

  return 'OBSERVAR'
}

/** IS de topo perdida por orçamento de cada campanha Search, em média ponderada por impressão
 * (mesma conta do Diagnóstico). Campanha de outro tipo ou sem impressão fica fora do mapa. */
export function budgetLostShareByCampaign(
  rows: Pick<GoogleCampaignDailyRow, 'campaign_id' | 'advertising_channel_type' | 'impressions' | 'search_budget_lost_top_impression_share'>[],
): Map<number, number> {
  const acc = new Map<number, { lost: number; w: number }>()
  for (const r of rows) {
    const w = Number(r.impressions) || 0
    if (w === 0 || classifyCampaignType(r.advertising_channel_type) !== 'SEARCH') continue
    const cur = acc.get(r.campaign_id) ?? { lost: 0, w: 0 }
    cur.lost += (Number(r.search_budget_lost_top_impression_share) || 0) * w
    cur.w += w
    acc.set(r.campaign_id, cur)
  }
  return new Map([...acc].map(([id, c]) => [id, c.lost / c.w]))
}

export type SearchTermStatus = 'RELEVANTE' | 'OPORTUNIDADE' | 'OBSERVAR' | 'POSSIVEL_NEGATIVA'

export const SEARCH_TERM_STATUS_LABEL: Record<SearchTermStatus, string> = {
  RELEVANTE: 'Relevante',
  OPORTUNIDADE: 'Oportunidade',
  OBSERVAR: 'Observar',
  POSSIVEL_NEGATIVA: 'Possível negativa',
}

const TERM_MIN_CLICKS = 15
const TERM_MIN_SPEND = 20
const TERM_MIN_SPEND_NEGATIVE = 30

export interface SearchTermStatusInput {
  clicks: number
  conversions: number
  spend: number
  isExactKeywordAlready: boolean
}

/** Classifica o termo em 4 estados (seção 26) — nunca decide negativação sozinho. */
export function classifySearchTermStatus(input: SearchTermStatusInput): SearchTermStatus {
  const { clicks, conversions, spend, isExactKeywordAlready } = input

  if (clicks < TERM_MIN_CLICKS && spend < TERM_MIN_SPEND) return 'OBSERVAR'

  if (conversions >= 2 && !isExactKeywordAlready) return 'OPORTUNIDADE'
  if (conversions > 0) return 'RELEVANTE'
  if (spend >= TERM_MIN_SPEND_NEGATIVE && clicks >= TERM_MIN_CLICKS) return 'POSSIVEL_NEGATIVA'
  return 'OBSERVAR'
}

// ============================================================================
// Estrutura temática de grupos (seção 28) e coerência keyword→anúncio (seção
// 31) — heurística por vocabulário compartilhado. Não é NLP semântico de
// verdade, é análise honesta de sobreposição de palavras nos dados reais que
// já temos (nunca inventa intenção, só mede sobreposição textual real).
// ============================================================================

const STOPWORDS_PT = new Set([
  'de', 'da', 'do', 'das', 'dos', 'e', 'em', 'para', 'com', 'sem', 'o', 'a', 'os', 'as',
  'um', 'uma', 'uns', 'umas', 'no', 'na', 'nos', 'nas', 'por', 'que', 'se',
])

function tokenize(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '') // remove acentos pra comparar de forma mais robusta
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length >= 3 && !STOPWORDS_PT.has(w)),
  )
}

const MIN_KEYWORDS_FOR_STRUCTURE_CHECK = 4

/**
 * Seção 28 — sinaliza grupo com keywords de intenções muito diferentes: mede quantas
 * palavras de cada keyword NÃO aparecem em nenhuma outra keyword do mesmo grupo.
 * Quando a maioria do vocabulário é exclusiva de uma única keyword, o grupo reúne
 * temas pouco relacionados.
 */
export function detectMixedThemeAdGroup(keywordTexts: string[]): boolean {
  if (keywordTexts.length < MIN_KEYWORDS_FOR_STRUCTURE_CHECK) return false

  const perKeywordTokens = keywordTexts.map(tokenize)
  const wordCount = new Map<string, number>()
  for (const tokens of perKeywordTokens) {
    for (const w of tokens) wordCount.set(w, (wordCount.get(w) ?? 0) + 1)
  }
  const allWords = [...wordCount.keys()]
  if (allWords.length === 0) return false

  const exclusiveWords = allWords.filter((w) => (wordCount.get(w) ?? 0) === 1).length
  const exclusiveRatio = exclusiveWords / allWords.length
  return exclusiveRatio >= 0.75
}

/**
 * Seção 31 — coerência Keyword/Termo → Anúncio: sobreposição de vocabulário entre as
 * keywords de um grupo e os títulos/descrições dos anúncios do mesmo grupo. Baixa
 * sobreposição sugere anúncio genérico, pouco alinhado com o que foi pesquisado.
 */
export function computeAdCoherence(keywordTexts: string[], adTexts: string[]): number | null {
  if (keywordTexts.length === 0 || adTexts.length === 0) return null
  const kwWords = new Set<string>()
  for (const t of keywordTexts) for (const w of tokenize(t)) kwWords.add(w)
  const adWords = new Set<string>()
  for (const t of adTexts) for (const w of tokenize(t)) adWords.add(w)
  if (kwWords.size === 0) return null

  let overlap = 0
  for (const w of kwWords) if (adWords.has(w)) overlap++
  return (overlap / kwWords.size) * 100
}

/** Seção 82-83 — diagnóstico de tráfego (CTR/CPC) e conversão combinados numa narrativa curta. */
export function diagnoseTrafficAndConversion(params: {
  ctr: number | null
  ctrPrev: number | null
  cpa: number | null
  cpaPrev: number | null
  convRate: number | null
}): string | null {
  const { ctr, ctrPrev, cpa, cpaPrev, convRate } = params
  const parts: string[] = []

  const ctrPct = ctr !== null && ctrPrev !== null ? pctChange(ctr, ctrPrev) : null
  if (ctrPct !== null && Math.abs(ctrPct) >= 15) {
    parts.push(`CTR ${ctrPct > 0 ? 'subiu' : 'caiu'} ${Math.abs(ctrPct).toFixed(0)}%`)
  }

  const cpaPct = cpa !== null && cpaPrev !== null ? pctChange(cpa, cpaPrev) : null
  if (cpaPct !== null && Math.abs(cpaPct) >= 15) {
    parts.push(`CPA ${cpaPct > 0 ? 'aumentou' : 'melhorou'} ${Math.abs(cpaPct).toFixed(0)}%`)
  }

  if (parts.length === 0) return null

  let sentence = parts.join(', ') + ' em relação ao período anterior.'
  if (convRate !== null) {
    sentence += ` Taxa de conversão atual: ${convRate.toFixed(1)}%.`
  }
  return sentence.charAt(0).toUpperCase() + sentence.slice(1)
}
