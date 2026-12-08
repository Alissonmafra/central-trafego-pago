import type { GbpSnapshot } from './types'

// Dados falsos realistas para o modo mock: um perfil bom, um médio e um fraco.
// Datas são relativas a `referenceDate` para que os testes não envelheçam.

function daysAgo(ref: Date, days: number): string {
  return new Date(ref.getTime() - days * 24 * 60 * 60 * 1000).toISOString()
}

function text(length: number): string {
  return 'Atendimento de qualidade. '.repeat(Math.ceil(length / 26)).slice(0, length)
}

export function goodProfile(ref: Date): GbpSnapshot {
  return {
    collectedAt: ref.toISOString(),
    profile: {
      title: 'Padaria Exemplo',
      description: text(300),
      phone: '(35) 3000-0000',
      website: 'https://padariaexemplo.com.br',
      regularHoursDays: 7,
      specialHoursYears: [ref.getUTCFullYear()],
      openingDate: '2015-03-10',
      servicesCount: 3,
      primaryCategory: 'Padaria',
    },
    media: { total: 25, owner: 12, customers: 5, videos: 4, logo: 1, cover: 1, lastOwnerMediaAt: daysAgo(ref, 5) },
    posts: { lastPostAt: daysAgo(ref, 3) },
    reviews: {
      total: 120,
      average: 4.8,
      withComment: 100,
      replied: 110,
      recent90: { count: 40, average: 4.8 },
      previous90: { count: 40, average: 4.7 },
    },
  }
}

export function mediumProfile(ref: Date): GbpSnapshot {
  return {
    collectedAt: ref.toISOString(),
    profile: {
      title: 'Oficina do Carlos',
      description: text(120),
      phone: '(35) 3111-2222',
      website: 'https://oficinadocarlos.com.br',
      regularHoursDays: 5,
      specialHoursYears: [ref.getUTCFullYear()],
      openingDate: null,
      servicesCount: 1,
      primaryCategory: 'Oficina mecânica',
    },
    media: { total: 6, owner: 4, customers: 1, videos: 1, logo: 1, cover: 1, lastOwnerMediaAt: daysAgo(ref, 45) },
    posts: { lastPostAt: daysAgo(ref, 50) },
    reviews: {
      total: 15,
      average: 4.2,
      withComment: 8,
      replied: 10,
      recent90: { count: 6, average: 4.1 },
      previous90: { count: 6, average: 4.3 },
    },
  }
}

export function weakProfile(ref: Date): GbpSnapshot {
  return {
    collectedAt: ref.toISOString(),
    profile: {
      title: null,
      description: 'Loja nova.',
      phone: null,
      website: null,
      regularHoursDays: 0,
      specialHoursYears: [],
      openingDate: null,
      servicesCount: 0,
      primaryCategory: null,
    },
    media: { total: 0, owner: 0, customers: 0, videos: 0, logo: 0, cover: 0, lastOwnerMediaAt: null },
    posts: { lastPostAt: null },
    reviews: {
      total: 0,
      average: null,
      withComment: 0,
      replied: 0,
      recent90: { count: 0, average: null },
      previous90: { count: 0, average: null },
    },
  }
}
