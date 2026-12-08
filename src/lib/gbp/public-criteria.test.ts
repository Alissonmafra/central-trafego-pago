import { describe, expect, it } from 'vitest'
import { evaluatePublic, publicScore, type PublicInput } from './public-criteria'

const base: PublicInput = {
  name: 'Hotel Exemplo', phone: '+55 35 3821-4545', website: 'https://www.lavrasaparthotel.com.br/', hoursDefined: true,
  description: 'x'.repeat(120), logo: true, verified: true, lastPostDays: 10,
  reviewsCount: 763, reviewsAverage: 4.6, lastReviewDays: 3, commentPct: 80, unansweredPct: 5, trend: { recentAvg: 4.6, recentCount: 10, overallAvg: 4.6 },
  top10: true, segmentAboveAverage: true, socialNetworks: ['instagram.com'],
  photos360: 2, videos: 3, lastOwnerPhotoDays: 10,
}
// Toda entrada opcional do PublicInput (além das obrigatórias testadas acima) deve virar null-safe no critério correspondente.
const NULLABLE: { field: keyof PublicInput; key: string }[] = [
  { field: 'lastPostDays', key: 'last_post_days' },
  { field: 'reviewsAverage', key: 'reviews_average' },
  { field: 'lastReviewDays', key: 'last_review_days' },
  { field: 'unansweredPct', key: 'reviews_unanswered_pct' },
  { field: 'top10', key: 'segment_top10' },
  { field: 'segmentAboveAverage', key: 'segment_reviews_vs_avg' },
  { field: 'socialNetworks', key: 'social_networks' },
  { field: 'photos360', key: 'photos_360' },
  { field: 'videos', key: 'videos' },
  { field: 'lastOwnerPhotoDays', key: 'last_owner_photo_days' },
]
const score = (over: Partial<PublicInput>) => Object.fromEntries(evaluatePublic({ ...base, ...over }).map((r) => [r.key, r.score]))

describe('critérios públicos (spec)', () => {
  it('site de rede social vale 50%', () => {
    expect(score({ website: 'https://www.instagram.com/romanesqaa/' }).website).toBe(50)
    expect(score({ website: 'https://linktr.ee/x' }).website).toBe(50)
    expect(score({ website: null }).website).toBe(0)
  })
  it('descrição: 120+ = 100, 100–119 = 80, 1–99 = 70', () => {
    expect(score({ description: 'x'.repeat(176) }).description).toBe(100)
    expect(score({ description: 'x'.repeat(105) }).description).toBe(80)
    expect(score({ description: 'x'.repeat(81) }).description).toBe(70)
    expect(score({ description: null }).description).toBe(0)
  })
  it('data da última postagem', () => {
    expect(score({ lastPostDays: 95 }).last_post_days).toBe(0)
  })
  it('média de avaliações: 4,6 = 100; 4,0–4,4 = 50', () => {
    expect(score({ reviewsAverage: 4.6 }).reviews_average).toBe(100)
    expect(score({ reviewsAverage: 4.2 }).reviews_average).toBe(50)
  })
  it('data da última avaliação: 31 dias = 50, 60 = 0', () => {
    expect(score({ lastReviewDays: 31 }).last_review_days).toBe(50)
    expect(score({ lastReviewDays: 60 }).last_review_days).toBe(0)
  })
  it('comentários: 70% = 100, 40–69% = 50', () => {
  })
  it('respostas: até 10% sem resposta = 100', () => {
    expect(score({ unansweredPct: 10 }).reviews_unanswered_pct).toBe(100)
    expect(score({ unansweredPct: 30 }).reviews_unanswered_pct).toBe(50)
    expect(score({ unansweredPct: 55 }).reviews_unanswered_pct).toBe(0)
  })
  it('tendência: queda de 0,5 ou mais = 0; poucos dados = 50', () => {
    expect(score({ trend: { recentAvg: 4.0, recentCount: 10, overallAvg: 4.6 } }).reviews_trend).toBe(0)
    expect(score({ trend: { recentAvg: 4.6, recentCount: 10, overallAvg: 4.9 } }).reviews_trend).toBe(100)
    expect(score({ trend: { recentAvg: 4.6, recentCount: 2, overallAvg: 4.6 } }).reviews_trend).toBe(50)
  })
  it('sem rede social = 50', () => {
    expect(score({ socialNetworks: [] }).social_networks).toBe(50)
  })
  it('nota: média simples; sem dado fica de fora', () => {
    const all = evaluatePublic({ ...base, lastPostDays: null })
    expect(all.filter((r) => r.score == null).map((r) => r.key)).toEqual(['last_post_days'])
    expect(publicScore([{ key: 'a', score: 100 }, { key: 'b', score: 0 }, { key: 'c', score: null }]).score).toBe(50)
  })
  it('faixas: <60 fraco, 60–79 razoável, 80+ bom', () => {
    expect(publicScore([{ key: 'a', score: 59 }]).band).toBe('weak')
    expect(publicScore([{ key: 'a', score: 70 }]).band).toBe('fair')
    expect(publicScore([{ key: 'a', score: 80 }]).band).toBe('good')
  })
  it('fotos 360°, vídeos e última foto do proprietário (doc 19, §4: sem provedor ainda, ficam null por padrão)', () => {
    expect(score({ photos360: 0 }).photos_360).toBe(0)
    expect(score({ photos360: 1 }).photos_360).toBe(100)
    expect(score({ photos360: null }).photos_360).toBeNull()
    expect(score({ videos: 0 }).videos).toBe(0)
    expect(score({ videos: 1 }).videos).toBe(50)
    expect(score({ videos: 3 }).videos).toBe(100)
    expect(score({ videos: null }).videos).toBeNull()
    expect(score({ lastOwnerPhotoDays: 10 }).last_owner_photo_days).toBe(100)
    expect(score({ lastOwnerPhotoDays: 45 }).last_owner_photo_days).toBe(50)
    expect(score({ lastOwnerPhotoDays: 90 }).last_owner_photo_days).toBe(0)
    expect(score({ lastOwnerPhotoDays: null }).last_owner_photo_days).toBeNull()
  })
  it('regra geral (doc 19, §1): todo critério opcional fica null quando o dado de entrada é null', () => {
    for (const { field, key } of NULLABLE) {
      const result = score({ [field]: null } as Partial<PublicInput>)
      expect(result[key], `${key} deveria ser null quando ${field} é null`).toBeNull()
    }
  })
})

describe('Top 10 sem concorrentes', () => {
  it('fica sem nota quando não há lista de concorrentes', () => {
    const base = { name: 'x', phone: null, website: null, hoursDefined: false, description: null, logo: false, socialNetworks: null, lastPostDays: null, reviewsAverage: null, lastReviewDays: null, commentPct: null, unansweredPct: null, trend: null, top10: null, segmentAboveAverage: null } as never
    const top10 = evaluatePublic(base).find((r) => r.key === 'segment_top10')
    expect(top10?.score).toBeNull()
  })
})
