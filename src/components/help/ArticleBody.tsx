import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Clock, Lightbulb, TriangleAlert } from 'lucide-react'
import { AnnotatedImage, type ImageMark } from '@/components/help/AnnotatedImage'
import { BY_SLUG, generated, helpPath, imageOf } from '@/help/data'
import type { HelpArticle } from '@/help/types'

const ELEMENT_LABEL = { botoes: 'Botões', abas: 'Abas', filtros: 'Campos', colunas: 'Colunas', secoes: 'Seções' } as const

export function ArticleBody({ article, print = false }: { article: HelpArticle; print?: boolean }) {
  const gen = generated.articles[article.slug]
  const [active, setActive] = useState<number | null>(null)
  const marks: ImageMark[] = article.steps.flatMap((s, i) => {
    const box = gen?.marks[String(i)]
    return box ? [{ n: i + 1, label: s.title, box }] : []
  })
  const H = print ? 'h3' : 'h2'
  const title = 'mb-3 mt-8 text-base font-semibold'

  return (
    <div className="max-w-4xl">
      <H className={title}>Quando usar</H>
      <ul className="list-disc space-y-1 pl-5 text-sm">
        {article.whenToUse.map((w) => <li key={w}>{w}</li>)}
      </ul>

      {gen && (
        <div className="mt-6">
          <AnnotatedImage
            src={imageOf(article.slug)}
            alt={`Tela ${article.title}`}
            w={gen.w}
            h={gen.h}
            marks={marks}
            active={active}
            eager={!print}
            caption="Os números na imagem correspondem aos passos abaixo. Os dados são fictícios."
          />
        </div>
      )}

      <H className={title}>Passo a passo</H>
      <ol className="space-y-2">
        {article.steps.map((s, i) => {
          const marked = marks.some((m) => m.n === i + 1)
          return (
            <li
              key={s.title}
              className={`flex break-inside-avoid gap-3 rounded-lg border p-3 ${active === i + 1 ? 'border-red-300 bg-red-50 dark:bg-red-950/30' : ''}`}
              onMouseEnter={() => marked && setActive(i + 1)}
              onMouseLeave={() => setActive(null)}
            >
              <span className={`flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${marked ? 'bg-red-600 text-white' : 'bg-muted text-foreground'}`}>{i + 1}</span>
              <div className="min-w-0 text-sm">
                <p className="font-medium">{s.title}</p>
                <p className="mt-0.5 text-muted-foreground">{s.text}</p>
              </div>
            </li>
          )
        })}
      </ol>

      {(article.shots ?? []).some((s) => gen?.shots[s.id]) && (
        <>
          <H className={title}>Outras partes da tela</H>
          <div className="space-y-6">
            {(article.shots ?? []).map((s) => {
              const g = gen?.shots[s.id]
              if (!g) return null
              const m = g.marks.flatMap((x, i) => (x.box ? [{ n: i + 1, label: x.label, box: x.box }] : []))
              return (
                <div key={s.id}>
                  <AnnotatedImage src={imageOf(article.slug, s.id)} alt={s.caption} w={g.w} h={g.h} marks={m} caption={s.caption} />
                  {m.length > 0 && (
                    <ol className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      {m.map((x) => <li key={x.n}><strong className="text-red-600">{x.n}</strong> {x.label}</li>)}
                    </ol>
                  )}
                </div>
              )
            })}
          </div>
        </>
      )}

      {article.glossary && article.glossary.length > 0 && (
        <>
          <H className={title}>O que significa cada informação</H>
          <dl className="divide-y rounded-lg border text-sm">
            {article.glossary.map((g) => (
              <div key={g.term} className="break-inside-avoid gap-4 p-3 sm:flex">
                <dt className="shrink-0 font-medium sm:w-48">{g.term}</dt>
                <dd className="text-muted-foreground">{g.meaning}</dd>
              </div>
            ))}
          </dl>
        </>
      )}

      {article.tips && article.tips.length > 0 && (
        <>
          <H className={title}>Dicas</H>
          <ul className="space-y-2 text-sm">
            {article.tips.map((t) => (
              <li key={t} className="flex gap-2"><Lightbulb className="mt-0.5 size-4 shrink-0 text-amber-500" aria-hidden /> {t}</li>
            ))}
          </ul>
        </>
      )}

      {article.problems && article.problems.length > 0 && (
        <>
          <H className={title}>Se algo não der certo</H>
          <div className="space-y-2">
            {article.problems.map((p) => (
              <details key={p.question} open={print} className="rounded-lg border p-3 text-sm">
                <summary className="cursor-pointer font-medium"><TriangleAlert className="mr-1.5 inline size-4 text-amber-600" aria-hidden />{p.question}</summary>
                <p className="mt-2 text-muted-foreground">{p.answer}</p>
              </details>
            ))}
          </div>
        </>
      )}

      {article.dataSource && (
        <p className="mt-6 flex gap-2 rounded-lg bg-muted/60 p-3 text-xs text-muted-foreground">
          <Clock className="mt-0.5 size-3.5 shrink-0" aria-hidden /> <span><strong className="text-foreground">De onde vêm os dados:</strong> {article.dataSource}</span>
        </p>
      )}

      {gen?.elements && Object.keys(gen.elements).length > 0 && !print && (
        <details className="mt-4 rounded-lg border p-3 text-sm">
          <summary className="cursor-pointer font-medium">Tudo o que existe nesta tela (lista automática)</summary>
          <dl className="mt-3 space-y-2 text-xs">
            {(Object.keys(ELEMENT_LABEL) as (keyof typeof ELEMENT_LABEL)[]).map((k) => {
              const items = gen.elements?.[k]
              if (!items?.length) return null
              return (
                <div key={k}>
                  <dt className="font-medium">{ELEMENT_LABEL[k]}</dt>
                  <dd className="mt-1 flex flex-wrap gap-1">{items.map((x) => <span key={x} className="rounded border bg-muted/50 px-1.5 py-0.5">{x}</span>)}</dd>
                </div>
              )
            })}
          </dl>
        </details>
      )}

      {article.related && article.related.length > 0 && !print && (
        <>
          <H className={title}>Veja também</H>
          <div className="flex flex-wrap gap-2">
            {article.related.map((r) => {
              const a = BY_SLUG.get(r)
              return a ? <Link key={r} to={helpPath(r)} className="rounded-full border px-3 py-1 text-sm hover:bg-muted">{a.title}</Link> : null
            })}
          </div>
        </>
      )}
    </div>
  )
}
