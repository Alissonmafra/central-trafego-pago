import { describe, expect, it } from 'vitest'
import { bandFromScore } from './bands'

describe('bandFromScore', () => {
  it('80 já é Bom (limite inclusivo, igual ao texto da própria tela: "a partir de 80 bom")', () => {
    expect(bandFromScore(80)).toBe('good')
    expect(bandFromScore(79)).toBe('fair')
  })
  it('60 já é Razoável', () => {
    expect(bandFromScore(60)).toBe('fair')
    expect(bandFromScore(59)).toBe('weak')
  })
})
