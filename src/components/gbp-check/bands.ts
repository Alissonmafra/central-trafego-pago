export type Band = 'weak' | 'fair' | 'good'

export const BAND_LABEL: Record<Band, string> = { weak: 'Fraco', fair: 'Razoável', good: 'Bom' }

export const BAND_TEXT: Record<Band, string> = {
  weak: 'text-red-600 dark:text-red-400',
  fair: 'text-amber-600 dark:text-amber-400',
  good: 'text-emerald-600 dark:text-emerald-400',
}

export const BAND_BG: Record<Band, string> = {
  weak: 'bg-red-500',
  fair: 'bg-amber-400',
  good: 'bg-emerald-500',
}

export const BAND_BORDER: Record<Band, string> = {
  weak: 'border-red-300 dark:border-red-800',
  fair: 'border-amber-300 dark:border-amber-800',
  good: 'border-emerald-300 dark:border-emerald-800',
}

export function bandFromScore(score: number): Band {
  if (score >= 80) return 'good'
  if (score >= 60) return 'fair'
  return 'weak'
}

export const STATUS_TEXT: Record<0 | 50 | 100, string> = {
  0: 'Fraco',
  50: 'Razoável',
  100: 'Bom',
}
