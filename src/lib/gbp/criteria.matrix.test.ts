import { describe, expect, it } from 'vitest'
import config from './criteria.config.json'
import { evaluateCriterion } from './rules'
import { goodProfile } from './fixtures'
import type { CriterionConfig, CriterionStatus, GbpSnapshot } from './types'

const NOW = new Date('2026-10-04T12:00:00Z')
const criterion = (key: string): CriterionConfig => {
  const c = (config.criteria as CriterionConfig[]).find((x) => x.key === key)
  if (!c) throw new Error(`critério ${key} não existe`)
  return c
}
const daysAgo = (days: number) => new Date(NOW.getTime() - days * 86_400_000).toISOString()
const base = (): GbpSnapshot => goodProfile(NOW)

type Case = { label: string; expected: CriterionStatus; mutate: (s: GbpSnapshot) => void }

// Para cada critério: pelo menos 100%, 0% e, quando a regra tem faixa intermediária, 50%.
const MATRIX: Record<string, Case[]> = {
  business_name: [
    { label: 'nome preenchido', expected: 100, mutate: () => {} },
    { label: 'nome vazio', expected: 0, mutate: (s) => { s.profile.title = null } },
    { label: 'nome com 99 caracteres', expected: 0, mutate: (s) => { s.profile.title = 'a'.repeat(99) } },
  ],
  description: [
    { label: '300 caracteres', expected: 100, mutate: () => {} },
    { label: '120 caracteres', expected: 50, mutate: (s) => { s.profile.description = 'a'.repeat(120) } },
    { label: '20 caracteres', expected: 0, mutate: (s) => { s.profile.description = 'a'.repeat(20) } },
  ],
  phone: [
    { label: 'telefone preenchido', expected: 100, mutate: () => {} },
    { label: 'sem telefone', expected: 0, mutate: (s) => { s.profile.phone = null } },
  ],
  website: [
    { label: 'site preenchido', expected: 100, mutate: () => {} },
    { label: 'sem site', expected: 0, mutate: (s) => { s.profile.website = null } },
  ],
  regular_hours: [
    { label: 'horário definido', expected: 100, mutate: () => {} },
    { label: 'horário não definido', expected: 0, mutate: (s) => { s.profile.regularHoursDays = 0 } },
  ],
  special_hours: [
    { label: 'horário especial do ano corrente', expected: 100, mutate: () => {} },
    { label: 'só horário de anos passados', expected: 0, mutate: (s) => { s.profile.specialHoursYears = [2024] } },
    { label: 'nenhum horário especial', expected: 0, mutate: (s) => { s.profile.specialHoursYears = [] } },
  ],
  opening_date: [
    { label: 'data preenchida', expected: 100, mutate: () => {} },
    { label: 'data vazia', expected: 0, mutate: (s) => { s.profile.openingDate = null } },
  ],
  logo: [
    { label: 'logo existe', expected: 100, mutate: () => {} },
    { label: 'sem logo', expected: 0, mutate: (s) => { s.media.logo = 0 } },
  ],
  cover: [
    { label: 'capa existe', expected: 100, mutate: () => {} },
    { label: 'sem capa', expected: 0, mutate: (s) => { s.media.cover = 0 } },
  ],
  media_total: [
    { label: '25 mídias', expected: 100, mutate: () => {} },
    { label: '5 mídias', expected: 50, mutate: (s) => { s.media.total = 5 } },
    { label: '2 mídias', expected: 0, mutate: (s) => { s.media.total = 2 } },
  ],
  media_owner: [
    { label: '12 do proprietário', expected: 100, mutate: () => {} },
    { label: '4 do proprietário', expected: 50, mutate: (s) => { s.media.owner = 4 } },
    { label: '2 do proprietário', expected: 0, mutate: (s) => { s.media.owner = 2 } },
  ],
  media_customers: [
    { label: '5 de clientes', expected: 100, mutate: () => {} },
    { label: '1 de cliente', expected: 50, mutate: (s) => { s.media.customers = 1 } },
    { label: 'nenhuma de cliente', expected: 0, mutate: (s) => { s.media.customers = 0 } },
  ],
  videos: [
    { label: '4 vídeos', expected: 100, mutate: () => {} },
    { label: '1 vídeo', expected: 50, mutate: (s) => { s.media.videos = 1 } },
    { label: 'nenhum vídeo', expected: 0, mutate: (s) => { s.media.videos = 0 } },
  ],
  last_owner_media: [
    { label: 'mídia há 5 dias', expected: 100, mutate: (s) => { s.media.lastOwnerMediaAt = daysAgo(5) } },
    { label: 'mídia há 45 dias', expected: 50, mutate: (s) => { s.media.lastOwnerMediaAt = daysAgo(45) } },
    { label: 'mídia há 90 dias', expected: 0, mutate: (s) => { s.media.lastOwnerMediaAt = daysAgo(90) } },
    { label: 'nenhuma mídia', expected: 0, mutate: (s) => { s.media.lastOwnerMediaAt = null } },
  ],
  last_post: [
    { label: 'post há 3 dias', expected: 100, mutate: (s) => { s.posts.lastPostAt = daysAgo(3) } },
    { label: 'post há 50 dias', expected: 50, mutate: (s) => { s.posts.lastPostAt = daysAgo(50) } },
    { label: 'nenhum post', expected: 0, mutate: (s) => { s.posts.lastPostAt = null } },
  ],
  reviews_count: [
    { label: '120 avaliações', expected: 100, mutate: () => {} },
    { label: '10 avaliações', expected: 50, mutate: (s) => { s.reviews.total = 10 } },
    { label: '2 avaliações', expected: 0, mutate: (s) => { s.reviews.total = 2 } },
  ],
  reviews_average: [
    { label: 'média 4,8', expected: 100, mutate: () => {} },
    { label: 'média 4,2', expected: 50, mutate: (s) => { s.reviews.average = 4.2 } },
    { label: 'média 3,9', expected: 0, mutate: (s) => { s.reviews.average = 3.9 } },
  ],
  reviews_with_comment: [
    { label: '100 de 120 com comentário', expected: 100, mutate: (s) => { s.reviews.withComment = 100 } },
    { label: '60 de 120 com comentário', expected: 50, mutate: (s) => { s.reviews.withComment = 60 } },
    { label: '30 de 120 com comentário', expected: 0, mutate: (s) => { s.reviews.withComment = 30 } },
  ],
  reviews_replied: [
    { label: '110 de 120 respondidas', expected: 100, mutate: () => {} },
    { label: '70 de 120 respondidas', expected: 50, mutate: (s) => { s.reviews.replied = 70 } },
    { label: '40 de 120 respondidas', expected: 0, mutate: (s) => { s.reviews.replied = 40 } },
  ],
  services: [
    { label: 'serviços cadastrados', expected: 100, mutate: () => {} },
    { label: 'nenhum serviço', expected: 0, mutate: (s) => { s.profile.servicesCount = 0 } },
  ],
  reviews_trend: [
    { label: 'média recente igual ou maior', expected: 100, mutate: () => {} },
    { label: 'queda de 0,15', expected: 50, mutate: (s) => { s.reviews.recent90 = { count: 40, average: 4.4 }; s.reviews.previous90 = { count: 40, average: 4.55 } } },
    { label: 'queda de 0,5', expected: 0, mutate: (s) => { s.reviews.recent90 = { count: 40, average: 4.0 }; s.reviews.previous90 = { count: 40, average: 4.5 } } },
    { label: 'menos de 5 avaliações num período', expected: 50, mutate: (s) => { s.reviews.recent90 = { count: 3, average: 4.0 } } },
  ],
}

describe('matriz de critérios: cada caso dá o status esperado', () => {
  for (const [key, cases] of Object.entries(MATRIX)) {
    describe(key, () => {
      for (const c of cases) {
        it(`${c.label} → ${c.expected}%`, () => {
          const s = base()
          c.mutate(s)
          const r = evaluateCriterion(criterion(key), s, { now: NOW })
          expect(r.status).toBe(c.expected)
        })
      }
    })
  }

  it('cobre os 20 critérios da configuração', () => {
    const keys = (config.criteria as CriterionConfig[]).map((c) => c.key).sort()
    expect(Object.keys(MATRIX).sort()).toEqual(keys)
  })
})

describe('regras de borda da especificação', () => {
  it('sem avaliações, comentário e resposta ficam em 50%', () => {
    const s = base()
    s.reviews = { ...s.reviews, total: 0, average: null, withComment: 0, replied: 0, recent90: { count: 0, average: null }, previous90: { count: 0, average: null } }
    expect(evaluateCriterion(criterion('reviews_with_comment'), s, { now: NOW }).status).toBe(50)
    expect(evaluateCriterion(criterion('reviews_replied'), s, { now: NOW }).status).toBe(50)
  })

  it('restaurante precisa de 20 fotos para 100%, sem o caso food vale o padrão', () => {
    const s = base()
    s.media.total = 15
    expect(evaluateCriterion(criterion('media_total'), s, { now: NOW }).status).toBe(100)
    expect(evaluateCriterion(criterion("media_total"), s, { now: NOW, niche: "food" }).status).toBe(50)
  })

  it('restaurante precisa de postagem a cada 15 dias', () => {
    const s = base()
    s.posts.lastPostAt = daysAgo(20)
    expect(evaluateCriterion(criterion('last_post'), s, { now: NOW, niche: 'food' }).status).toBe(50)
    expect(evaluateCriterion(criterion('last_post'), s, { now: NOW }).status).toBe(100)
  })
})
