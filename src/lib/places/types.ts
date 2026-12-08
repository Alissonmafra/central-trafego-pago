// Dados públicos de um local, vindos da Places API (New) ou do provedor mock.
// Só contém o que a API pública expõe: não há Local Guides, selo de verificado
// nem estatísticas internas do perfil.
export interface PublicPlaceReview {
  authorName: string | null
  rating: number | null
  text: string | null
  publishTime: string | null
}

export interface PublicPlace {
  placeId: string
  name: string
  address: string | null
  rating: number | null
  reviewCount: number | null
  primaryType: string | null
  types: string[]
  website: string | null
  phone: string | null
  photoCount: number
  reviews: PublicPlaceReview[]
}

export interface PublicSearchOptions {
  // A Places Text Search devolve no máximo 20 resultados por consulta.
  limit?: number
}

export interface PublicPlacesProvider {
  readonly name: 'mock' | 'places-new'
  searchText(query: string, options?: PublicSearchOptions): Promise<PublicPlace[]>
  getPlace(placeId: string): Promise<PublicPlace | null>
}
