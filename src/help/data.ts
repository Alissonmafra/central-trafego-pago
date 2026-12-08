import type { HelpArticle, HelpModule } from './types'
import { articles as metaGestao } from './articles/meta-gestao'
import { articles as googleSocial } from './articles/google-social'
import { articles as gmnAnalise } from './articles/gmn-analise'
import { articles as gmnGerenciador } from './articles/gmn-gerenciador'
import generatedJson from './generated.json'

export type Box = [number, number, number, number]
export interface Generated {
  generatedAt?: string
  articles: Record<string, {
    w: number
    h: number
    marks: Record<string, Box>
    elements?: Partial<Record<'botoes' | 'abas' | 'colunas' | 'filtros' | 'secoes', string[]>>
    shots: Record<string, { w: number; h: number; marks: { label: string; box: Box | null }[] }>
  }>
}
export const generated = generatedJson as unknown as Generated

export const ARTICLES: HelpArticle[] = [...metaGestao, ...googleSocial, ...gmnAnalise, ...gmnGerenciador]
export const BY_SLUG = new Map(ARTICLES.map((a) => [a.slug, a]))

export const MODULES: { name: HelpModule; description: string; color: string }[] = [
  { name: 'Visão geral e relatórios', description: 'Panorama da agência e relatórios dos clientes', color: 'bg-slate-500' },
  { name: 'Meta Ads', description: 'Contas, campanhas, criativos e funil', color: 'bg-blue-500' },
  { name: 'Google Ads', description: 'Contas e campanhas do Google', color: 'bg-amber-500' },
  { name: 'GA4', description: 'Tráfego e conversões do site', color: 'bg-violet-500' },
  { name: 'Google Meu Negócio', description: 'Perfis, avaliações, postagens e ranking', color: 'bg-emerald-500' },
  { name: 'Social Media', description: 'Publicar e planejar Instagram e Facebook', color: 'bg-rose-500' },
  { name: 'Gestão', description: 'Financeiro, alertas e relatórios no WhatsApp', color: 'bg-cyan-600' },
  { name: 'Inteligência', description: 'Diagnósticos e oportunidades', color: 'bg-fuchsia-500' },
  { name: 'Sistema', description: 'Acessos e configurações', color: 'bg-zinc-500' },
]

export const imageOf = (slug: string, shot?: string) => `/help/img/${slug}${shot ? `--${shot}` : ''}.jpg`
export const helpPath = (slug: string) => `/ajuda/tela/${slug}`

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
const index = ARTICLES.map((a) => ({
  a,
  head: norm([a.title, ...(a.keywords ?? [])].join(' ')),
  body: norm([a.summary, a.module, ...a.whenToUse, ...a.steps.flatMap((s) => [s.title, s.text]), ...(a.glossary ?? []).flatMap((g) => [g.term, g.meaning]), ...(a.tips ?? []), ...(a.problems ?? []).flatMap((p) => [p.question, p.answer])].join(' ')),
}))

/** Busca simples: todas as palavras precisam aparecer; título e palavras-chave valem mais. */
export function searchArticles(q: string): HelpArticle[] {
  const words = norm(q).split(/\s+/).filter((w) => w.length > 1)
  if (words.length === 0) return []
  return index
    .map(({ a, head, body }) => ({ a, score: words.every((w) => head.includes(w) || body.includes(w)) ? words.reduce((s, w) => s + (head.includes(w) ? 5 : 1), 0) : 0 }))
    .filter((r) => r.score > 0)
    .sort((x, y) => y.score - x.score)
    .map((r) => r.a)
}

/** Guia da tela em que a pessoa está (usado pelo botão "?" do topo). */
export function articleForPath(pathname: string): HelpArticle | undefined {
  const exact = ARTICLES.find((a) => a.route === pathname)
  if (exact) return exact
  return ARTICLES.find((a) => a.route.includes(':') && new RegExp('^' + a.route.replace(/:[^/]+/g, '[^/]+') + '$').test(pathname))
}
