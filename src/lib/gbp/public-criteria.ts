// Critérios públicos da pré-análise (perfis externos). Regras em criteria.public.json.
// Um critério sem dado (null) fica de fora da média, como no GBP Check.

export interface PublicInput {
  name: string | null
  phone: string | null
  website: string | null
  hoursDefined: boolean
  description: string | null
  logo: boolean
  verified: boolean
  lastPostDays: number | null
  reviewsCount: number
  reviewsAverage: number | null
  lastReviewDays: number | null
  commentPct: number | null
  unansweredPct: number | null
  trend: { recentAvg: number | null; recentCount: number; overallAvg: number | null } | null
  top10: boolean | null
  segmentAboveAverage: boolean | null
  socialNetworks: string[] | null
  // Sem fornecedor de fotos ligado ainda (doc 19, §4): ficam null até existir um PublicPhotosProvider real.
  photos360: number | null
  videos: number | null
  lastOwnerPhotoDays: number | null
}

export interface PublicCriterionResult {
  key: string
  score: number | null
}

export const SOCIAL_OR_AGGREGATOR_DOMAINS = ['instagram.com', 'facebook.com', 'wa.me', 'api.whatsapp.com', 'linktr.ee', 'tiktok.com']

function websiteScore(url: string | null): number {
  if (!url || !url.trim()) return 0
  const host = url.toLowerCase().replace(/^https?:\/\//, '').split('/')[0]
  return SOCIAL_OR_AGGREGATOR_DOMAINS.some((d) => host === d || host.endsWith(`.${d}`)) ? 50 : 100
}

export function evaluatePublic(i: PublicInput): PublicCriterionResult[] {
  const descLen = (i.description ?? '').trim().length
  const trend = i.trend
  const trendScore = !trend || trend.recentCount < 5 || trend.recentAvg == null || trend.overallAvg == null
    ? 50
    : trend.recentAvg <= trend.overallAvg - 0.5 ? 0 : 100
  return [
    { key: 'business_name', score: i.name && i.name.length <= 98 ? 100 : 0 },
    { key: 'phone', score: i.phone ? 100 : 0 },
    { key: 'website', score: websiteScore(i.website) },
    { key: 'regular_hours', score: i.hoursDefined ? 100 : 0 },
    { key: 'description', score: descLen >= 120 ? 100 : descLen >= 100 ? 80 : descLen >= 1 ? 70 : 0 },
    { key: 'logo', score: i.logo ? 100 : 0 },
    { key: 'verified', score: i.verified ? 100 : 0 },
    { key: 'photos_360', score: i.photos360 == null ? null : i.photos360 >= 1 ? 100 : 0 },
    { key: 'videos', score: i.videos == null ? null : i.videos >= 3 ? 100 : i.videos >= 1 ? 50 : 0 },
    { key: 'last_owner_photo_days', score: i.lastOwnerPhotoDays == null ? null : i.lastOwnerPhotoDays <= 30 ? 100 : i.lastOwnerPhotoDays <= 60 ? 50 : 0 },
    { key: 'last_post_days', score: i.lastPostDays == null ? null : i.lastPostDays <= 30 ? 100 : 0 },
    { key: 'reviews_count', score: i.reviewsCount >= 3 ? 100 : i.reviewsCount >= 1 ? 50 : 0 },
    { key: 'reviews_average', score: i.reviewsAverage == null ? null : i.reviewsAverage >= 4.5 ? 100 : i.reviewsAverage >= 4.0 ? 50 : 0 },
    { key: 'last_review_days', score: i.lastReviewDays == null ? null : i.lastReviewDays <= 30 ? 100 : i.lastReviewDays <= 59 ? 50 : 0 },
    // 'reviews_with_comment_pct' (Avaliações com comentário) saiu da análise em 01/12/2026, a pedido do Admin
    { key: 'reviews_unanswered_pct', score: i.unansweredPct == null ? null : i.unansweredPct <= 10 ? 100 : i.unansweredPct <= 50 ? 50 : 0 },
    { key: 'reviews_trend', score: trendScore },
    { key: 'segment_top10', score: i.top10 == null ? null : i.top10 ? 100 : 0 },
    { key: 'segment_reviews_vs_avg', score: i.segmentAboveAverage == null ? null : i.segmentAboveAverage ? 100 : 0 },
    { key: 'social_networks', score: i.socialNetworks == null ? null : i.socialNetworks.length >= 1 ? 100 : 50 },
  ]
}

export function publicScore(results: PublicCriterionResult[]): { score: number | null; band: 'weak' | 'fair' | 'good' | null } {
  const valid = results.filter((r): r is { key: string; score: number } => r.score != null)
  if (valid.length === 0) return { score: null, band: null }
  const score = Math.round(valid.reduce((a, r) => a + r.score, 0) / valid.length)
  return { score, band: score < 60 ? 'weak' : score < 80 ? 'fair' : 'good' }
}

export const PUBLIC_CRITERIA_NAMES: Record<string, string> = {
  business_name: 'Nome do negócio',
  phone: 'Telefone',
  website: 'Website',
  regular_hours: 'Horário de funcionamento',
  description: 'Descrição',
  logo: 'Logotipo',
  verified: 'Perfil verificado',
  photos_360: 'Fotos 360°',
  videos: 'Vídeos',
  last_owner_photo_days: 'Data da última foto do proprietário',
  last_post_days: 'Data da última postagem',
  reviews_count: 'Quantidade de avaliações',
  reviews_average: 'Média de avaliações',
  last_review_days: 'Data da última avaliação',
  reviews_unanswered_pct: 'Avaliações sem resposta',
  reviews_trend: 'Tendência das avaliações',
  segment_top10: 'Top 10 do segmento',
  segment_reviews_vs_avg: 'Avaliações × média do segmento',
  social_networks: 'Redes sociais',
}
