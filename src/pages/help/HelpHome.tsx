import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, BookOpen, Map as MapIcon, Printer, Search } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { Input } from '@/components/ui/input'
import { ARTICLES, MODULES, generated, helpPath, imageOf, searchArticles } from '@/help/data'
import { TASKS } from '@/help/tasks'

const DATE = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeZone: 'America/Sao_Paulo' })

export default function HelpHome() {
  const [q, setQ] = useState('')
  const [faqModule, setFaqModule] = useState<string>('Todos')
  const results = useMemo(() => searchArticles(q), [q])
  const tasks = useMemo(() => {
    const n = q.trim().toLowerCase()
    return n.length > 1 ? TASKS.filter((t) => (t.title + ' ' + t.summary).toLowerCase().includes(n)) : []
  }, [q])
  const faqs = useMemo(
    () => ARTICLES.flatMap((a) => (a.problems ?? []).map((p) => ({ ...p, a }))).filter((f) => faqModule === 'Todos' || f.a.module === faqModule),
    [faqModule],
  )
  const searching = q.trim().length > 1

  return (
    <AppShell title="Central de ajuda" subtitle="Como usar cada tela da Central, com imagens e passo a passo">
      <section className="rounded-xl border bg-card p-6 text-center">
        <h2 className="text-xl font-semibold">O que você quer fazer?</h2>
        <div className="relative mx-auto mt-4 max-w-xl">
          <Search className="absolute left-3 top-3 size-4 text-muted-foreground" aria-hidden />
          <Input autoFocus className="h-10 pl-9" placeholder="Ex.: aprovar postagem, custo por resultado, capa do vídeo" aria-label="Buscar na ajuda" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="mt-4 flex flex-wrap justify-center gap-2 text-sm">
          <Link to="/ajuda/atlas" className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 hover:bg-muted"><MapIcon className="size-4" aria-hidden /> Atlas do sistema</Link>
          <Link to="/ajuda/manual" className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 hover:bg-muted"><Printer className="size-4" aria-hidden /> Manual completo</Link>
        </div>
      </section>

      {searching ? (
        <section className="mt-6" aria-live="polite">
          <h2 className="mb-3 text-sm font-semibold text-muted-foreground">{results.length + tasks.length} resultado(s)</h2>
          {results.length + tasks.length === 0 && <p className="rounded-lg border py-10 text-center text-sm text-muted-foreground">Nada encontrado. Tente outra palavra ou abra o Atlas do sistema.</p>}
          <div className="grid gap-3 md:grid-cols-2">
            {tasks.map((t) => (
              <Link key={t.slug} to={`/ajuda/tarefa/${t.slug}`} className="rounded-lg border p-4 hover:bg-muted/50">
                <p className="text-xs font-medium text-emerald-700">Tarefa</p>
                <p className="font-medium">{t.title}</p>
                <p className="text-sm text-muted-foreground">{t.summary}</p>
              </Link>
            ))}
            {results.map((a) => (
              <Link key={a.slug} to={helpPath(a.slug)} className="flex gap-3 rounded-lg border p-3 hover:bg-muted/50">
                {generated.articles[a.slug] && <img src={imageOf(a.slug)} alt="" loading="lazy" className="h-16 w-24 shrink-0 rounded border object-cover object-top" />}
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">{a.module}</p>
                  <p className="font-medium">{a.title}</p>
                  <p className="line-clamp-2 text-sm text-muted-foreground">{a.summary}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      ) : (
        <>
          <section className="mt-8">
            <h2 className="mb-3 text-base font-semibold">Tarefas mais comuns</h2>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {TASKS.map((t) => (
                <Link key={t.slug} to={`/ajuda/tarefa/${t.slug}`} className="group flex items-start justify-between gap-3 rounded-lg border p-4 hover:bg-muted/50">
                  <div>
                    <p className="font-medium">{t.title}</p>
                    <p className="mt-0.5 text-sm text-muted-foreground">{t.summary}</p>
                  </div>
                  <ArrowRight className="mt-1 size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
                </Link>
              ))}
            </div>
          </section>

          <section className="mt-8">
            <h2 className="mb-3 text-base font-semibold">Guias por área</h2>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {MODULES.map((m) => {
                const list = ARTICLES.filter((a) => a.module === m.name)
                if (list.length === 0) return null
                return (
                  <div key={m.name} className="rounded-lg border p-4">
                    <div className="flex items-center gap-2">
                      <span className={`size-2.5 rounded-full ${m.color}`} aria-hidden />
                      <h3 className="font-semibold">{m.name}</h3>
                      <span className="ml-auto text-xs text-muted-foreground">{list.length}</span>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">{m.description}</p>
                    <ul className="mt-3 space-y-1 text-sm">
                      {list.map((a) => <li key={a.slug}><Link to={helpPath(a.slug)} className="hover:underline">{a.title}</Link></li>)}
                    </ul>
                  </div>
                )
              })}
            </div>
          </section>

          <section className="mt-8">
            <div className="mb-3 flex flex-wrap items-center gap-3">
              <h2 className="text-base font-semibold">Dúvidas frequentes</h2>
              <select className="h-8 rounded-md border bg-background px-2 text-sm" value={faqModule} onChange={(e) => setFaqModule(e.target.value)} aria-label="Filtrar dúvidas por área">
                {['Todos', ...MODULES.map((m) => m.name)].map((m) => <option key={m}>{m}</option>)}
              </select>
            </div>
            <div className="space-y-2">
              {faqs.slice(0, faqModule === 'Todos' ? 14 : 60).map((f) => (
                <details key={f.a.slug + f.question} className="rounded-lg border p-3 text-sm">
                  <summary className="cursor-pointer font-medium">{f.question}</summary>
                  <p className="mt-2 text-muted-foreground">{f.answer}</p>
                  <Link to={helpPath(f.a.slug)} className="mt-2 inline-block text-xs text-sky-600 hover:underline">Abrir o guia: {f.a.title}</Link>
                </details>
              ))}
            </div>
          </section>
        </>
      )}

      <p className="mt-8 flex items-center gap-2 text-xs text-muted-foreground">
        <BookOpen className="size-3.5" aria-hidden /> {ARTICLES.length} guias{generated.generatedAt && ` · imagens atualizadas em ${DATE.format(new Date(generated.generatedAt))}`} · todas as imagens usam dados fictícios
      </p>
    </AppShell>
  )
}
