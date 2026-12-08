import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Check, ExternalLink, X } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { getGbpPostsToReview, reviewGbpAutoPost } from '@/lib/api'
import type { GbpPostReview } from '@/types'

const MAX = 1500
const DATE_FMT = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'America/Sao_Paulo' })

function ReviewCard({ post }: { post: GbpPostReview }) {
  const queryClient = useQueryClient()
  const [text, setText] = useState(post.summary ?? '')
  const review = useMutation({
    mutationFn: (approve: boolean) => reviewGbpAutoPost(post.id, approve, approve ? text : null),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['gbp-posts-review'] }),
  })
  const length = text.trim().length
  const invalid = length === 0 || length > MAX

  return (
    <article className="overflow-hidden rounded-lg border bg-card md:flex">
      <div className="flex shrink-0 items-center justify-center bg-muted md:w-72">
        {!post.image_url && <p className="p-6 text-center text-xs text-muted-foreground">Sem foto: vai só o texto</p>}
        {post.image_url && (
          <a href={post.image_url} target="_blank" rel="noreferrer" title="Abrir a foto em tamanho real">
            <img src={post.image_url} alt={`Foto da postagem de ${post.location_title}`} loading="lazy" className="max-h-96 w-full object-contain" />
          </a>
        )}
      </div>
      <div className="min-w-0 flex-1 space-y-3 p-4">
        <div>
          <h2 className="font-semibold leading-tight">{post.location_title}</h2>
          <p className="text-xs text-muted-foreground">
            {[post.client_name, post.locality].filter(Boolean).join(' · ')}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {post.origem === 'ia' && <span className="mr-1 rounded-full border border-violet-200 bg-violet-50 px-2 py-0.5 font-medium text-violet-700">Criada por IA</span>}
            {post.origem === 'ia' && 'Foto do próprio perfil no Google e texto feito a partir da descrição.'}
            {post.instagram_username && <>Instagram @{post.instagram_username}</>}
            {post.instagram_posted_at && <> · publicado em {DATE_FMT.format(new Date(post.instagram_posted_at))}</>}
            {post.instagram_permalink && (
              <a href={post.instagram_permalink} target="_blank" rel="noreferrer" className="ml-2 inline-flex items-center gap-1 text-sky-600 hover:underline">
                Ver original <ExternalLink className="size-3" aria-hidden />
              </a>
            )}
          </p>
        </div>

        <div>
          <label htmlFor={`texto-${post.id}`} className="mb-1 block text-xs font-medium text-muted-foreground">
            Texto que vai para o Google (pode editar)
          </label>
          <textarea
            id={`texto-${post.id}`}
            className="w-full rounded-md border bg-background p-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            rows={6}
            value={text}
            disabled={review.isPending}
            onChange={(e) => setText(e.target.value)}
          />
          <div className={`text-right text-[11px] ${length > MAX ? 'text-red-600' : 'text-muted-foreground'}`}>{length}/{MAX}</div>
        </div>

        {post.instagram_caption && (
          <details className="text-xs text-muted-foreground">
            <summary className="cursor-pointer">Legenda original do Instagram</summary>
            <p className="mt-2 whitespace-pre-line">{post.instagram_caption}</p>
          </details>
        )}

        {review.isError && <p role="alert" className="text-xs text-red-600">Não foi possível salvar. Atualize a página e tente de novo.</p>}
        <div className="flex flex-wrap gap-2">
          <Button type="button" disabled={review.isPending || invalid} onClick={() => review.mutate(true)}>
            <Check className="size-4" aria-hidden /> Aprovar e publicar
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={review.isPending}
            onClick={() => {
              if (window.confirm(`Rejeitar a postagem de ${post.location_title}? Essa foto não será sugerida de novo.`)) review.mutate(false)
            }}
          >
            <X className="size-4" aria-hidden /> Rejeitar
          </Button>
        </div>
      </div>
    </article>
  )
}

export default function GbpApprovePosts() {
  const posts = useQuery({ queryKey: ['gbp-posts-review'], queryFn: getGbpPostsToReview, refetchInterval: 60_000 })

  return (
    <AppShell title="Aprovar postagens" subtitle="Postagens automáticas esperando revisão antes de ir para o Google Meu Negócio">
      <Link to="/gbp" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Google Meu Negócio
      </Link>
      <p className="mb-4 text-sm text-muted-foreground">
        O robô prepara as postagens de segunda a sexta às 9h, para quem está abaixo da meta do mês e sem postagem há 6 dias: do Instagram do cliente ou, sem foto recente, criadas por IA com fotos do perfil. Nada é publicado sem aprovação; depois de aprovada, a postagem sai em 1 a 2 minutos.
      </p>

      {posts.isLoading && <Skeleton className="h-96 w-full rounded-lg" />}
      {posts.isError && <p className="text-sm text-red-600">Não foi possível carregar as postagens.</p>}
      {posts.data?.length === 0 && (
        <div className="rounded-lg border py-16 text-center text-sm text-muted-foreground">Nenhuma postagem esperando aprovação.</div>
      )}
      <div className="space-y-4">
        {posts.data?.map((p) => <ReviewCard key={p.id} post={p} />)}
      </div>
    </AppShell>
  )
}
