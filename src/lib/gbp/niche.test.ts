import { describe, expect, it } from 'vitest'
import { nicheFor } from './niche'

describe('nicheFor', () => {
  it('reconhece restaurantes, padarias e bares como food', () => {
    expect(nicheFor('Padaria')).toBe('food')
    expect(nicheFor('Restaurante italiano')).toBe('food')
    expect(nicheFor('Restaurant')).toBe('food')
    expect(nicheFor('Cafeteria')).toBe('food')
    expect(nicheFor('Fábrica de cerveja')).toBe('food')
    expect(nicheFor('Quiosque')).toBe('food')
  })

  it('reconhece lojas como retail', () => {
    expect(nicheFor('Ótica')).toBe('retail')
    expect(nicheFor('Loja de calçado')).toBe('retail')
    expect(nicheFor('Clothing store')).toBe('retail')
    expect(nicheFor('Joalheria')).toBe('retail')
  })

  it('prestadores de serviço não têm nicho', () => {
    expect(nicheFor('Lava Jato')).toBeUndefined()
    expect(nicheFor('Escritório de contabilidade')).toBeUndefined()
    expect(nicheFor('Imobiliária')).toBeUndefined()
    expect(nicheFor('Médico')).toBeUndefined()
    expect(nicheFor(null)).toBeUndefined()
  })
})
