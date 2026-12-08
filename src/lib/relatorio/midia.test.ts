import { describe, expect, it } from 'vitest'
import { mediaOverview, type MediaRow } from './midia'

const NOW = new Date(2026, 9, 15)
const m = (create_time: string | null, over: Partial<MediaRow> = {}): MediaRow => ({ media_format: 'PHOTO', create_time, is_customer: false, category: 'EXTERIOR', thumbnail_url: null, source_url: null, ...over })

describe('visão geral de mídias', () => {
  it('mídias do proprietário e de clientes, com fotos e vídeos', () => {
    const rows = [m('2026-10-01'), m('2026-10-02', { media_format: 'VIDEO' }), m('2026-10-03', { is_customer: true }), m('2026-10-04', { is_customer: true, media_format: 'VIDEO' })]
    const o = mediaOverview(rows, NOW)
    expect(o.owner).toEqual({ photos: 1, videos: 1, total: 2, pct: 50 })
    expect(o.customers).toEqual({ photos: 1, videos: 1, total: 2, pct: 50 })
  })
  it('sem mídias: percentuais nulos, sem divisão por zero', () => {
    const o = mediaOverview([], NOW)
    expect(o.owner.pct).toBeNull()
    expect(o.customers.pct).toBeNull()
  })
  it('qualidade por resolução fica indisponível (o banco não guarda largura e altura)', () => {
    expect(mediaOverview([m('2026-10-01')], NOW).resolutionAvailable).toBe(false)
  })
})

describe('galerias', () => {
  it('12 mais recentes e 12 mais antigas', () => {
    const rows = Array.from({ length: 20 }, (_, i) => m(`2026-01-${String(i + 1).padStart(2, '0')}`))
    const o = mediaOverview(rows, NOW)
    expect(o.recent).toHaveLength(12)
    expect(o.oldest).toHaveLength(12)
    expect(o.recent[0].day!.getDate()).toBe(20)
    expect(o.oldest[0].day!.getDate()).toBe(1)
  })
  it('mídia sem data ou com data antes de 2010 fica de fora das galerias', () => {
    const o = mediaOverview([m(null), m('2005-05-05'), m('2026-10-01')], NOW)
    expect(o.recent).toHaveLength(1)
    expect(o.oldest).toHaveLength(1)
  })
})

describe('alertas e evolução', () => {
  it('alerta quando a última mídia do proprietário tem mais de 60 dias', () => {
    expect(mediaOverview([m('2026-08-01')], NOW).lastOwnerAlert).toBe(true)
    expect(mediaOverview([m('2026-10-01')], NOW).lastOwnerAlert).toBe(false)
  })
  it('foto de postagem recente conta como mídia nova do proprietário', () => {
    const o = mediaOverview([m('2026-06-01')], NOW, [{ create_time: '2026-10-01T12:00:00Z', media_url: 'https://x' }])
    expect(o.lastOwnerAlert).toBe(false)
    expect(o.lastOwnerSource).toBe('postagem')
    // postagem só de texto não conta
    expect(mediaOverview([m('2026-06-01')], NOW, [{ create_time: '2026-10-01T12:00:00Z', media_url: null }]).lastOwnerAlert).toBe(true)
  })
  it('uploads por mês separados por tipo e origem', () => {
    const rows = [m('2026-09-01'), m('2026-09-02', { media_format: 'VIDEO' }), m('2026-09-03', { is_customer: true })]
    const o = mediaOverview(rows, NOW)
    expect(o.monthly).toEqual([{ month: '2026-09', ownerPhoto: 1, ownerVideo: 1, customerPhoto: 1, customerVideo: 0 }])
  })
  it('crescimento acumulado do proprietário, de clientes e total', () => {
    const rows = [m('2026-08-01'), m('2026-09-01', { is_customer: true })]
    expect(mediaOverview(rows, NOW).cumulative).toEqual([
      { month: '2026-08', owner: 1, customers: 0, total: 1 },
      { month: '2026-09', owner: 1, customers: 1, total: 2 },
    ])
  })
  it('uploads por dia da semana', () => {
    // 2026-09-05 é sábado
    const o = mediaOverview([m('2026-09-05')], NOW)
    expect(o.weekdays.find((w) => w.name === 'Sáb')?.count).toBe(1)
  })
})
