import type { RankCheckInput, RankCheckResult, RankingProvider } from './types'

// Provedor de desenvolvimento: quanto mais longe do centro, pior a posição. Sem rede, sem custo.
export function createMockRankingProvider(center: { lat: number; lng: number }): RankingProvider {
  return {
    name: 'mock',
    async checkPoint({ point }: RankCheckInput): Promise<RankCheckResult> {
      const dLat = point.lat - center.lat
      const dLng = point.lng - center.lng
      const distance = Math.sqrt(dLat * dLat + dLng * dLng) * 111
      const rank = distance < 0.5 ? 1 : distance < 1.5 ? 3 : distance < 3 ? 8 : distance < 5 ? 15 : null
      return { point, rank }
    },
  }
}
