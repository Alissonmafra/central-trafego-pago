import { getToken } from '@/lib/auth'
import type { LocalRankingProvider, LocalResult, LocalSearchInput } from '@/lib/ranking/local-processor'

const SERP_URL = 'https://nnwb.example.com/webhook/gbpRankingSerp01/webhook/gbp-ranking-serp'

interface SerpResponse {
  results: (Omit<LocalResult, 'position'> & { position: number | null })[]
  error?: string
}

export function createDataForSeoLocalProvider(): LocalRankingProvider {
  return {
    name: 'dataforseo',
    async searchLocal({ keyword, lat, lng, zoom }: LocalSearchInput) {
      const token = getToken()
      const res = await fetch(SERP_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ keyword, lat, lng, zoom }),
      })
      if (!res.ok) throw new Error(`Falha na consulta de ranking (${res.status})`)
      const data = (await res.json()) as SerpResponse
      if (data.error) throw new Error(data.error)
      return data.results
        .filter((r): r is LocalResult => r.position != null)
        .map((r) => ({ ...r, lat: r.lat ?? lat, lng: r.lng ?? lng }))
    },
  }
}
