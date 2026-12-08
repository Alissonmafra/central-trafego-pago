// Formato da documentação da Central. Os textos ficam em src/help/articles/*.ts e as imagens são
// geradas por `npm run docs` (scripts/docs), que abre cada tela com dados fictícios, fotografa e
// mede onde está cada elemento marcado — assim a numeração acompanha a tela quando ela muda.

/** Como achar um elemento na tela (use o texto visível; `css` só em último caso). */
export interface HelpTarget {
  role?: 'button' | 'link' | 'tab' | 'combobox' | 'textbox' | 'checkbox' | 'radio' | 'columnheader' | 'heading' | 'table'
  /** nome acessível/texto visível, usado junto com role */
  name?: string
  /** texto visível (sem role) */
  text?: string
  label?: string
  placeholder?: string
  css?: string
  /** quando há mais de um igual (começa em 0) */
  nth?: number
}

export type HelpAction = { click: HelpTarget } | { fill: HelpTarget; value: string } | { scroll: HelpTarget } | { wait: number }

export interface HelpStep {
  title: string
  text: string
  /** elemento que recebe o número deste passo na imagem principal */
  mark?: HelpTarget
}

export interface HelpShot {
  id: string
  caption: string
  /** o que fazer na tela antes de fotografar (abrir aba, modal, menu) */
  actions: HelpAction[]
  marks?: { label: string; target: HelpTarget }[]
}

export type HelpModule =
  | 'Visão geral e relatórios'
  | 'Meta Ads'
  | 'Google Ads'
  | 'GA4'
  | 'Google Meu Negócio'
  | 'Social Media'
  | 'Gestão'
  | 'Inteligência'
  | 'Sistema'

export interface HelpArticle {
  /** identificador na URL da ajuda, ex.: 'clientes' */
  slug: string
  /** rota como está no App.tsx, ex.: '/clientes/:id' */
  route: string
  title: string
  module: HelpModule
  /** uma frase: para que serve */
  summary: string
  whenToUse: string[]
  steps: HelpStep[]
  /** o que significa cada número/coluna/cor da tela */
  glossary?: { term: string; meaning: string }[]
  tips?: string[]
  problems?: { question: string; answer: string }[]
  /** imagens extras (abas, janelas) */
  shots?: HelpShot[]
  related?: string[]
  /** de onde vêm os dados e de quanto em quanto tempo atualizam (só o que o código comprova) */
  dataSource?: string
  /** quem acessa */
  access: 'Todos' | 'Administrador' | 'Cliente (link público)'
  keywords?: string[]
}
