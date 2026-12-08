import { describe, expect, it } from 'vitest'
import { externalPostsOverview, type ExternalPost } from './external-posts'

const NOW = new Date(2026, 9, 17)
const post = (daysAgo: number, over: Partial<ExternalPost> = {}): ExternalPost => ({
  date: new Date(NOW.getTime() - daysAgo * 86_400_000).toISOString(),
  text: 'Confira nossa novidade desta semana com fotos novas',
  images: ['https://x/img.jpg'],
  author: 'Negócio',
  cta: null,
  type: null,
  ...over,
})

describe('perfil ativo (postagens semanais)', () => {
  it('fica muito ativo, com boa consistência', () => {
    const posts = [post(0), post(7), post(14), post(21), post(28)]
    const o = externalPostsOverview(posts, NOW)
    expect(o.status).toBe('muito_ativo')
    expect(o.daysSince).toBe(0)
    expect(o.consistency?.label).toBe('Muito consistente')
  })
})

describe('perfil irregular (lacunas grandes)', () => {
  it('fica inconsistente, mas sem apagar as postagens existentes', () => {
    const posts = [post(5), post(40), post(45), post(130)]
    const o = externalPostsOverview(posts, NOW)
    expect(o.total).toBe(4)
    expect(o.consistency?.gaps.length).toBeGreaterThan(0)
    expect(o.consistency!.score).toBeLessThan(60)
  })
})

describe('sem postagens', () => {
  it('fica inativo, sem média de intervalo e sem dividir por zero', () => {
    const o = externalPostsOverview([], NOW)
    expect(o.status).toBe('inativo')
    expect(o.total).toBe(0)
    expect(o.daysSince).toBeNull()
    expect(o.avgInterval).toBeNull()
    expect(o.consistency).toBeNull()
    expect(o.quality).toBe(0)
  })
})

describe('sem dados de tipo e de botão (o que o DataForSEO sempre devolve)', () => {
  it('não finge que há botão: tira o peso dele da qualidade e esconde o gráfico de tipos', () => {
    const posts = [post(0, { cta: null, type: null }), post(7, { cta: null, type: null })]
    const o = externalPostsOverview(posts, NOW)
    expect(o.hasCtaData).toBe(false)
    expect(o.hasTypeData).toBe(false)
    expect(o.ctas).toEqual({})
    // 100% texto, 100% mídia, sem botão => (40+30)/0.7 = 100
    expect(o.quality).toBe(100)
  })

  it('quando o botão vem, ele entra na nota com peso normal', () => {
    const posts = [post(0, { cta: { title: 'Saiba mais', url: 'https://x' } })]
    const o = externalPostsOverview(posts, NOW)
    expect(o.hasCtaData).toBe(true)
    expect(o.quality).toBe(100)
  })
})
