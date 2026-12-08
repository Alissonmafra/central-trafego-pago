import { describe, expect, it } from 'vitest'
import { GBP_IMAGE_MAX_BYTES, validateGbpImage } from './uploads'

describe('validateGbpImage', () => {
  it('aceita JPEG dentro do limite', () => {
    expect(validateGbpImage({ type: 'image/jpeg', size: 1000 })).toBeNull()
  })

  it('recusa PNG, WebP e outros formatos', () => {
    expect(validateGbpImage({ type: 'image/gif', size: 1000 })).toMatch(/JPEG/)
    expect(validateGbpImage({ type: 'application/pdf', size: 1000 })).toMatch(/JPEG/)
  })

  it('recusa arquivo acima de 5 MB e arquivo vazio', () => {
    expect(validateGbpImage({ type: 'image/jpeg', size: GBP_IMAGE_MAX_BYTES + 1 })).toMatch(/5 MB/)
    expect(validateGbpImage({ type: 'image/jpeg', size: 0 })).toMatch(/vazio/)
  })
})
