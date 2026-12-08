import { describe, expect, it } from 'vitest'
import config from './criteria.config.json'
import type { CriteriaConfigFile, CriterionResult, GbpSnapshot } from './types'
import { evaluateAll, evaluateCriterion } from './rules'
import { bandFor, countByStatus, overallScore } from './score'
import { goodProfile, mediumProfile, weakProfile } from './fixtures'

const cfg = config as CriteriaConfigFile
const REF = new Date('2026-10-03T12:00:00Z')
const opts = { now: REF }

function criterion(key: string) {
  const c = cfg.criteria.find((x) => x.key === key)
  if (!c) throw new Error(`critério ${key} não existe`)
  return c
}

function snap(patch: {
  profile?: Partial<GbpSnapshot['profile']>
  media?: Partial<GbpSnapshot['media']>
  posts?: Partial<GbpSnapshot['posts']>
  reviews?: Partial<GbpSnapshot['reviews']>
}): GbpSnapshot {
  const base = goodProfile(REF)
  return {
    ...base,
    profile: { ...base.profile, ...patch.profile },
    media: { ...base.media, ...patch.media },
    posts: { ...base.posts, ...patch.posts },
    reviews: { ...base.reviews, ...patch.reviews },
  }
}

function statusOf(key: string, s: GbpSnapshot, niche?: string) {
  return evaluateCriterion(criterion(key), s, { ...opts, niche }).status
}

const daysBefore = (n: number) => new Date(REF.getTime() - n * 86_400_000).toISOString()

describe('configuração', () => {
  it('tem 21 critérios com chaves únicas', () => {
    expect(cfg.criteria).toHaveLength(21)
    expect(new Set(cfg.criteria.map((c) => c.key)).size).toBe(21)
  })
})

describe('critérios de perfil', () => {
  it('nome do negócio: 0 vazio, 100 até 98 caracteres, 0 acima de 98', () => {
    expect(statusOf('business_name', snap({ profile: { title: '' } }))).toBe(0)
    expect(statusOf('business_name', snap({ profile: { title: 'x'.repeat(98) } }))).toBe(100)
    expect(statusOf('business_name', snap({ profile: { title: 'x'.repeat(99) } }))).toBe(0)
  })

  it('descrição: 100 com 250+, 50 entre 50 e 249, 0 abaixo de 50', () => {
    expect(statusOf('description', snap({ profile: { description: 'x'.repeat(250) } }))).toBe(100)
    expect(statusOf('description', snap({ profile: { description: 'x'.repeat(120) } }))).toBe(50)
    expect(statusOf('description', snap({ profile: { description: 'x'.repeat(10) } }))).toBe(0)
  })

  it('telefone e site: 0 vazio, 100 preenchido', () => {
    expect(statusOf('phone', snap({ profile: { phone: null } }))).toBe(0)
    expect(statusOf('phone', snap({ profile: { phone: '(35) 3000-0000' } }))).toBe(100)
    expect(statusOf('website', snap({ profile: { website: null } }))).toBe(0)
    expect(statusOf('website', snap({ profile: { website: 'https://x.com' } }))).toBe(100)
  })

  it('horário de funcionamento: 0 sem dias, 100 com dias definidos', () => {
    expect(statusOf('regular_hours', snap({ profile: { regularHoursDays: 0 } }))).toBe(0)
    expect(statusOf('regular_hours', snap({ profile: { regularHoursDays: 5 } }))).toBe(100)
  })

  it('horário especial: exige ao menos um no ano corrente ou futuro', () => {
    const y = REF.getUTCFullYear()
    expect(statusOf('special_hours', snap({ profile: { specialHoursYears: [] } }))).toBe(0)
    expect(statusOf('special_hours', snap({ profile: { specialHoursYears: [y - 1] } }))).toBe(0)
    expect(statusOf('special_hours', snap({ profile: { specialHoursYears: [y] } }))).toBe(100)
    expect(statusOf('special_hours', snap({ profile: { specialHoursYears: [y + 1] } }))).toBe(100)
  })

  it('data de fundação: 0 vazia, 100 preenchida', () => {
    expect(statusOf('opening_date', snap({ profile: { openingDate: null } }))).toBe(0)
    expect(statusOf('opening_date', snap({ profile: { openingDate: '2015-01-01' } }))).toBe(100)
  })
})

describe('critérios de mídia', () => {
  it('logotipo e capa: 0 sem mídia, 100 com mídia', () => {
    expect(statusOf('logo', snap({ media: { logo: 0 } }))).toBe(0)
    expect(statusOf('logo', snap({ media: { logo: 1 } }))).toBe(100)
    expect(statusOf('cover', snap({ media: { cover: 0 } }))).toBe(0)
    expect(statusOf('cover', snap({ media: { cover: 1 } }))).toBe(100)
  })

  it('total de mídias: 0 abaixo de 3, 50 de 3 a 9, 100 com 10+', () => {
    expect(statusOf('media_total', snap({ media: { total: 2 } }))).toBe(0)
    expect(statusOf('media_total', snap({ media: { total: 5 } }))).toBe(50)
    expect(statusOf('media_total', snap({ media: { total: 10 } }))).toBe(100)
  })

  it('mídias do proprietário: 0 abaixo de 3, 50 de 3 a 9, 100 com 10+', () => {
    expect(statusOf('media_owner', snap({ media: { owner: 2 } }))).toBe(0)
    expect(statusOf('media_owner', snap({ media: { owner: 3 } }))).toBe(50)
    expect(statusOf('media_owner', snap({ media: { owner: 10 } }))).toBe(100)
  })

  it('mídias de clientes e vídeos: 0 com nenhum, 50 com 1 ou 2, 100 com 3+', () => {
    expect(statusOf('media_customers', snap({ media: { customers: 0 } }))).toBe(0)
    expect(statusOf('media_customers', snap({ media: { customers: 1 } }))).toBe(50)
    expect(statusOf('media_customers', snap({ media: { customers: 3 } }))).toBe(100)
    expect(statusOf('videos', snap({ media: { videos: 0 } }))).toBe(0)
    expect(statusOf('videos', snap({ media: { videos: 2 } }))).toBe(50)
    expect(statusOf('videos', snap({ media: { videos: 3 } }))).toBe(100)
  })

  it('última mídia do proprietário: até 30 dias = 100, 31 a 60 = 50, acima = 0', () => {
    expect(statusOf('last_owner_media', snap({ media: { lastOwnerMediaAt: null } }))).toBe(0)
    expect(statusOf('last_owner_media', snap({ media: { lastOwnerMediaAt: daysBefore(10) } }))).toBe(100)
    expect(statusOf('last_owner_media', snap({ media: { lastOwnerMediaAt: daysBefore(45) } }))).toBe(50)
    expect(statusOf('last_owner_media', snap({ media: { lastOwnerMediaAt: daysBefore(90) } }))).toBe(0)
  })

  it('nicho food sobrescreve o limite de mídias totais', () => {
    const s = snap({ media: { total: 15 } })
    expect(statusOf('media_total', s)).toBe(100)
    expect(statusOf('media_total', s, 'food')).toBe(50)
    const s2 = snap({ media: { total: 20 } })
    expect(statusOf('media_total', s2, 'food')).toBe(100)
  })
})

describe('postagens', () => {
  it('última postagem: até 30 dias = 100, 31 a 60 = 50, acima ou nenhuma = 0', () => {
    expect(statusOf('last_post', snap({ posts: { lastPostAt: null } }))).toBe(0)
    expect(statusOf('last_post', snap({ posts: { lastPostAt: daysBefore(3) } }))).toBe(100)
    expect(statusOf('last_post', snap({ posts: { lastPostAt: daysBefore(50) } }))).toBe(50)
    expect(statusOf('last_post', snap({ posts: { lastPostAt: daysBefore(80) } }))).toBe(0)
  })
})

describe('avaliações', () => {
  it('quantidade: 0 abaixo de 3, 50 de 3 a 19, 100 com 20+', () => {
    expect(statusOf('reviews_count', snap({ reviews: { total: 2 } }))).toBe(0)
    expect(statusOf('reviews_count', snap({ reviews: { total: 3 } }))).toBe(50)
    expect(statusOf('reviews_count', snap({ reviews: { total: 20 } }))).toBe(100)
  })

  it('média: 0 sem avaliações ou abaixo de 4,0, 50 de 4,0 a 4,49, 100 com 4,5+', () => {
    expect(statusOf('reviews_average', snap({ reviews: { average: null } }))).toBe(0)
    expect(statusOf('reviews_average', snap({ reviews: { average: 3.9 } }))).toBe(0)
    expect(statusOf('reviews_average', snap({ reviews: { average: 4.2 } }))).toBe(50)
    expect(statusOf('reviews_average', snap({ reviews: { average: 4.5 } }))).toBe(100)
  })

  it('comentários: 50 sem avaliações; 100 com 70%+; 50 entre 40% e 69%; 0 abaixo de 40%', () => {
    expect(statusOf('reviews_with_comment', snap({ reviews: { total: 0, withComment: 0 } }))).toBe(50)
    expect(statusOf('reviews_with_comment', snap({ reviews: { total: 100, withComment: 70 } }))).toBe(100)
    expect(statusOf('reviews_with_comment', snap({ reviews: { total: 100, withComment: 50 } }))).toBe(50)
    expect(statusOf('reviews_with_comment', snap({ reviews: { total: 100, withComment: 20 } }))).toBe(0)
  })

  it('respostas: 50 sem avaliações; 100 com 90%+; 50 entre 50% e 89%; 0 abaixo de 50%', () => {
    expect(statusOf('reviews_replied', snap({ reviews: { total: 0, replied: 0 } }))).toBe(50)
    expect(statusOf('reviews_replied', snap({ reviews: { total: 100, replied: 90 } }))).toBe(100)
    expect(statusOf('reviews_replied', snap({ reviews: { total: 100, replied: 70 } }))).toBe(50)
    expect(statusOf('reviews_replied', snap({ reviews: { total: 100, replied: 30 } }))).toBe(0)
  })

  it('tendência: 50 com menos de 5 avaliações em um período; 100 se a média subiu ou ficou igual; 50 com queda até 0,2; 0 com queda maior', () => {
    const withTrend = (recent: number, previous: number, rc = 40, pc = 40) =>
      snap({ reviews: { recent90: { count: rc, average: recent }, previous90: { count: pc, average: previous } } })
    expect(statusOf('reviews_trend', withTrend(4.5, 4.5, 3, 40))).toBe(50)
    expect(statusOf('reviews_trend', withTrend(4.8, 4.7))).toBe(100)
    expect(statusOf('reviews_trend', withTrend(4.5, 4.6))).toBe(50)
    expect(statusOf('reviews_trend', withTrend(4.0, 4.7))).toBe(0)
  })
})

describe('nota geral', () => {
  function results(statuses: { weak: number; fair: number; good: number }): CriterionResult[] {
    const out: CriterionResult[] = []
    for (let i = 0; i < statuses.weak; i++) out.push({ key: `w${i}`, status: 0, currentValue: '', recommendedValue: '', message: '', action: '' })
    for (let i = 0; i < statuses.fair; i++) out.push({ key: `f${i}`, status: 50, currentValue: '', recommendedValue: '', message: '', action: '' })
    for (let i = 0; i < statuses.good; i++) out.push({ key: `g${i}`, status: 100, currentValue: '', recommendedValue: '', message: '', action: '' })
    return out
  }

  it('8 em 0%, 2 em 50% e 10 em 100% dão 55 e faixa Fraco', () => {
    const r = results({ weak: 8, fair: 2, good: 10 })
    expect(overallScore(r)).toBe(55)
    expect(bandFor(55, cfg).key).toBe('weak')
    expect(countByStatus(r)).toEqual({ weak: 8, fair: 2, good: 10 })
  })

  it('pesos padrão são 1 e pesos explícitos mudam a média', () => {
    const r = results({ weak: 1, fair: 0, good: 1 })
    expect(overallScore(r)).toBe(50)
    expect(overallScore(r, { w0: 3 })).toBe(25)
  })

  it('faixas: abaixo de 60 Fraco, de 60 a 79 Razoável, de 80 em diante Bom', () => {
    expect(bandFor(59, cfg).key).toBe('weak')
    expect(bandFor(60, cfg).key).toBe('fair')
    expect(bandFor(79, cfg).key).toBe('fair')
    expect(bandFor(80, cfg).key).toBe('good')
  })

  it('perfis de exemplo caem nas faixas esperadas', () => {
    const good = overallScore(evaluateAll(cfg, goodProfile(REF), opts))
    const medium = overallScore(evaluateAll(cfg, mediumProfile(REF), opts))
    const weak = overallScore(evaluateAll(cfg, weakProfile(REF), opts))
    expect(good).toBeGreaterThanOrEqual(80)
    expect(medium).toBeGreaterThanOrEqual(60)
    expect(medium).toBeLessThan(80)
    expect(weak).toBeLessThan(60)
  })
})
