import type { PublicPlace, PublicPlacesProvider, PublicSearchOptions } from './types'

// Provedor de desenvolvimento: dados fictícios e determinísticos, sem chamadas de rede.
const SAMPLE: PublicPlace[] = [
  {
    placeId: 'mock-place-padaria-central',
    name: 'Padaria Central',
    address: 'Rua das Flores, 100 - Centro, Itajubá - MG',
    rating: 4.7,
    reviewCount: 412,
    primaryType: 'bakery',
    types: ['bakery', 'cafe', 'food'],
    website: 'https://padariacentral.example',
    phone: '(35) 3600-0001',
    photoCount: 38,
    reviews: [
      { authorName: 'Ana', rating: 5, text: 'Pão quentinho e atendimento ótimo.', publishTime: '2026-09-20T12:00:00Z' },
      { authorName: 'Rui', rating: 3, text: 'Demorou um pouco no caixa.', publishTime: '2026-09-02T12:00:00Z' },
    ],
  },
  {
    placeId: 'mock-place-padaria-do-bairro',
    name: 'Padaria do Bairro',
    address: 'Av. Brasil, 2000 - Itajubá - MG',
    rating: 4.3,
    reviewCount: 148,
    primaryType: 'bakery',
    types: ['bakery', 'food'],
    website: null,
    phone: null,
    photoCount: 9,
    reviews: [],
  },
]

export function createMockPlacesProvider(): PublicPlacesProvider {
  return {
    name: 'mock',
    async searchText(query: string, options: PublicSearchOptions = {}) {
      const q = query.trim().toLowerCase()
      const limit = Math.min(20, options.limit ?? 20)
      if (!q) return []
      return SAMPLE.filter((p) => p.name.toLowerCase().includes(q) || (p.primaryType ?? '').includes(q)).slice(0, limit)
    },
    async getPlace(placeId: string) {
      return SAMPLE.find((p) => p.placeId === placeId) ?? null
    },
  }
}
