import { BENCHMARKS, classifyRange, type RateLevel } from './benchmarks'
import { getDataConfidence, getRateConfidence, insufficientDataNote, type Confidence } from './dataConfidence'
import type { ObjectiveSubtype } from './campaignClassifier'
import { calculatePercentage } from '@/lib/metrics'

export interface RateResult {
  value: number | null
  level: RateLevel | 'insufficient'
  confidence: Confidence
  note: string | null
}

function pct(numerator: number, denominator: number): number | null {
  if (!denominator || denominator <= 0) return null
  return (numerator / denominator) * 100
}

/** Landing Page Views ÷ cliques ÚNICOS no link × 100 — mede se o clique realmente chegou ao
 * destino. Cálculo bruto delega pra `calculatePercentage` (lib/metrics.ts), única fonte de
 * verdade da fórmula (auditoria de métricas Meta Ads, 2026-08-31) — nunca válido acima de 100%.
 * Antes usava cliques totais no link (não únicos); uma mesma pessoa clicando mais de uma vez
 * inflava o denominador e sub-representava a taxa real. */
export function computeConnectRate(landingPageViews: number, uniqueLinkClicks: number): RateResult {
  if (uniqueLinkClicks < 20) {
    return { value: null, level: 'insufficient', confidence: 'low', note: 'Verificar rastreamento de Landing Page View — poucos cliques únicos no link ainda para calcular Connect Rate.' }
  }
  const result = calculatePercentage(landingPageViews, uniqueLinkClicks)
  if (!result.valid || result.value === null) {
    return {
      value: null,
      level: 'insufficient',
      confidence: 'low',
      note:
        result.reason === 'PERCENTAGE_ABOVE_100'
          ? 'Connect Rate calculado ficou acima de 100% — dado de origem, período ou nível de entidade inconsistente, não exibido.'
          : 'Dados insuficientes para calcular Connect Rate.',
    }
  }
  const value = result.value
  const b = BENCHMARKS.conversion.connectRate
  const level: RateLevel = value >= b.good ? 'healthy' : value >= b.observe ? 'observe' : value >= b.attention ? 'attention' : 'critical'
  return { value, level, confidence: getRateConfidence(uniqueLinkClicks), note: null }
}

/** Leads / Landing Page Views × 100 — a landing page está convertendo? */
export function computeLpvToLead(leads: number, landingPageViews: number): RateResult {
  const confidence = getRateConfidence(landingPageViews, 20, 100)
  if (landingPageViews < 20) {
    return { value: null, level: 'insufficient', confidence, note: insufficientDataNote('a conversão da landing page') }
  }
  const value = pct(leads, landingPageViews)
  return { value, level: classifyRange(value, BENCHMARKS.conversion.landingPageToLead), confidence, note: null }
}

/** Conversas iniciadas / cliques no link do WhatsApp × 100. */
export function computeWhatsappClickToConversation(conversations: number, linkClicks: number): RateResult {
  const confidence = getRateConfidence(linkClicks, 20, 100)
  if (linkClicks < 20) {
    return { value: null, level: 'insufficient', confidence, note: insufficientDataNote('a taxa de clique para conversa') }
  }
  const value = pct(conversations, linkClicks)
  return { value, level: classifyRange(value, BENCHMARKS.conversion.whatsappClickToConversation), confidence, note: null }
}

export function computeViewToCart(addToCart: number, viewContentOrLpv: number): RateResult {
  const confidence = getRateConfidence(viewContentOrLpv, 20, 100)
  if (viewContentOrLpv < 20) return { value: null, level: 'insufficient', confidence, note: insufficientDataNote('a taxa de carrinho') }
  const value = pct(addToCart, viewContentOrLpv)
  return { value, level: classifyRange(value, BENCHMARKS.sales.viewToCart), confidence, note: null }
}

export function computeCartToCheckout(initiateCheckout: number, addToCart: number): RateResult {
  const confidence = getRateConfidence(addToCart, 10, 50)
  if (addToCart < 10) return { value: null, level: 'insufficient', confidence, note: insufficientDataNote('a taxa de checkout') }
  const value = pct(initiateCheckout, addToCart)
  return { value, level: classifyRange(value, BENCHMARKS.sales.cartToCheckout), confidence, note: null }
}

export function computeCheckoutToPurchase(purchases: number, initiateCheckout: number): RateResult {
  const confidence = getRateConfidence(initiateCheckout, 10, 50)
  if (initiateCheckout < 10) return { value: null, level: 'insufficient', confidence, note: insufficientDataNote('a taxa de conclusão de compra') }
  const value = pct(purchases, initiateCheckout)
  return { value, level: classifyRange(value, BENCHMARKS.sales.checkoutToPurchase), confidence, note: null }
}

export function computeCtrLevel(ctr: number | null, category: 'conversion' | 'branding'): RateLevel | 'insufficient' {
  if (ctr === null) return 'insufficient'
  if (category === 'conversion') {
    const b = BENCHMARKS.conversion.ctr
    return ctr >= b.greatAbove ? 'excellent' : ctr >= b.goodFrom ? 'healthy' : 'attention'
  }
  return ctr >= BENCHMARKS.branding.ctr.good ? 'healthy' : 'observe'
}

function isGood(level: RateLevel | 'insufficient'): boolean {
  return level === 'healthy' || level === 'excellent'
}
function isBad(level: RateLevel | 'insufficient'): boolean {
  return level === 'attention' || level === 'critical'
}

export interface FunnelDiagnosis {
  headline: string
  explanation: string
  confidence: Confidence
}

/** Diagnóstico de gargalo pra leads via site/landing page — casos da seção 6. */
export function diagnoseLeadLandingPage(ctrLevel: RateLevel | 'insufficient', connectRate: RateResult, lpvToLead: RateResult): FunnelDiagnosis | null {
  if (connectRate.level === 'insufficient' || lpvToLead.level === 'insufficient') return null
  if (isGood(ctrLevel) && isGood(connectRate.level) && isBad(lpvToLead.level)) {
    return {
      headline: 'Gargalo na landing page',
      explanation: 'O anúncio está conseguindo gerar tráfego e os usuários estão chegando ao site, porém a página está convertendo abaixo da faixa esperada. O principal gargalo provavelmente está na landing page, oferta ou formulário.',
      confidence: lpvToLead.confidence,
    }
  }
  if (isGood(ctrLevel) && isBad(connectRate.level)) {
    return {
      headline: 'Usuários não chegam ao site',
      explanation: 'Os usuários estão clicando no anúncio, porém parte relevante não está chegando à página de destino. Avaliar velocidade de carregamento, redirecionamentos, experiência mobile e rastreamento.',
      confidence: connectRate.confidence,
    }
  }
  if (isBad(ctrLevel) && isGood(connectRate.level) && isGood(lpvToLead.level)) {
    return {
      headline: 'Página converte bem — gargalo é antes do clique',
      explanation: 'A página converte adequadamente quando recebe tráfego. O principal ponto de melhoria está antes da página, especialmente criativo, mensagem, oferta ou segmentação.',
      confidence: lpvToLead.confidence,
    }
  }
  return null
}

/** Diagnóstico de gargalo pra WhatsApp — casos da seção 10. */
export function diagnoseWhatsapp(ctrLevel: RateLevel | 'insufficient', clickToConversation: RateResult): FunnelDiagnosis | null {
  if (clickToConversation.level === 'insufficient') return null
  if (isGood(ctrLevel) && isBad(clickToConversation.level)) {
    return {
      headline: 'Poucos cliques viram conversa',
      explanation: 'O anúncio está despertando interesse, porém uma proporção baixa das pessoas que clicam inicia uma conversa. Avaliar mensagem pré-preenchida, experiência de abertura do WhatsApp, clareza da oferta e alinhamento entre anúncio e atendimento.',
      confidence: clickToConversation.confidence,
    }
  }
  if (isBad(ctrLevel) && isGood(clickToConversation.level)) {
    return {
      headline: 'Boa conversão — gargalo é gerar cliques',
      explanation: 'As pessoas que clicam demonstram boa intenção e iniciam conversa em boa proporção. O principal gargalo está na geração de cliques, indicando oportunidade de melhorar criativo, headline, oferta ou segmentação.',
      confidence: clickToConversation.confidence,
    }
  }
  return null
}

/** Diagnóstico de funil de vendas — casos A-E da seção 20. */
export function diagnoseSales(
  ctrLevel: RateLevel | 'insufficient',
  connectRate: RateResult,
  viewToCart: RateResult,
  cartToCheckout: RateResult,
  checkoutToPurchase: RateResult,
): FunnelDiagnosis | null {
  if (isBad(ctrLevel) && !isBad(connectRate.level) && !isBad(viewToCart.level) && !isBad(cartToCheckout.level) && !isBad(checkoutToPurchase.level)) {
    return {
      headline: 'Funil saudável — gargalo é tráfego',
      explanation: 'O funil apresenta boa conversão depois do clique. O principal gargalo está na capacidade dos anúncios de gerar tráfego. Priorizar novos criativos, hooks, ofertas e testes de audiência.',
      confidence: 'medium',
    }
  }
  if (isGood(ctrLevel) && isBad(connectRate.level)) {
    return {
      headline: 'Usuários não chegam ao site/cardápio',
      explanation: 'Os anúncios conseguem gerar cliques, porém muitos usuários não chegam efetivamente ao site/cardápio. Avaliar carregamento, experiência mobile, redirecionamento e rastreamento.',
      confidence: connectRate.confidence,
    }
  }
  if (checkoutToPurchase.level !== 'insufficient' && isBad(checkoutToPurchase.level)) {
    return {
      headline: 'Gargalo na conclusão da compra',
      explanation: 'Os usuários chegam ao checkout, mas uma parcela elevada não conclui a compra. Avaliar meios de pagamento, erros, frete, taxas inesperadas, confiança e experiência final.',
      confidence: checkoutToPurchase.confidence,
    }
  }
  if (cartToCheckout.level !== 'insufficient' && isBad(cartToCheckout.level)) {
    return {
      headline: 'Gargalo entre carrinho e checkout',
      explanation: 'Existe intenção de compra, porém muitos usuários abandonam o carrinho antes de iniciar o checkout. Avaliar valor mínimo, frete, taxas, prazo de entrega, necessidade de cadastro e experiência do carrinho.',
      confidence: cartToCheckout.confidence,
    }
  }
  if (viewToCart.level !== 'insufficient' && isBad(viewToCart.level)) {
    return {
      headline: 'Gargalo entre visualização e carrinho',
      explanation: 'O anúncio está levando tráfego qualificado até o produto/cardápio, porém poucos visitantes avançam para o carrinho. Avaliar oferta, preço, fotos, descrição, variedade, confiança e experiência do cardápio.',
      confidence: viewToCart.confidence,
    }
  }
  return null
}

export function relevantSubtypeForFunnel(subtype: ObjectiveSubtype): 'lead_landing_page' | 'whatsapp' | 'sales' | 'lead_native' | null {
  if (subtype === 'lead_landing_page' || subtype === 'whatsapp' || subtype === 'sales' || subtype === 'lead_native') return subtype
  return null
}

export { getDataConfidence }
