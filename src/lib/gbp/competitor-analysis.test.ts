import { describe, expect, it } from 'vitest'
import {
  attributeOpportunities,
  categoryCountLabel,
  completenessScore,
  radiusShortcuts,
  rankBarColor,
  ratingBand,
  ratingSealLabel,
  reviewCountBand,
  statsOf,
  type CompetitorItem,
  type RawCompetitorAttributes,
} from './competitor-analysis'

type AttrItem = { is_target: boolean; attributes: RawCompetitorAttributes | null }

const mk = (overrides: Partial<CompetitorItem> = {}): CompetitorItem => ({
  place_id: 'p1', name: 'X', rating: null, review_count: null, website: null, verified: null,
  photo_count: null, post_count: null, additional_categories: [], distance_km: null, is_target: false, ...overrides,
})

describe('completenessScore', () => {
  it('perfil vazio = 0', () => {
    expect(completenessScore(mk())).toBe(0)
  })
  it('perfil completo = 100 (1.000+ avaliações, nota 5, 10+ fotos, 8+ posts, site, verificado, 3+ categorias extras)', () => {
    const s = completenessScore(mk({ review_count: 1500, rating: 5, photo_count: 25, post_count: 10, website: 'x.com', verified: true, additional_categories: ['a', 'b', 'c'] }))
    expect(s).toBe(100)
  })
  it('limites de cada parcela isolada', () => {
    expect(completenessScore(mk({ review_count: 1000 }))).toBe(20) // min(1000/100,10)*2 = 20
    expect(completenessScore(mk({ review_count: 500 }))).toBe(10) // min(500/100,10)*2 = 10
    expect(completenessScore(mk({ rating: 5 }))).toBe(20) // (5/5)*20
    expect(completenessScore(mk({ rating: 2.5 }))).toBe(10)
    expect(completenessScore(mk({ photo_count: 20 }))).toBe(20) // min(20,20)
    expect(completenessScore(mk({ photo_count: 30 }))).toBe(20) // capped
    expect(completenessScore(mk({ post_count: 8 }))).toBe(15) // min(16,15)
    expect(completenessScore(mk({ website: 'x.com' }))).toBe(10)
    expect(completenessScore(mk({ verified: true }))).toBe(10)
    expect(completenessScore(mk({ additional_categories: ['a', 'b'] }))).toBe(4) // min(4,5)
    expect(completenessScore(mk({ additional_categories: ['a', 'b', 'c'] }))).toBe(5) // capped at 5
  })
})

describe('radiusShortcuts', () => {
  it('sem concorrentes até 2km: não mostra o atalho de 2km', () => {
    const s = radiusShortcuts([5, 8, 10])
    expect(s.find((x) => x.km === 2)).toBeUndefined()
  })
  it('com 2+ concorrentes até 2km: mostra o atalho', () => {
    const s = radiusShortcuts([1, 1.5, 5, 8])
    expect(s[0]).toEqual({ km: 2, count: 2, label: 'Até 2 km (2)' })
  })
  it('3 níveis calculados a partir da distância máxima, sem repetir e só com contagem > 0', () => {
    const s = radiusShortcuts([3, 6, 9]) // max=9 -> níveis 3,6,9
    const kms = s.map((x) => x.km)
    expect(kms).toEqual([3, 6, 9]) // sem duplicar
  })
  it('lista vazia não quebra', () => {
    expect(radiusShortcuts([])).toEqual([])
  })
})

describe('reviewCountBand', () => {
  it('bordas exatas: 50/51', () => {
    expect(reviewCountBand(50).label).toBe('Até 50')
    expect(reviewCountBand(51).label).toBe('51–100')
  })
  it('demais faixas', () => {
    expect(reviewCountBand(250).label).toBe('101–250')
    expect(reviewCountBand(251).label).toBe('251–500')
    expect(reviewCountBand(1000).label).toBe('501–1.000')
    expect(reviewCountBand(1001).label).toBe('1.001–2.000')
  })
})

describe('ratingBand', () => {
  it('bordas exatas: 2,9/3,0, 3,8/3,9, 4,2/4,3, 4,6/4,7', () => {
    expect(ratingBand(2.9).label).toBe('Ruim')
    expect(ratingBand(3.0).label).toBe('Alerta')
    expect(ratingBand(3.8).label).toBe('Alerta')
    expect(ratingBand(3.9).label).toBe('Atenção')
    expect(ratingBand(4.2).label).toBe('Atenção')
    expect(ratingBand(4.3).label).toBe('Confiável')
    expect(ratingBand(4.6).label).toBe('Confiável')
    expect(ratingBand(4.7).label).toBe('Excelente')
  })
})

describe('categoryCountLabel', () => {
  it('1 é "Somente principal", 7+ vira "7+"', () => {
    expect(categoryCountLabel(1)).toBe('Somente principal')
    expect(categoryCountLabel(0)).toBe('Somente principal')
    expect(categoryCountLabel(4)).toBe('4')
    expect(categoryCountLabel(7)).toBe('7+')
    expect(categoryCountLabel(9)).toBe('7+')
  })
})

describe('rankBarColor', () => {
  it('por quantidade: ≥60% verde, ≥30% laranja, abaixo vermelho', () => {
    expect(rankBarColor(60, 100, 'count')).toBe('#51CF66')
    expect(rankBarColor(30, 100, 'count')).toBe('#F97316')
    expect(rankBarColor(29, 100, 'count')).toBe('#D33D44')
  })
  it('por nota: ≥4,5 verde, ≥4,0 laranja, ≥3,5 amarelo, abaixo vermelho', () => {
    expect(rankBarColor(4.5, 5, 'rating')).toBe('#51CF66')
    expect(rankBarColor(4.0, 5, 'rating')).toBe('#F97316')
    expect(rankBarColor(3.5, 5, 'rating')).toBe('#FCC111')
    expect(rankBarColor(3.0, 5, 'rating')).toBe('#D33D44')
  })
})

describe('ratingSealLabel', () => {
  it('selos por nota', () => {
    expect(ratingSealLabel(4.5)).toBe('Excelente')
    expect(ratingSealLabel(4.0)).toBe('Bom')
    expect(ratingSealLabel(3.5)).toBe('Regular')
    expect(ratingSealLabel(3.0)).toBe('Atenção')
  })
})

describe('statsOf', () => {
  it('min/max/média/mediana', () => {
    expect(statsOf([1, 2, 3, 4])).toEqual({ min: 1, max: 4, mean: 2.5, median: 2.5 })
    expect(statsOf([5])).toEqual({ min: 5, max: 5, mean: 5, median: 5 })
    expect(statsOf([])).toEqual({ min: 0, max: 0, mean: 0, median: 0 })
  })
})

describe('attributeOpportunities', () => {
  it('"Oportunidade" quando o negócio não tem e ≥30% dos concorrentes têm', () => {
    const items: AttrItem[] = [
      { is_target: true, attributes: { available_attributes: {}, unavailable_attributes: { Público: ['Wi-Fi'] } } },
      { is_target: false, attributes: { available_attributes: { Público: ['Wi-Fi'] }, unavailable_attributes: {} } },
      { is_target: false, attributes: { available_attributes: { Público: ['Wi-Fi'] }, unavailable_attributes: {} } },
      { is_target: false, attributes: { available_attributes: {}, unavailable_attributes: { Público: ['Wi-Fi'] } } },
    ]
    const r = attributeOpportunities(items)
    const wifi = r.find((x) => x.name === 'Wi-Fi')!
    expect(wifi.percent).toBe(67) // 2 de 3 concorrentes
    expect(wifi.isOpportunity).toBe(true)
  })
  it('não marca oportunidade se o negócio já tem o atributo', () => {
    const items: AttrItem[] = [
      { is_target: true, attributes: { available_attributes: { Público: ['Wi-Fi'] } } },
      { is_target: false, attributes: { available_attributes: { Público: ['Wi-Fi'] } } },
    ]
    const r = attributeOpportunities(items)
    expect(r.find((x) => x.name === 'Wi-Fi')!.isOpportunity).toBe(false)
  })
  it('abaixo de 30% não é oportunidade', () => {
    const items: AttrItem[] = [
      { is_target: true, attributes: null },
      { is_target: false, attributes: { available_attributes: { Público: ['X'] } } },
      { is_target: false, attributes: { available_attributes: {}, unavailable_attributes: { Público: ['X'] } } },
      { is_target: false, attributes: { available_attributes: {}, unavailable_attributes: { Público: ['X'] } } },
      { is_target: false, attributes: { available_attributes: {}, unavailable_attributes: { Público: ['X'] } } },
    ]
    const r = attributeOpportunities(items)
    expect(r.find((x) => x.name === 'X')!.isOpportunity).toBe(false)
  })
  it('sem nenhum atributo, devolve lista vazia', () => {
    expect(attributeOpportunities([{ is_target: true, attributes: null }])).toEqual([])
  })
  // Formato real do DataForSEO: "unavailable_attributes" costuma vir null (não {}) — antes disso
  // quebrava a tela inteira (Object.entries(null) lança). Relatado pelo Admin 2026-10-29.
  it('não quebra quando unavailable_attributes vem null (formato real do DataForSEO)', () => {
    const items: AttrItem[] = [
      { is_target: true, attributes: { available_attributes: {}, unavailable_attributes: null } },
      { is_target: false, attributes: { available_attributes: { accessibility: ['has_wheelchair_accessible_entrance'] }, unavailable_attributes: null } },
    ]
    expect(() => attributeOpportunities(items)).not.toThrow()
    const r = attributeOpportunities(items)
    expect(r.find((x) => x.name === 'has_wheelchair_accessible_entrance')?.percent).toBe(100)
  })
})
