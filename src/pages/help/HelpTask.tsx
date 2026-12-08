import { Link, Navigate, useParams } from 'react-router-dom'
import { ArrowLeft, Clock, ExternalLink } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { AnnotatedImage } from '@/components/help/AnnotatedImage'
import { BY_SLUG, generated, helpPath, imageOf } from '@/help/data'
import { TASKS } from '@/help/tasks'

export default function HelpTask() {
  const { slug = '' } = useParams()
  const task = TASKS.find((t) => t.slug === slug)
  if (!task) return <Navigate to="/ajuda" replace />
  return (
    <AppShell title={task.title} subtitle="Ajuda · Tarefa passo a passo">
      <Link to="/ajuda" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" aria-hidden /> Central de ajuda</Link>
      <div className="mt-4 max-w-4xl">
        <p className="text-lg leading-snug">{task.summary}</p>
        <p className="mt-2 inline-flex items-center gap-1 text-xs text-muted-foreground"><Clock className="size-3.5" aria-hidden /> Cerca de {task.minutes} min</p>
        <ol className="mt-6 space-y-8">
          {task.steps.map((s, i) => {
            const a = s.article ? BY_SLUG.get(s.article) : undefined
            const gen = s.article ? generated.articles[s.article] : undefined
            const shot = s.shot ? gen?.shots[s.shot] : undefined
            const img = s.shot ? shot : gen
            const marks = !s.shot && s.mark !== undefined && gen?.marks[String(s.mark)] ? [{ n: i + 1, label: s.title, box: gen.marks[String(s.mark)]! }] : []
            return (
              <li key={s.title} className="flex gap-4">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <h2 className="font-semibold">{s.title}</h2>
                  <p className="mt-1 text-sm text-muted-foreground">{s.text}</p>
                  {a && (
                    <p className="mt-1.5 flex flex-wrap gap-3 text-xs">
                      {!a.route.includes(':') && <Link to={a.route} className="inline-flex items-center gap-1 text-sky-600 hover:underline"><ExternalLink className="size-3" aria-hidden /> Abrir {a.title}</Link>}
                      <Link to={helpPath(a.slug)} className="text-sky-600 hover:underline">Guia completo</Link>
                    </p>
                  )}
                  {s.article && img && !s.noImage && (
                    <div className="mt-3"><AnnotatedImage src={imageOf(s.article, s.shot)} alt={s.title} w={img.w} h={img.h} marks={marks} /></div>
                  )}
                </div>
              </li>
            )
          })}
        </ol>
        {task.done && <p className="mt-8 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200"><strong>Pronto quando:</strong> {task.done}</p>}
      </div>
    </AppShell>
  )
}
