import { describe, expect, it } from 'vitest'
import {
  cardIndicators,
  commentedSplit,
  evolution12Months,
  extractWords,
  imagesSplit,
  likesByStar,
  localGuideSplit,
  ratingDistribution,
  respondedSplit,
  reviewsByPeriod,
  reviewsWithWord,
  topReviews,
  topWordsForGroup,
  type FullReview,
} from './reviews-full'

const NOW = new Date(2026, 9, 25)
const iso = (daysAgo: number) => new Date(NOW.getTime() - daysAgo * 86_400_000).toISOString()

// Base fixa de 20 avaliações do documento: inclui casos sem texto, sem resposta, sem imagem.
const BASE: FullReview[] = [
  { rating: 5, text: 'Atendimento excelente, equipe muito atenciosa', date: iso(5), reply: true, localGuide: true, images: ['a.jpg'], likes: 3, reviewer: 'A' },
  { rating: 5, text: 'Equipe excelente e atenciosa, recomendo muito', date: iso(10), reply: true, localGuide: false, images: [], likes: 1, reviewer: 'B' },
  { rating: 5, text: null, date: iso(12), reply: false, localGuide: false, images: [], likes: null, reviewer: 'C' },
  { rating: 4, text: 'Bom atendimento, preço justo', date: iso(20), reply: true, localGuide: true, images: ['b.jpg', 'c.jpg'], likes: 0, reviewer: 'D' },
  { rating: 4, text: 'Gostei muito do atendimento recebido', date: iso(40), reply: false, localGuide: null, images: null, likes: null, reviewer: 'E' },
  { rating: 5, text: 'Excelente, voltarei sempre', date: iso(45), reply: true, localGuide: true, images: [], likes: 2, reviewer: 'F' },
  { rating: 3, text: 'Atendimento mediano, pode melhorar', date: iso(60), reply: false, localGuide: false, images: [], likes: 0, reviewer: 'G' },
  { rating: 1, text: 'Demora excessiva, atendimento ruim', date: iso(70), reply: false, localGuide: false, images: [], likes: 4, reviewer: 'H' },
  { rating: 1, text: 'Péssimo atendimento, não recomendo', date: iso(100), reply: true, localGuide: false, images: [], likes: 2, reviewer: 'I' },
  { rating: 2, text: null, date: iso(150), reply: false, localGuide: false, images: [], likes: null, reviewer: 'J' },
  { rating: 5, text: 'Muito bom, funcionários atenciosos', date: iso(200), reply: true, localGuide: true, images: ['d.jpg'], likes: 1, reviewer: 'K' },
  { rating: 4, text: 'Recomendo, preço bom', date: iso(220), reply: false, localGuide: false, images: [], likes: 0, reviewer: 'L' },
  { rating: 5, text: null, date: iso(250), reply: true, localGuide: false, images: [], likes: null, reviewer: 'M' },
  { rating: 3, text: 'Regular, nada de especial', date: iso(300), reply: false, localGuide: false, images: [], likes: 0, reviewer: 'N' },
  { rating: 5, text: 'Equipe atenciosa e local limpo', date: iso(380), reply: true, localGuide: true, images: [], likes: 1, reviewer: 'O' },
  { rating: 1, text: 'Ruim, demora e desorganização', date: iso(400), reply: false, localGuide: false, images: [], likes: 3, reviewer: 'P' },
  { rating: 4, text: 'Bom custo benefício', date: iso(500), reply: true, localGuide: false, images: [], likes: 0, reviewer: 'Q' },
  { rating: 5, text: 'Excelente atendimento, voltarei', date: iso(600), reply: true, localGuide: false, images: [], likes: 0, reviewer: 'R' },
  { rating: 2, text: null, date: iso(700), reply: false, localGuide: false, images: [], likes: null, reviewer: 'S' },
  { rating: 5, text: 'Muito satisfeito com o atendimento', date: iso(800), reply: true, localGuide: true, images: [], likes: 0, reviewer: 'T' },
]

describe('cardIndicators com a base fixa de 20 avaliações', () => {
  const c = cardIndicators(BASE, 30)
  it('conta amostra, sem resposta e sem comentário corretamente', () => {
    expect(c.sample).toBe(20)
    expect(c.unanswered).toBe(9)
    expect(c.withoutComment).toBe(4)
  })
  it('calcula média, taxa de resposta e taxa de comentário', () => {
    expect(c.average).toBeCloseTo(3.7, 1)
    expect(c.responseRate).toBeCloseTo(55, 0)
    expect(c.commentRate).toBe(80)
  })
  it('local guide e imagens ficam "não disponível" só quando ninguém informa; aqui tem dado parcial', () => {
    expect(c.localGuidePct).not.toBeNull()
    expect(c.withImagesPct).not.toBeNull()
    expect(c.imagesTotal).toBe(4)
  })
  it('curtidas positivas e negativas somam só quem tem avaliação com rating', () => {
    expect(c.likesPositive).toBe(8)
    expect(c.likesNegative).toBe(9)
  })
  it('nunca mostra NaN: amostra vazia fica tudo nulo, sem dividir por zero', () => {
    const empty = cardIndicators([], null)
    expect(empty.average).toBeNull()
    expect(empty.responseRate).toBeNull()
    expect(empty.localGuidePct).toBeNull()
  })
  it('quando nenhuma avaliação informa local guide ou imagens, fica "não disponível" (null)', () => {
    const officialOnly: FullReview[] = [{ rating: 5, text: 'bom', date: iso(1), reply: true, localGuide: null, images: null, likes: null, reviewer: 'X' }]
    const ci = cardIndicators(officialOnly, 1)
    expect(ci.localGuidePct).toBeNull()
    expect(ci.withImagesPct).toBeNull()
    expect(ci.likesPositive).toBeNull()
  })
})

describe('distribuição de notas', () => {
  it('conta por estrela, ignorando sem nota', () => {
    const d = ratingDistribution(BASE)
    expect(d[5]).toBe(9)
    expect(d[1]).toBe(3)
    expect(Object.values(d).reduce((a, b) => a + b, 0)).toBe(20)
  })
})

describe('evolução acumulada em 12 meses', () => {
  it('nunca passa do total do perfil', () => {
    const ev = evolution12Months(BASE, NOW, 5)
    expect(ev.every((p) => p.total <= 5)).toBe(true)
    expect(ev).toHaveLength(12)
  })
  it('acumulado é crescente ou igual mês a mês (avaliações antigas entram como base)', () => {
    const ev = evolution12Months(BASE, NOW, null)
    for (let i = 1; i < ev.length; i++) expect(ev[i].total).toBeGreaterThanOrEqual(ev[i - 1].total)
    expect(ev[ev.length - 1].total).toBe(20)
  })
})

describe('média por período', () => {
  it('agrupa avaliação recente, de meses e de anos em baldes diferentes', () => {
    const b = reviewsByPeriod(BASE, NOW)
    expect(b.some((x) => x.label.includes('dia'))).toBe(true)
    expect(b.some((x) => x.label.includes('mês') || x.label.includes('meses'))).toBe(true)
    expect(b.some((x) => x.label.includes('ano'))).toBe(true)
  })
})

describe('curtidas por nota e roscas', () => {
  it('soma curtidas só de quem informou (sem contar null como zero)', () => {
    const l = likesByStar(BASE)
    expect(l[5]).toBe(8)
    expect(l[1]).toBe(9)
  })
  it('respondidas e com comentário sempre têm dado (fontes sempre informam)', () => {
    expect(respondedSplit(BASE).yes + respondedSplit(BASE).no).toBe(20)
    expect(commentedSplit(BASE).yes).toBe(16)
  })
  it('imagens e local guide ficam null quando ninguém da amostra informa', () => {
    const noInfo: FullReview[] = [{ rating: 5, text: 'x', date: iso(1), reply: true, localGuide: null, images: null, likes: null, reviewer: 'X' }]
    expect(imagesSplit(noInfo)).toBeNull()
    expect(localGuideSplit(noInfo)).toBeNull()
    expect(imagesSplit(BASE)).not.toBeNull()
  })
})

describe('extração de palavras', () => {
  it('separa positivas e negativas', () => {
    const w = extractWords(BASE, 'Salão Beleza', 'Cidade Exemplo')
    expect(w.positive.find((x) => x.word === 'excelente')).toBeDefined()
    expect(w.negative.find((x) => x.word === 'ruim' || x.word === 'pessimo')).toBeDefined()
  })
  it('junta plural simples (quarto/quartos) na mesma contagem', () => {
    const w = topWordsForGroup(['o quarto estava limpo', 'os quartos eram confortáveis'], null, null)
    const quarto = w.find((x) => x.word === 'quarto')
    expect(quarto?.count).toBe(2)
    expect(w.find((x) => x.word === 'quartos')).toBeUndefined()
  })
  it('remove termos de tradução automática e números', () => {
    const w = topWordsForGroup(['tradução automática pelo google, 5 estrelas muito bom'], null, null)
    expect(w.find((x) => x.word === 'tradução' || x.word === 'google')).toBeUndefined()
    expect(w.find((x) => x.word === '5')).toBeUndefined()
  })
  it('remove o nome do negócio e da cidade', () => {
    const w = topWordsForGroup(['adorei o Salão Beleza em Cidade Exemplo, super recomendo'], 'Salão Beleza', 'Cidade Exemplo')
    expect(w.find((x) => x.word === 'salao' || x.word === 'beleza' || x.word === 'lavras')).toBeUndefined()
  })
})

describe('busca de palavra ignorando acento e maiúscula', () => {
  it('encontra "atencioso" buscando "ATENCIOSA" e variações', () => {
    const found = reviewsWithWord(BASE, 'ATENCIOSA')
    expect(found.length).toBeGreaterThan(0)
  })
})

describe('principais avaliações', () => {
  it('ordena por curtidas, depois tamanho do texto, depois mais recente', () => {
    const top = topReviews(BASE, 'negative', 10)
    expect(top[0].reviewer).toBe('H') // 4 curtidas, a maior entre as negativas
  })
  it('só entra quem tem texto', () => {
    const top = topReviews(BASE, 'positive', 20)
    expect(top.every((r) => (r.text ?? '').trim().length > 0)).toBe(true)
  })
})
