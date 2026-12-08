import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Printer } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { ArticleBody } from '@/components/help/ArticleBody'
import { Button } from '@/components/ui/button'
import { ARTICLES, MODULES } from '@/help/data'

export default function HelpManual() {
  const [mod, setMod] = useState<string>(MODULES[0]!.name)
  const modules = mod === 'Manual inteiro' ? MODULES : MODULES.filter((m) => m.name === mod)

  async function print() {
    // as imagens carregam aos poucos; antes de imprimir, todas precisam estar prontas
    const imgs = [...document.querySelectorAll<HTMLImageElement>('#manual img')]
    imgs.forEach((i) => { i.loading = 'eager' })
    await Promise.all(imgs.map((i) => (i.complete ? null : i.decode().catch(() => null))))
    window.print()
  }

  return (
    <AppShell title="Manual completo" subtitle="Leia na tela, imprima ou salve em PDF" actions={<Button size="sm" onClick={print}><Printer className="size-3.5" aria-hidden /> Imprimir ou salvar PDF</Button>}>
      <div className="mb-6 flex flex-wrap items-center gap-3 print:hidden">
        <Link to="/ajuda" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" aria-hidden /> Central de ajuda</Link>
        <select className="h-9 rounded-md border bg-background px-2 text-sm" value={mod} onChange={(e) => setMod(e.target.value)} aria-label="Parte do manual">
          {[...MODULES.map((m) => m.name), 'Manual inteiro'].map((m) => <option key={m}>{m}</option>)}
        </select>
      </div>
      <div id="manual">
        <h2 className="text-2xl font-semibold">Manual da Central · {mod === 'Manual inteiro' ? 'completo' : mod}</h2>
        {modules.map((m) => {
          const list = ARTICLES.filter((a) => a.module === m.name)
          if (list.length === 0) return null
          return (
            <section key={m.name} className="mt-6">
              <h2 className="border-b pb-2 text-xl font-semibold">{m.name}</h2>
              <ol className="mt-3 columns-2 list-decimal pl-5 text-sm">{list.map((a) => <li key={a.slug}><a href={`#${a.slug}`} className="hover:underline">{a.title}</a></li>)}</ol>
              {list.map((a) => (
                <article key={a.slug} id={a.slug} className="mt-10 break-before-page">
                  <h2 className="text-lg font-semibold">{a.title}</h2>
                  <p className="mt-1">{a.summary}</p>
                  <ArticleBody article={a} print />
                </article>
              ))}
            </section>
          )
        })}
      </div>
    </AppShell>
  )
}
