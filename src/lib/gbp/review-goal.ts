// Quantas avaliações de 5 estrelas faltam para a média chegar à meta.
// Cada nova avaliação de 5 estrelas puxa a média para cima e aumenta o total.
export type ReviewGoalResult =
  | { kind: 'reached' }
  | { kind: 'impossible' }
  | { kind: 'needed'; count: number }
  | { kind: 'no-reviews' }

export function fiveStarsNeeded(currentAverage: number | null, currentTotal: number, target: number): ReviewGoalResult {
  if (currentAverage === null || currentTotal <= 0) return { kind: 'no-reviews' }
  if (currentAverage >= target) return { kind: 'reached' }
  if (target >= 5) return { kind: 'impossible' }
  // (média * total + 5 * n) / (total + n) >= meta  =>  n >= total * (meta - média) / (5 - meta)
  const count = Math.ceil((currentTotal * (target - currentAverage)) / (5 - target))
  return { kind: 'needed', count }
}
