import { describe, expect, it } from 'vitest'
import config from './criteria.config.json'
import type { CriteriaConfigFile } from './types'
import { evaluateAll } from './rules'
import { weakProfile } from './fixtures'

const cfg = config as CriteriaConfigFile
const REF = new Date('2026-10-03T12:00:00Z')

describe('critério que não se aplica ao tipo de negócio', () => {
  it('restaurante e loja não são avaliados em Serviços', () => {
    const s = weakProfile(REF)
    expect(evaluateAll(cfg, s, { now: REF, niche: 'food' }).some((r) => r.key === 'services')).toBe(false)
    expect(evaluateAll(cfg, s, { now: REF, niche: 'retail' }).some((r) => r.key === 'services')).toBe(false)
  })
  it('prestador de serviço continua sendo avaliado', () => {
    const s = weakProfile(REF)
    expect(evaluateAll(cfg, s, { now: REF }).some((r) => r.key === 'services')).toBe(true)
  })
})
