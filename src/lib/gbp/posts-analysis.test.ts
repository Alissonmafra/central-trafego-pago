import { describe, expect, it } from 'vitest'
import { analyzePosts } from './posts-analysis'

const NOW = new Date('2026-10-04T12:00:00Z')
const P = (days: number, extra: Partial<Parameters<typeof analyzePosts>[0][number]> = {}) => ({
  create_time: new Date(NOW.getTime() - days * 86_400_000).toISOString(),
  topic_type: 'STANDARD',
  summary: 'uma duas tres',
  media_url: null,
  cta_type: null,
  ...extra,
})

describe('analyzePosts', () => {
  it('conta postagens, mídia e CTA', () => {
    const a = analyzePosts([P(3, { media_url: 'x' }), P(10, { cta_type: 'CALL' }), P(20, { cta_type: 'NONE' })], NOW)
    expect(a.count).toBe(3)
    expect(a.withMedia).toBe(1)
    expect(a.withMediaPct).toBeCloseTo(33.3, 1)
    expect(a.withCta).toBe(1)
  })

  it('calcula dias desde a última postagem e frequência semanal', () => {
    const a = analyzePosts([P(3), P(10), P(17), P(24)], NOW)
    expect(a.daysSinceLast).toBe(3)
    expect(a.perWeek).toBeCloseTo(1, 0)
  })

  it('média de palavras e caracteres ignora textos vazios', () => {
    const a = analyzePosts([P(1, { summary: 'a b c' }), P(2, { summary: '' }), P(3, { summary: 'a b' })], NOW)
    expect(a.avgWords).toBe(2.5)
  })

  it('separa por tipo, com STANDARD como padrão', () => {
    const a = analyzePosts([P(1, { topic_type: 'OFFER' }), P(2, { topic_type: null }), P(3, { topic_type: 'EVENT' })], NOW)
    expect(a.byType).toEqual({ OFFER: 1, STANDARD: 1, EVENT: 1 })
  })

  it('sem postagens não quebra', () => {
    const a = analyzePosts([], NOW)
    expect(a).toMatchObject({ count: 0, withMediaPct: null, avgWords: null, perWeek: null, daysSinceLast: null, lastAt: null })
  })
})
