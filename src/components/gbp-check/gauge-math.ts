// Ângulo da agulha do velocímetro, em graus: nota 0 aponta para a esquerda (-180°), nota 100 para a direita (0°).
export function gaugeAngle(score: number): number {
  const clamped = Math.max(0, Math.min(100, score))
  return -180 + (clamped / 100) * 180
}
