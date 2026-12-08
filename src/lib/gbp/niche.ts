// Nicho do local, deduzido da categoria principal. Define os limites de nicheOverrides e
// os critérios que não se aplicam (ex.: "Serviços" para restaurante e loja, que não cadastram serviços no Google).
const FOOD = /(restaur|lanchon|padaria|pizzar|hamburg|cafeter|bistr|sorveter|confeit|doceria|comida|delivery|a[cç]a[ií]|churrasc|sushi|past[eé]l|quiosque|cervej|brewery|choper|\bbar\b|pub\b)/i
const RETAIL = /(loja|store|shop|boutique|joalheria|[óo]tica|supermercado|mercado|farm[áa]cia|drogaria|empresa de eletr[ôo]nicos|varejo|atacado|distribuidora|papelaria|livraria|perfumaria|floricultura)/i

export type Niche = 'food' | 'retail'

export function nicheFor(category: string | null | undefined): Niche | undefined {
  if (!category) return undefined
  if (FOOD.test(category)) return 'food'
  if (RETAIL.test(category)) return 'retail'
  return undefined
}
