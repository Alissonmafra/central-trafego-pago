import type { PublicPlace, PublicPlaceReview } from './types'

// Formato de resposta da Places API (New) usado pelo app. Só os campos pedidos no FieldMask.
export interface PlacesNewPlace {
  id?: string
  displayName?: { text?: string }
  formattedAddress?: string
  rating?: number
  userRatingCount?: number
  primaryType?: string
  types?: unknown[]
  websiteUri?: string
  nationalPhoneNumber?: string
  photos?: unknown[]
  reviews?: {
    rating?: number
    text?: { text?: string }
    authorAttribution?: { displayName?: string }
    publishTime?: string
  }[]
}

// Campos a pedir no header X-Goog-FieldMask. Mantém a chamada barata.
export const PLACES_FIELD_MASK = [
  'id',
  'displayName',
  'formattedAddress',
  'rating',
  'userRatingCount',
  'primaryType',
  'types',
  'websiteUri',
  'nationalPhoneNumber',
  'photos',
  'reviews',
].join(',')

const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() !== '' ? v.trim() : null)
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)

function mapReview(r: NonNullable<PlacesNewPlace['reviews']>[number]): PublicPlaceReview {
  return {
    authorName: str(r.authorAttribution?.displayName),
    rating: num(r.rating),
    text: str(r.text?.text),
    publishTime: str(r.publishTime),
  }
}

// Converte um item da Places API (New) para o formato interno. Sem rede; testável.
export function mapPlacesNewPlace(raw: PlacesNewPlace): PublicPlace | null {
  const placeId = str(raw.id)
  const name = str(raw.displayName?.text)
  if (!placeId || !name) return null
  return {
    placeId,
    name,
    address: str(raw.formattedAddress),
    rating: num(raw.rating),
    reviewCount: num(raw.userRatingCount),
    primaryType: str(raw.primaryType),
    types: Array.isArray(raw.types) ? raw.types.filter((t): t is string => typeof t === 'string') : [],
    website: str(raw.websiteUri),
    phone: str(raw.nationalPhoneNumber),
    photoCount: Array.isArray(raw.photos) ? raw.photos.length : 0,
    reviews: (raw.reviews ?? []).map(mapReview),
  }
}
