import { describe, expect, it } from 'vitest'
import * as f from './formulas'

describe('3.1 Saúde', () => {
  it('faixa da nota geral: <60 fraco, 60–79 razoável, ≥80 bom', () => {
    expect(f.healthBand(59)).toBe('fraco')
    expect(f.healthBand(60)).toBe('razoavel')
    expect(f.healthBand(79)).toBe('razoavel')
    expect(f.healthBand(80)).toBe('bom')
  })
  it('faixa de cada critério: ≤33 fraco, 34–79 razoável, ≥80 bom', () => {
    expect(f.itemBand(0)).toBe('fraco')
    expect(f.itemBand(33)).toBe('fraco')
    expect(f.itemBand(34)).toBe('razoavel')
    expect(f.itemBand(79)).toBe('razoavel')
    expect(f.itemBand(80)).toBe('bom')
  })
})

describe('3.2 Avaliações', () => {
  it('sentimento por estrela', () => {
    expect(f.sentiment(5)).toBe('positiva')
    expect(f.sentiment(4)).toBe('positiva')
    expect(f.sentiment(3)).toBe('neutra')
    expect(f.sentiment(2)).toBe('negativa')
    expect(f.sentiment(1)).toBe('negativa')
  })
  it('ISR = (positivas − negativas) ÷ total × 100, uma casa decimal', () => {
    expect(f.isr(50, 10, 100)).toBe(40)
    expect(f.isr(10, 3, 30)).toBe(23.3)
    expect(f.isr(0, 5, 10)).toBe(-50)
  })
  it('ISR sem avaliações é nulo, não divisão por zero', () => {
    expect(f.isr(0, 0, 0)).toBeNull()
  })
  it('cor da nota média', () => {
    expect(f.averageColor(4.5)).toBe('verde-escuro')
    expect(f.averageColor(4.0)).toBe('verde')
    expect(f.averageColor(3.0)).toBe('amarelo')
    expect(f.averageColor(2.9)).toBe('vermelho')
  })
  it('meta mensal = maior valor entre 1 e a média arredondada para baixo', () => {
    expect(f.monthlyGoal(90, 3).goal).toBe(30)
    expect(f.monthlyGoal(4, 10).goal).toBe(1)
    expect(f.monthlyGoal(4, 10).belowOne).toBe(true)
  })
  it('meta mensal sem meses não quebra', () => {
    expect(f.monthlyGoal(0, 0)).toEqual({ goal: 1, average: 0, belowOne: true })
  })
  it('último mês: acima ou igual à meta = excelente; até 20% abaixo = atenção; mais = crítico; zero = crítico', () => {
    expect(f.lastMonthStatus(30, 30)).toBe('excelente')
    expect(f.lastMonthStatus(25, 30)).toBe('atencao')
    expect(f.lastMonthStatus(23, 30)).toBe('critico')
    expect(f.lastMonthStatus(0, 1)).toBe('critico')
  })
  it('perfil parado: última avaliação com mais de 3 meses', () => {
    const now = new Date(2026, 9, 4)
    expect(f.isStalled(new Date(2026, 5, 1), now)).toBe(true)
    expect(f.isStalled(new Date(2026, 7, 1), now)).toBe(false)
  })
  it('ritmo de crescimento: últimos 3 meses × 3 anteriores', () => {
    expect(f.growthRhythm([1, 1, 1, 1, 1, 1])).toBe('crescendo')
    expect(f.growthRhythm([1, 1, 1, 2, 2, 2])).toBe('acelerando')
    expect(f.growthRhythm([2, 2, 2, 1, 1, 1])).toBe('queda_forte')
    expect(f.growthRhythm([1, 1, 1, 0, 0, 0])).toBe('queda_forte')
    expect(f.growthRhythm([0, 0, 0, 1, 1, 1])).toBe('sem_base')
    expect(f.growthRhythm([1, 2, 3])).toBeNull()
  })
  it('tendência da nota: média dos 3 últimos × 3 primeiros, limiar de 5%', () => {
    expect(f.ratingTrend([4, 4, 4, 4.5, 4.5, 4.5])).toBe('melhorando')
    expect(f.ratingTrend([4.5, 4.5, 4.5, 4, 4, 4])).toBe('piorando')
    expect(f.ratingTrend([4.2, 4.2, 4.2, 4.2, 4.2, 4.2])).toBe('estavel')
    expect(f.ratingTrend([4, 4])).toBeNull()
  })
  it('melhor mês = maior quantidade', () => {
    expect(f.bestMonth([{ month: '2026-01', count: 3 }, { month: '2026-02', count: 9 }])?.month).toBe('2026-02')
    expect(f.bestMonth([])).toBeNull()
  })
})

describe('3.3 Métricas', () => {
  it('taxa de interesse = interações ÷ visualizações × 100', () => {
    expect(f.interestRate(40, 1000)).toBe(4)
    expect(f.interestRate(5, 0)).toBe(0)
  })
  it('pontuação de engajamento: conversão até 40 (40 com 4%+)', () => {
    const base = { actionTypesWithVolume: 0, monthlyInteractions: [], last3VsPrev3Change: null }
    expect(f.engagementScore({ ...base, rate: 4 }).parts.conversion).toBe(40)
    expect(f.engagementScore({ ...base, rate: 10 }).parts.conversion).toBe(40)
    expect(f.engagementScore({ ...base, rate: 2 }).parts.conversion).toBe(20)
  })
  it('pontuação de engajamento: diversidade até 20', () => {
    const base = { rate: 0, monthlyInteractions: [], last3VsPrev3Change: null }
    expect(f.engagementScore({ ...base, actionTypesWithVolume: 4 }).parts.diversity).toBe(20)
    expect(f.engagementScore({ ...base, actionTypesWithVolume: 9 }).parts.diversity).toBe(20)
  })
  it('pontuação de engajamento: consistência (menor variação = mais pontos) até 20', () => {
    const base = { rate: 0, actionTypesWithVolume: 0, last3VsPrev3Change: null }
    expect(f.engagementScore({ ...base, monthlyInteractions: [10, 10, 10] }).parts.consistency).toBe(20)
    expect(f.engagementScore({ ...base, monthlyInteractions: [0, 20, 0, 20] }).parts.consistency).toBeLessThan(20)
    expect(f.engagementScore({ ...base, monthlyInteractions: [] }).parts.consistency).toBe(0)
  })
  it('pontuação de engajamento: tendência até 20 e rótulos ≥70 / ≥50', () => {
    const base = { rate: 0, actionTypesWithVolume: 0, monthlyInteractions: [] }
    expect(f.engagementScore({ ...base, last3VsPrev3Change: 25 }).parts.trend).toBe(20)
    expect(f.engagementScore({ ...base, last3VsPrev3Change: -30 }).parts.trend).toBe(0)
    const full = f.engagementScore({ rate: 4, actionTypesWithVolume: 4, monthlyInteractions: [5, 5, 5], last3VsPrev3Change: 30 })
    expect(full.score).toBe(100)
    expect(full.label).toBe('Excelente')
    expect(f.engagementScore({ rate: 2, actionTypesWithVolume: 2, monthlyInteractions: [1, 9, 1, 9], last3VsPrev3Change: -30 }).label).toBe('Precisa melhorar')
  })
  it('funil: de cada 100 visualizações, quantas viram interação', () => {
    expect(f.funnel(200, 10)).toEqual({ perHundred: 5, noInteraction: 95 })
    expect(f.funnel(0, 0)).toEqual({ perHundred: 0, noInteraction: 100 })
  })
})

describe('3.4 Engajamento', () => {
  it('variação mês a mês', () => {
    expect(f.monthlyVariation(150, 100)).toBe(50)
    expect(f.monthlyVariation(10, 0)).toBeNull()
  })
})

describe('3.5 Palavras-chave', () => {
  it('tendência: média da segunda metade × primeira; ±20%', () => {
    expect(f.keywordTrend([100, 100, 150, 150])).toBe('crescimento')
    expect(f.keywordTrend([150, 150, 100, 100])).toBe('declinio')
    expect(f.keywordTrend([100, 100, 110, 110])).toBe('estavel')
    expect(f.keywordTrend([0, 0, 5, 5])).toBe('crescimento')
    expect(f.keywordTrend([5])).toBeNull()
  })
  it('nova = só aparece nos últimos 3 meses', () => {
    const all = ['2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06']
    expect(f.isNewKeyword(['2026-05', '2026-06'], all)).toBe(true)
    expect(f.isNewKeyword(['2026-01', '2026-06'], all)).toBe(false)
  })
  it('índice de volatilidade = (emergentes + desaparecidas) ÷ total × 100', () => {
    expect(f.volatility(2, 3, 20)).toBe(25)
    expect(f.volatility(0, 0, 0)).toBe(0)
  })
  it('valor "<15" é tratado como faixa', () => {
    expect(f.parseImpressions('<15')).toEqual({ value: 15, isRange: true })
    expect(f.parseImpressions('120')).toEqual({ value: 120, isRange: false })
  })
})

describe('3.6 Postagens', () => {
  it('status pelo último post: ≤7 muito ativo; ≤30 ativo; >30 baixa; sem posts inativo', () => {
    expect(f.postingStatus(7)).toBe('muito_ativo')
    expect(f.postingStatus(30)).toBe('ativo')
    expect(f.postingStatus(31)).toBe('baixa_atividade')
    expect(f.postingStatus(null)).toBe('inativo')
  })
  it('intervalo médio entre posts exige 2 posts ou mais', () => {
    const d = [new Date(2026, 0, 1), new Date(2026, 0, 11), new Date(2026, 0, 21)]
    expect(f.averageInterval(f.postIntervals(d))).toBe(10)
    expect(f.averageInterval(f.postIntervals([d[0]]))).toBeNull()
  })
  it('qualidade = 40×texto + 30×mídia + 30×botão', () => {
    expect(f.contentQuality(100, 100, 100)).toBe(100)
    expect(f.contentQuality(50, 0, 100)).toBe(50)
    expect(f.contentQuality(0, 0, 0)).toBe(0)
  })
  it('tamanho do texto: curto <100, médio 100–300, longo >300', () => {
    expect(f.contentLengthBucket(99)).toBe('curto')
    expect(f.contentLengthBucket(100)).toBe('medio')
    expect(f.contentLengthBucket(300)).toBe('medio')
    expect(f.contentLengthBucket(301)).toBe('longo')
  })
  it('consistência: base pelo intervalo médio e penalidades', () => {
    expect(f.consistency([5, 5, 6])?.score).toBe(100)
    expect(f.consistency([10, 10])?.score).toBe(80)
    expect(f.consistency([25])?.score).toBe(60)
    // média 10: um intervalo de 25 (> 2×) = −10 e um de 15 (1,5× a 2×) = −5
    // média 15: 25 fica entre 1,5× e 2× (−5); base de média 15 é 60
    expect(f.consistency([25, 15, 10, 10])?.score).toBe(55)
    expect(f.consistency([])).toBeNull()
  })
  it('consistência: rótulos e lacunas acima de 7 dias', () => {
    expect(f.consistency([5, 5, 6])?.label).toBe('Muito consistente')
    expect(f.consistency([5, 20])?.gaps).toEqual([20])
  })
})

describe('3.7 Mídia', () => {
  it('qualidade por resolução: ≥1920×1080 alta; ≥1280×720 média; abaixo baixa', () => {
    expect(f.resolutionQuality(1920, 1080)).toBe('alta')
    expect(f.resolutionQuality(1280, 720)).toBe('media')
    expect(f.resolutionQuality(800, 600)).toBe('baixa')
  })
  it('alerta de mídia do proprietário: mais de 60 dias', () => {
    expect(f.mediaAlert(60)).toBe(false)
    expect(f.mediaAlert(61)).toBe(true)
  })
})

describe('3.8 Reputação', () => {
  it('nível de risco = risco × frequência: ≥9 crítico, ≥6 alto, ≥3 médio', () => {
    expect(f.riskLevel('muito perigoso', 'alta')).toBe('critico')
    expect(f.riskLevel('perigoso', 'alta')).toBe('critico')
    expect(f.riskLevel('perigoso', 'media')).toBe('alto')
    expect(f.riskLevel('moderado', 'media')).toBe('medio')
    expect(f.riskLevel('baixo', 'baixa')).toBe('baixo')
  })
  it('pré-requisito: 50 avaliações com texto de 10 palavras ou mais', () => {
    expect(f.hasEnoughReputationData(50)).toEqual({ ok: true, missing: 0 })
    expect(f.hasEnoughReputationData(30)).toEqual({ ok: false, missing: 20 })
  })
  it('contagem de palavras', () => {
    expect(f.wordCount('  um dois   três ')).toBe(3)
    expect(f.wordCount('')).toBe(0)
  })
})

describe('Relatório comparativo', () => {
  it('variação absoluta e percentual, sem divisão por zero', () => {
    expect(f.variation(40, 50)).toEqual({ absolute: 10, percent: 25 })
    expect(f.variation(0, 5)).toEqual({ absolute: 5, percent: null })
  })
  it('estabilidade pela variância: <5 estável; >15 instável', () => {
    expect(f.stability([4.5, 4.6, 4.5])).toBe('estavel')
    expect(f.stability([1, 9, 1, 9])).toBe('instavel')
    expect(f.stability([2, 8])).toBe('moderado')
    expect(f.stability([4])).toBeNull()
  })
})
