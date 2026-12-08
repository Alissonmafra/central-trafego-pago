import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowDown, ArrowLeft, ArrowRight, BookOpen, ExternalLink } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { Input } from '@/components/ui/input'
import { ARTICLES, MODULES, generated, helpPath, imageOf } from '@/help/data'
import { AUTOMATIONS } from '@/help/automations'

const FLOW: { title: string; items: string[] }[] = [
  { title: '1. De onde vem', items: ['Meta Ads', 'Google Ads', 'GA4', 'Google Meu Negócio', 'Instagram e Facebook', 'CRM e planilhas', 'WhatsApp'] },
  { title: '2. A Central organiza', items: ['Sincroniza sozinha', 'Liga cada conta ao cliente', 'Calcula resultados e custos', 'Procura problemas', 'Escreve análises com IA'] },
  { title: '3. O que você faz', items: ['Acompanha status e alertas', 'Analisa campanhas e criativos', 'Publica e aprova postagens', 'Responde avaliações', 'Envia relatórios'] },
  { title: '4. O que o cliente recebe', items: ['Relatório por link', 'Relatório no WhatsApp', 'Postagens no Google e nas redes', 'Respostas às avaliações'] },
]

export default function HelpAtlas() {
  const [q, setQ] = useState('')
  const [mod, setMod] = useState('Todas')
  const list = useMemo(() => {
    const n = q.trim().toLowerCase()
    return ARTICLES.filter((a) => (mod === 'Todas' || a.module === mod) && (!n || (a.title + a.summary + a.route).toLowerCase().includes(n)))
  }, [q, mod])

  return (
    <AppShell title="Atlas do sistema" subtitle="O mapa da Central: todas as telas, de onde vêm os dados e o que roda sozinho">
      <Link to="/ajuda" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" aria-hidden /> Central de ajuda</Link>

      <section className="mt-4">
        <h2 className="mb-3 text-base font-semibold">Como a Central funciona</h2>
        <ol className="flex flex-col items-stretch gap-2 xl:flex-row">
          {FLOW.map((f, i) => (
            <li key={f.title} className="flex flex-1 flex-col items-stretch gap-2 xl:flex-row xl:items-center">
              <div className="h-full flex-1 rounded-lg border bg-card p-4">
                <p className="font-semibold">{f.title}</p>
                <ul className="mt-2 space-y-1 text-sm text-muted-foreground">{f.items.map((x) => <li key={x}>{x}</li>)}</ul>
              </div>
              {i < FLOW.length - 1 && (
                <>
                  <ArrowRight className="hidden size-5 shrink-0 text-muted-foreground xl:block" aria-hidden />
                  <ArrowDown className="mx-auto size-5 shrink-0 text-muted-foreground xl:hidden" aria-hidden />
                </>
              )}
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-8">
        <h2 className="mb-3 text-base font-semibold">O que roda sozinho</h2>
        <div className="grid gap-4 lg:grid-cols-3">
          {(['De hora em hora ou menos', 'Todo dia', 'Toda semana', 'Todo mês'] as const).map((g) => (
            <div key={g} className="rounded-lg border p-4">
              <h3 className="mb-2 font-semibold">{g}</h3>
              <dl className="space-y-2 text-sm">
                {AUTOMATIONS.filter((a) => a.group === g).map((a) => (
                  <div key={a.when + a.what}><dt className="font-medium">{a.when}</dt><dd className="text-muted-foreground">{a.what}</dd></div>
                ))}
              </dl>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-8">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <h2 className="text-base font-semibold">Mapa das telas</h2>
          <Input className="h-8 w-56" placeholder="Filtrar telas" aria-label="Filtrar telas" value={q} onChange={(e) => setQ(e.target.value)} />
          <select className="h-8 rounded-md border bg-background px-2 text-sm" value={mod} onChange={(e) => setMod(e.target.value)} aria-label="Área">
            {['Todas', ...MODULES.map((m) => m.name)].map((m) => <option key={m}>{m}</option>)}
          </select>
          <span className="text-xs text-muted-foreground">{list.length} tela(s)</span>
        </div>
        {MODULES.map((m) => {
          const items = list.filter((a) => a.module === m.name)
          if (items.length === 0) return null
          return (
            <div key={m.name} className="mb-8">
              <h3 className="mb-3 flex items-center gap-2 font-semibold"><span className={`size-2.5 rounded-full ${m.color}`} aria-hidden /> {m.name}</h3>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                {items.map((a) => (
                  <article key={a.slug} className="flex flex-col overflow-hidden rounded-lg border bg-card">
                    <Link to={helpPath(a.slug)} className="block aspect-[16/10] overflow-hidden border-b bg-muted" aria-label={`Guia: ${a.title}`}>
                      {generated.articles[a.slug] && <img src={imageOf(a.slug)} alt="" loading="lazy" className="h-full w-full object-cover object-top transition-transform hover:scale-[1.02]" />}
                    </Link>
                    <div className="flex flex-1 flex-col p-3">
                      <p className="font-medium">{a.title}</p>
                      <p className="mt-1 flex-1 text-xs text-muted-foreground">{a.summary}</p>
                      {a.access !== 'Todos' && <p className="mt-2 text-[11px] font-medium text-amber-700">{a.access}</p>}
                      <div className="mt-2 flex gap-3 text-xs">
                        <Link to={helpPath(a.slug)} className="inline-flex items-center gap-1 text-sky-600 hover:underline"><BookOpen className="size-3" aria-hidden /> Guia</Link>
                        {!a.route.includes(':') && a.slug !== 'login' && <Link to={a.route} className="inline-flex items-center gap-1 text-sky-600 hover:underline"><ExternalLink className="size-3" aria-hidden /> Abrir</Link>}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          )
        })}
      </section>
    </AppShell>
  )
}
