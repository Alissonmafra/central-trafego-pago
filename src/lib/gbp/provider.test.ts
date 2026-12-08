import { describe, expect, it } from 'vitest'
import { createMockGbpProvider, providerFromEnv } from './provider'

const NOW = new Date('2026-10-04T12:00:00Z')

describe('GbpProvider mock', () => {
  it('lista os três perfis de exemplo', async () => {
    const list = await createMockGbpProvider().listLocations()
    expect(list).toHaveLength(3)
  })

  it('devolve snapshot completo para cada perfil', async () => {
    const provider = createMockGbpProvider()
    const good = await provider.collectSnapshot('locations/mock-good', NOW)
    const weak = await provider.collectSnapshot('locations/mock-weak', NOW)
    expect(good.reviews.total).toBeGreaterThan(weak.reviews.total)
    expect(weak.profile.title).toBeNull()
  })

  it('local desconhecido dá erro claro', async () => {
    await expect(createMockGbpProvider().collectSnapshot('locations/nao-existe', NOW)).rejects.toThrow(/não encontrado/)
  })
})

describe('providerFromEnv', () => {
  it('usa mock quando a variável não está definida', () => {
    expect(providerFromEnv(undefined).name).toBe('mock')
  })

  it('aceita mock com maiúsculas e espaços', () => {
    expect(providerFromEnv(' MOCK ').name).toBe('mock')
  })

  it('recusa valor desconhecido', () => {
    expect(() => providerFromEnv('outro')).toThrow(/GBP_PROVIDER inválido/)
  })
})
