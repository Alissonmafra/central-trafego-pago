// Filtros avançados compartilhados por Explorar Negócios e Buscar Leads (doc 25, §5-6).
import type { BusinessExplorationItemRow } from '@/lib/api'
import { isServiceAreaBusiness } from './lead-quality'

export type TriState = 'any' | 'yes' | 'no'

export interface BusinessFilters {
  phone: TriState
  website: TriState
  verified: TriState
  additionalCategories: TriState
  sab: 'any' | 'only' | 'hide'
  ratingMin: number | null
  ratingMax: number | null
  reviewsMin: number | null
  reviewsMax: number | null
}

export const EMPTY_FILTERS: BusinessFilters = {
  phone: 'any', website: 'any', verified: 'any', additionalCategories: 'any', sab: 'any',
  ratingMin: null, ratingMax: null, reviewsMin: null, reviewsMax: null,
}

function matchesTri(value: boolean, state: TriState) {
  if (state === 'any') return true
  return state === 'yes' ? value : !value
}

export function applyBusinessFilters(items: BusinessExplorationItemRow[], f: BusinessFilters): BusinessExplorationItemRow[] {
  return items.filter((i) => {
    if (!matchesTri(!!i.phone, f.phone)) return false
    if (!matchesTri(!!i.website, f.website)) return false
    if (!matchesTri(!!i.verified, f.verified)) return false
    if (!matchesTri(i.additional_categories.length > 0, f.additionalCategories)) return false
    const sab = isServiceAreaBusiness(i)
    if (f.sab === 'only' && !sab) return false
    if (f.sab === 'hide' && sab) return false
    if (f.ratingMin != null && (i.rating == null || i.rating < f.ratingMin)) return false
    if (f.ratingMax != null && (i.rating == null || i.rating > f.ratingMax)) return false
    if (f.reviewsMin != null && (i.review_count == null || i.review_count < f.reviewsMin)) return false
    if (f.reviewsMax != null && (i.review_count == null || i.review_count > f.reviewsMax)) return false
    return true
  })
}
