import { describe, expect, it } from 'vitest'
import { instagramSourceText } from './ExternalInstagramDialog'
import type { GbpPostsMonthRow } from '@/types'

const base: GbpPostsMonthRow = {
  report_client_id: 1, client_name: 'X', client_is_active: true, gmb_location_id: 1, location_title: 'X',
  auto_post_enabled: true, target: 4, posts_this_month: 0, auto_posts_this_month: 0, last_post_at: null,
  bm_instagram: null, external_instagram: null, external_last_fetch_at: null, external_ok: null, external_error: null, external_recent_posts: null,
}

describe('origem do Instagram das postagens', () => {
  it('Instagram de fora vale no lugar do da BM', () => {
    expect(instagramSourceText({ ...base, bm_instagram: 'loja', external_instagram: 'cliente', external_ok: true, external_recent_posts: 5 }))
      .toEqual({ label: '@cliente', detail: 'Fora da BM · 5 post(s) em 30 dias', tone: 'ok' })
  })
  it('mostra buscando e erro', () => {
    expect(instagramSourceText({ ...base, external_instagram: 'cliente' }).detail).toMatch(/Buscando/)
    expect(instagramSourceText({ ...base, external_instagram: 'cliente', external_ok: false, external_error: 'não é conta comercial' }).tone).toBe('error')
  })
  it('sem nada vinculado', () => {
    expect(instagramSourceText(base).label).toBe('Sem Instagram')
    expect(instagramSourceText({ ...base, bm_instagram: 'a, b' }).label).toBe('@a, @b')
  })
})
