import { Link, Navigate, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, ExternalLink } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { ArticleBody } from '@/components/help/ArticleBody'
import { Button } from '@/components/ui/button'
import { ARTICLES, BY_SLUG, helpPath } from '@/help/data'

export default function HelpScreen() {
  const { slug = '' } = useParams()
  const article = BY_SLUG.get(slug)
  if (!article) return <Navigate to="/ajuda" replace />
  const siblings = ARTICLES.filter((a) => a.module === article.module)
  const i = siblings.findIndex((a) => a.slug === slug)
  const prev = siblings[i - 1]
  const next = siblings[i + 1]
  const direct = !article.route.includes(':') && article.slug !== 'login'

  return (
    <AppShell
      title={article.title}
      subtitle={`Ajuda · ${article.module}`}
      actions={direct ? <Button variant="outline" size="sm" render={<Link to={article.route} />}><ExternalLink className="size-3.5" aria-hidden /> Abrir a tela</Button> : undefined}
    >
      <Link to="/ajuda" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" aria-hidden /> Central de ajuda</Link>
      <div className="mt-4 gap-10 lg:grid lg:grid-cols-[minmax(0,1fr)_220px]">
        <div key={slug}>
          <p className="max-w-3xl text-lg leading-snug">{article.summary}</p>
          <p className="mt-2 text-xs text-muted-foreground">
            Quem acessa: {article.access} · Endereço: <code className="rounded bg-muted px-1">{article.route}</code>
          </p>
          <ArticleBody article={article} />
          <nav className="mt-10 flex max-w-4xl justify-between gap-3 border-t pt-4 text-sm" aria-label="Outros guias da área">
            {prev ? <Link to={helpPath(prev.slug)} className="inline-flex items-center gap-1 hover:underline"><ArrowLeft className="size-4" aria-hidden /> {prev.title}</Link> : <span />}
            {next && <Link to={helpPath(next.slug)} className="inline-flex items-center gap-1 text-right hover:underline">{next.title} <ArrowRight className="size-4" aria-hidden /></Link>}
          </nav>
        </div>
        <aside className="hidden lg:block">
          <div className="sticky top-0">
            <p className="mb-2 text-xs font-semibold text-muted-foreground">{article.module}</p>
            <ul className="space-y-1 text-sm">
              {siblings.map((a) => (
                <li key={a.slug}>
                  <Link to={helpPath(a.slug)} aria-current={a.slug === slug ? 'page' : undefined} className={`block rounded px-2 py-1 ${a.slug === slug ? 'bg-muted font-medium' : 'text-muted-foreground hover:bg-muted/50'}`}>{a.title}</Link>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </AppShell>
  )
}
