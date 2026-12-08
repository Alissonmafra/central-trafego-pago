import { describe, expect, it } from 'vitest'
import { activeCount, analysisCost, arp, atrp, buildGrid, gridSpacingKm, positionColor, solv, splitKeywords, type PointRank } from './local-spec'

const ranks = (positions: (number | null)[]): PointRank[] => positions.map((position) => ({ position }))
// Exemplo 1 da seção 2.1: 15 posições encontradas e 10 não encontradas (N = 25)
const EX1 = ranks([18, 18, 1, 17, 16, 16, 15, 13, 14, 14, 11, 15, 14, 14, 14, ...Array(10).fill(null)])
// Exemplo 2 da seção 2.1: ARP 13,7 com 3 pontos (soma 41) e 22 não encontrados (N = 25)
const EX2 = ranks([13, 14, 14, ...Array(22).fill(null)])

describe('grade', () => {
  const center = { lat: -21.2357, lng: -45.0056 }
  it('quantidade de pontos é n²', () => {
    expect(buildGrid(center, 1, 5)).toHaveLength(25)
    expect(buildGrid(center, 1, 3)).toHaveLength(9)
  })
  it('espaçamento = 2R ÷ (n − 1)', () => {
    expect(gridSpacingKm(3, 5)).toBe(1.5)
    expect(gridSpacingKm(1, 3)).toBe(1)
  })
  it('o ponto central da grade ímpar é o próprio local', () => {
    const pts = buildGrid(center, 2, 5)
    const mid = pts[12]
    expect(mid.lat).toBeCloseTo(center.lat, 9)
    expect(mid.lng).toBeCloseTo(center.lng, 9)
  })
  it('longitude convertida pela latitude: 1 km a leste em 60° de latitude', () => {
    const pts = buildGrid({ lat: 60, lng: 0 }, 1, 3)
    const east = pts[5] // linha do meio, coluna da direita
    expect(east.lng).toBeCloseTo(1000 / (111_320 * Math.cos((60 * Math.PI) / 180)), 6)
  })
  it('latitude: 1 km ao norte = 1000 ÷ 111.320 graus', () => {
    const pts = buildGrid({ lat: 0, lng: 0 }, 1, 3)
    expect(pts[0].lat).toBeCloseTo(1000 / 111_320, 6)
  })
})

describe('custo', () => {
  it('pontos ativos × palavras', () => {
    const pts = buildGrid({ lat: 0, lng: 0 }, 1, 5)
    expect(analysisCost(pts, 1)).toBe(25)
    expect(analysisCost(pts, 3)).toBe(75)
  })
  it('desativar um ponto reduz o custo', () => {
    const pts = buildGrid({ lat: 0, lng: 0 }, 1, 5)
    pts[0].active = false
    expect(activeCount(pts)).toBe(24)
    expect(analysisCost(pts, 2)).toBe(48)
  })
})

describe('separação de palavras-chave', () => {
  it('por vírgula e ponto e vírgula, sem vazios e sem repetidas', () => {
    expect(splitKeywords('odontologia, dentista; ortodontia ,, dentista')).toEqual(['odontologia', 'dentista', 'ortodontia'])
  })
  it('entrada vazia não gera palavras', () => {
    expect(splitKeywords('  ,; ')).toEqual([])
  })
})

describe('ARP, ATRP e SoLV — exemplos reais da seção 2.1', () => {
  it('exemplo 1: ARP 14 (210 ÷ 15)', () => {
    expect(arp(EX1)).toBe(14)
  })
  it('exemplo 1: ATRP 16,8 ((210 + 21×10) ÷ 25)', () => {
    expect(atrp(EX1)).toBe(16.8)
  })
  it('exemplo 2: ATRP 20,12 ((41 + 21×22) ÷ 25)', () => {
    expect(atrp(EX2)).toBe(20.12)
  })
  it('exemplo 2: ARP 13,67 (41 ÷ 3)', () => {
    expect(arp(EX2)).toBe(13.67)
  })
  it('exemplo SoLV: 1 de 25 no top 3 = 4%', () => {
    expect(solv(ranks([2, ...Array(24).fill(null)]))).toBe(4)
  })
  it('SoLV conta apenas posições 1 a 3', () => {
    expect(solv(ranks([1, 3, 4, null]))).toBe(50)
  })
  it('não aparece em nenhum ponto: ARP vazio, ATRP 21, SoLV 0%', () => {
    const none = ranks([null, null, null])
    expect(arp(none)).toBeNull()
    expect(atrp(none)).toBe(21)
    expect(solv(none)).toBe(0)
  })
  it('aparece em todos os pontos: ATRP igual ao ARP', () => {
    const all = ranks([2, 4, 6])
    expect(arp(all)).toBe(4)
    expect(atrp(all)).toBe(4)
  })
  it('sem pontos: métricas nulas ou zero', () => {
    expect(arp([])).toBeNull()
    expect(atrp([])).toBeNull()
    expect(solv([])).toBe(0)
  })
})

describe('cores das posições', () => {
  it('reproduz a escala exata da referência (doc 18, seção 9.6)', () => {
    expect(positionColor(1)).toBe('#00995C')
    expect(positionColor(9)).toBe('#C64A3A')
    expect(positionColor(20)).toBe('#BE373D')
  })
  it('posições acima de 20, fracionárias e nulas usam a cor de "20+"', () => {
    expect(positionColor(21)).toBe('#BE373D')
    expect(positionColor(null)).toBe('#BE373D')
    expect(positionColor(4.42)).toBe('#BDBB35') // parte inteira: posição 4
  })
})
