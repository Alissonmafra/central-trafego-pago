import { describe, expect, it } from 'vitest'
import config from './criteria.config.json'
import { evaluateAll, PUBLIC_UNAVAILABLE_KEYS } from './rules'
import { overallScore } from './score'
import type { CriteriaConfigFile, GbpSnapshot } from './types'

const snapshot: GbpSnapshot = {
  collectedAt: new Date(2026, 9, 4).toISOString(),
  publicOnly: true,
  profile: {
    title: 'Hotel Exemplo',
    description: 'Apart hotel no centro de Cidade Exemplo com quartos mobiliados e café da manhã incluso para hóspedes.',
    phone: '+55 35 3821-0000',
    website: 'https://example.com',
    regularHoursDays: 7,
    specialHoursYears: [],
    openingDate: null,
    servicesCount: 0,
    primaryCategory: 'Hotel',
  },
  media: { total: 10, owner: 0, customers: 0, videos: 0, logo: 0, cover: 0, lastOwnerMediaAt: null },
  posts: { lastPostAt: null },
  reviews: {
    total: 350,
    average: 4.6,
    withComment: 0,
    replied: 0,
    recent90: { count: 0, average: null },
    previous90: { count: 0, average: null },
  },
}

describe('perfil público', () => {
  it('deixa de fora os critérios que o Google não expõe', () => {
    const results = evaluateAll(config as CriteriaConfigFile, snapshot, { now: new Date(2026, 9, 4) })
    const keys = results.map((r) => r.key)
    expect(keys.some((k) => PUBLIC_UNAVAILABLE_KEYS.has(k))).toBe(false)
    expect(keys).toContain('reviews_count')
    expect(keys).toContain('business_name')
  })

  it('mantém todos os critérios quando o snapshot não é público', () => {
    const results = evaluateAll(config as CriteriaConfigFile, { ...snapshot, publicOnly: false }, { now: new Date(2026, 9, 4) })
    expect(results.length).toBe((config as CriteriaConfigFile).criteria.length)
  })

  it('calcula a nota só com os critérios públicos', () => {
    const results = evaluateAll(config as CriteriaConfigFile, snapshot, { now: new Date(2026, 9, 4) })
    const score = overallScore(results)
    expect(score).toBeGreaterThanOrEqual(0)
    expect(score).toBeLessThanOrEqual(100)
  })
})

describe('informações do negócio', () => {
  it('avalia logotipo, capa e total de fotos quando a consulta trouxe os dados', () => {
    const results = evaluateAll(config as CriteriaConfigFile, { ...snapshot, businessInfo: true }, { now: new Date(2026, 9, 4) })
    const keys = results.map((r) => r.key)
    expect(keys).toContain('logo')
    expect(keys).toContain('cover')
    expect(keys).toContain('media_total')
    expect(keys).not.toContain('media_owner')
  })
})

describe('amostra de avaliações', () => {
  it('avalia avaliações sem resposta e sem comentário quando há amostra', () => {
    const results = evaluateAll(config as CriteriaConfigFile, { ...snapshot, reviewSample: true }, { now: new Date(2026, 9, 4) })
    const keys = results.map((r) => r.key)
    expect(keys).toContain('reviews_replied')
    expect(keys).toContain('reviews_with_comment')
  })
})
