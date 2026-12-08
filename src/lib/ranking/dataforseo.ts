// Montagem e leitura do Google Maps SERP do DataForSEO (endpoint live/advanced).
// Uso apenas no servidor (workflow do n8n): a credencial nunca vai para o navegador.
import type { GridPoint } from './types'

export interface MapsSerpRequestInput {
  keyword: string
  point: GridPoint
  depth?: number
  languageCode?: string
}

// Formato exigido pela API: "latitude,longitude,zoom", com até 7 casas decimais.
export function buildMapsSerpRequest({ keyword, point, depth = 20, languageCode = 'pt' }: MapsSerpRequestInput) {
  if (!keyword.trim()) throw new Error('keyword vazia')
  if (depth < 1 || depth > 700) throw new Error('depth precisa estar entre 1 e 700')
  const coordinate = `${point.lat.toFixed(7)},${point.lng.toFixed(7)},14z`
  return [{ keyword: keyword.trim(), location_coordinate: coordinate, language_code: languageCode, depth }]
}

export interface MapsSerpItem {
  type?: string
  rank_absolute?: number
  place_id?: string
  title?: string
}

export interface MapsSerpResponse {
  status_code?: number
  status_message?: string
  tasks?: { status_code?: number; status_message?: string; result?: { items?: MapsSerpItem[] }[] }[]
}

// Posição orgânica do negócio na busca. null quando não aparece nos resultados consultados.
// Itens pagos (maps_paid_item) não contam para a posição orgânica.
export function parseMapsSerpRank(response: MapsSerpResponse, targetPlaceId: string): number | null {
  const task = response.tasks?.[0]
  if (!task) throw new Error('resposta sem tasks')
  if (task.status_code !== 20000) throw new Error(`DataForSEO: ${task.status_code} ${task.status_message ?? ''}`.trim())
  const items = task.result?.[0]?.items ?? []
  const hit = items.find((i) => i.type === 'maps_search' && i.place_id === targetPlaceId)
  return hit?.rank_absolute ?? null
}
