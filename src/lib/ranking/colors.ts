// Cor pela posição no ranking: verde top 3, amarelo top 10, laranja depois do 10º, vermelho fora do ranking.
export function rankColor(rank: number | null): string {
  if (rank == null) return '#ef4444'
  if (rank <= 3) return '#10b981'
  if (rank <= 10) return '#f59e0b'
  return '#f97316'
}
