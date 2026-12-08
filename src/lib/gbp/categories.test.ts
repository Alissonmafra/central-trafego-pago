import { describe, expect, it } from 'vitest'
import { clientCategories, clientsByCategory, competitorCategoryCounts, missingCategories } from './categories'

const ROWS = [
  { id: 1, title: 'Ótica Exemplo', primary_category: 'Ótica', additional_categories: ['Loja de óculos'] },
  { id: 2, title: 'Padaria Central', primary_category: 'Padaria', additional_categories: [] },
  { id: 3, title: 'Mercado X', primary_category: null, additional_categories: ['Padaria', 42] },
]

describe('clientCategories', () => {
  it('junta principal e adicionais, ignorando valores inválidos', () => {
    expect(clientCategories(ROWS[0])).toEqual(['Ótica', 'Loja de óculos'])
    expect(clientCategories(ROWS[2])).toEqual(['Padaria'])
  })
})

describe('clientsByCategory', () => {
  it('lista em quais clientes cada categoria aparece, como principal ou adicional', () => {
    const map = clientsByCategory(ROWS)
    expect(map.get('Padaria')).toEqual({ primary: ['Padaria Central'], additional: ['Mercado X'] })
    expect(map.get('Loja de óculos')).toEqual({ primary: [], additional: ['Ótica Exemplo'] })
  })
})

describe('competitorCategoryCounts', () => {
  it('conta e ordena pela frequência, ignorando vazios', () => {
    const counts = competitorCategoryCounts(['Hotel', 'Pousada', 'Hotel', null, ''])
    expect(counts).toEqual([{ category: 'Hotel', count: 2 }, { category: 'Pousada', count: 1 }])
  })
})

describe('missingCategories', () => {
  it('mostra o que os concorrentes usam e o cliente não usa, sem diferenciar maiúsculas', () => {
    const counts = competitorCategoryCounts(['Hotel', 'hotel', 'Pousada', 'Spa'])
    const missing = missingCategories(['HOTEL'], counts)
    expect(missing.map((m) => m.category)).toEqual(['Pousada', 'Spa'])
  })
})
