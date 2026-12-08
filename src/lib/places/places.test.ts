import { describe, expect, it } from 'vitest'
import { mapPlacesNewPlace, PLACES_FIELD_MASK } from './places-new'
import { createMockPlacesProvider } from './mock'

describe('mapPlacesNewPlace', () => {
  it('converte um item completo da Places API', () => {
    const p = mapPlacesNewPlace({
      id: 'ChIJabc',
      displayName: { text: ' Padaria X ' },
      formattedAddress: 'Rua A, 1',
      rating: 4.5,
      userRatingCount: 80,
      primaryType: 'bakery',
      types: ['bakery', 42],
      websiteUri: 'https://x.example',
      nationalPhoneNumber: '(35) 3600-0000',
      photos: [{}, {}, {}],
      reviews: [{ rating: 5, text: { text: 'Ótimo' }, authorAttribution: { displayName: 'Ana' }, publishTime: '2026-01-01T00:00:00Z' }],
    })
    expect(p).toEqual({
      placeId: 'ChIJabc',
      name: 'Padaria X',
      address: 'Rua A, 1',
      rating: 4.5,
      reviewCount: 80,
      primaryType: 'bakery',
      types: ['bakery'],
      website: 'https://x.example',
      phone: '(35) 3600-0000',
      photoCount: 3,
      reviews: [{ authorName: 'Ana', rating: 5, text: 'Ótimo', publishTime: '2026-01-01T00:00:00Z' }],
    })
  })

  it('descarta item sem id ou nome', () => {
    expect(mapPlacesNewPlace({ displayName: { text: 'Sem id' } })).toBeNull()
    expect(mapPlacesNewPlace({ id: 'x', displayName: { text: '   ' } })).toBeNull()
  })

  it('trata campos ausentes como null/zero', () => {
    const p = mapPlacesNewPlace({ id: 'x', displayName: { text: 'Mínimo' } })
    expect(p).toMatchObject({ rating: null, reviewCount: null, website: null, photoCount: 0, reviews: [], types: [] })
  })

  it('FieldMask não pede campos de Local Guides nem de verificação', () => {
    expect(PLACES_FIELD_MASK).not.toMatch(/verified|localGuide|Guide/i)
  })
})

describe('createMockPlacesProvider', () => {
  const provider = createMockPlacesProvider()

  it('busca por nome e respeita o limite', async () => {
    const found = await provider.searchText('padaria', { limit: 1 })
    expect(found).toHaveLength(1)
  })

  it('busca vazia não retorna nada', async () => {
    expect(await provider.searchText('   ')).toEqual([])
  })

  it('getPlace devolve null para id desconhecido', async () => {
    expect(await provider.getPlace('nao-existe')).toBeNull()
  })
})
