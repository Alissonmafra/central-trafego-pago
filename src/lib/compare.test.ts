import { describe, expect, it } from 'vitest'
import { compareNote, delta } from './compare'

describe('delta', () => {
  it('resultado subindo é bom e custo subindo é ruim', () => {
    expect(delta(120, 100, 'higherIsBetter')).toEqual({ text: '▲ 20%', tone: 'good' })
    expect(delta(12, 10, 'lowerIsBetter')).toEqual({ text: '▲ 20%', tone: 'bad' })
    expect(delta(9.5, 10, 'lowerIsBetter')).toEqual({ text: '▼ 5,0%', tone: 'good' })
    expect(delta(200, 100, 'neutral')).toEqual({ text: '▲ 100%', tone: 'neutral' })
  })
  it('sem base não inventa porcentagem', () => {
    expect(delta(10, 0, 'higherIsBetter')?.text).toBe('novo')
    expect(delta(0, 0, 'higherIsBetter')).toBeNull()
    expect(delta(null, 10, 'lowerIsBetter')).toBeNull()
    expect(delta(10, undefined, 'lowerIsBetter')).toBeNull()
  })
})

describe('compareNote', () => {
  it('avisa quando o período inclui hoje', () => {
    expect(compareNote({ start: '2026-11-18', end: '2026-11-24' }, '2026-11-25')).toContain('11/11/2026 a 17/11/2026')
    expect(compareNote({ start: '2026-11-18', end: '2026-11-24' }, '2026-11-25')).not.toContain('hoje')
    expect(compareNote({ start: '2026-11-25', end: '2026-11-25' }, '2026-11-25')).toContain('hoje')
  })
})
