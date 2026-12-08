import { describe, expect, it } from 'vitest'
import { ptText } from './text'

describe('ptText', () => {
  it('fica só com a versão em português quando há tradução', () => {
    expect(ptText('Otimo atendimento (Translated by Google) Excellent service')).toBe('Otimo atendimento')
  })

  it('mantém o texto quando não há tradução', () => {
    expect(ptText('Muito bom')).toBe('Muito bom')
  })

  it('devolve nulo para vazio ou só marcador', () => {
    expect(ptText(null)).toBeNull()
    expect(ptText('  ')).toBeNull()
    expect(ptText('(Translated by Google) Excellent')).toBeNull()
  })
})
