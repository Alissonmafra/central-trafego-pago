import { describe, expect, it } from 'vitest'
import { buildMapsSerpRequest, parseMapsSerpRank } from './dataforseo'

const POINT = { row: 2, col: 2, lat: -21.4, lng: -45.9 }

describe('buildMapsSerpRequest', () => {
  it('monta location_coordinate no formato lat,lng,zoom', () => {
    const [req] = buildMapsSerpRequest({ keyword: ' padaria ', point: POINT })
    expect(req.location_coordinate).toBe('-21.4000000,-45.9000000,14z')
    expect(req.keyword).toBe('padaria')
    expect(req.language_code).toBe('pt')
    expect(req.depth).toBe(20)
  })

  it('rejeita palavra vazia e depth fora do limite', () => {
    expect(() => buildMapsSerpRequest({ keyword: '  ', point: POINT })).toThrow()
    expect(() => buildMapsSerpRequest({ keyword: 'x', point: POINT, depth: 0 })).toThrow()
    expect(() => buildMapsSerpRequest({ keyword: 'x', point: POINT, depth: 701 })).toThrow()
  })
})

// Fixture montada a partir dos nomes de campo da documentação, não de uma resposta real.
const OK_RESPONSE = {
  tasks: [
    {
      status_code: 20000,
      status_message: 'Ok.',
      result: [
        {
          items: [
            { type: 'maps_paid_item', rank_absolute: 1, place_id: 'ChIJalvo' },
            { type: 'maps_search', rank_absolute: 2, place_id: 'ChIJoutro' },
            { type: 'maps_search', rank_absolute: 3, place_id: 'ChIJnosso' },
          ],
        },
      ],
    },
  ],
}

describe('parseMapsSerpRank', () => {
  it('devolve a posição orgânica do negócio', () => {
    expect(parseMapsSerpRank(OK_RESPONSE, 'ChIJnosso')).toBe(3)
  })

  it('ignora item pago mesmo com o mesmo place_id', () => {
    expect(parseMapsSerpRank(OK_RESPONSE, 'ChIJalvo')).toBeNull()
  })

  it('devolve null quando o negócio não aparece', () => {
    expect(parseMapsSerpRank(OK_RESPONSE, 'ChIJinexistente')).toBeNull()
  })

  it('erro do task vira exceção com a mensagem da API', () => {
    const bad = { tasks: [{ status_code: 40200, status_message: 'Payment required.' }] }
    expect(() => parseMapsSerpRank(bad, 'x')).toThrow(/40200.*Payment required/)
  })
})
