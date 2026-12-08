import type { GbpSnapshot } from './types'
import { goodProfile, mediumProfile, weakProfile } from './fixtures'

// Fonte dos dados de um perfil. O real chama a API do Google; o mock devolve dados falsos.
export interface GbpProviderLocation {
  name: string
  title: string
}

export interface GbpProvider {
  readonly name: 'mock' | 'google'
  listLocations(): Promise<GbpProviderLocation[]>
  collectSnapshot(locationName: string, now: Date): Promise<GbpSnapshot>
}

const MOCK_LOCATIONS: { name: string; title: string; build: (ref: Date) => GbpSnapshot }[] = [
  { name: 'locations/mock-good', title: 'Padaria Exemplo', build: goodProfile },
  { name: 'locations/mock-medium', title: 'Oficina do Carlos', build: mediumProfile },
  { name: 'locations/mock-weak', title: 'Loja Nova', build: weakProfile },
]

export function createMockGbpProvider(): GbpProvider {
  return {
    name: 'mock',
    async listLocations() {
      return MOCK_LOCATIONS.map(({ name, title }) => ({ name, title }))
    },
    async collectSnapshot(locationName, now) {
      const found = MOCK_LOCATIONS.find((l) => l.name === locationName)
      if (!found) throw new Error(`Local não encontrado no modo mock: ${locationName}`)
      return found.build(now)
    },
  }
}

// Escolhe o provedor pela variável GBP_PROVIDER. Sem valor, usa o mock.
export function providerFromEnv(value: string | undefined): GbpProvider {
  const mode = (value ?? 'mock').trim().toLowerCase()
  if (mode === 'mock') return createMockGbpProvider()
  throw new Error(`GBP_PROVIDER inválido: ${mode}. Use mock ou google.`)
}
