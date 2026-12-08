import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Copy, Ban } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { getGbpShareLinks, revokeGbpShareLink } from '@/lib/api'
import { formatRelativeTime } from '@/lib/period'
import brand from '@/lib/gbp/brand.config.json'

type Status = 'active' | 'expired' | 'revoked'

function statusOf(link: { expires_at: string; revoked_at: string | null }): Status {
  if (link.revoked_at) return 'revoked'
  if (new Date(link.expires_at).getTime() <= Date.now()) return 'expired'
  return 'active'
}

const STATUS_LABEL: Record<Status, string> = { active: 'Ativo', expired: 'Expirado', revoked: 'Revogado' }
const STATUS_CLASS: Record<Status, string> = {
  active: 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300',
  expired: 'border-gray-300 bg-gray-50 text-gray-600 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300',
  revoked: 'border-red-300 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300',
}

export function ShareLinks({ locationId }: { locationId: number }) {
  const queryClient = useQueryClient()
  const [copiedId, setCopiedId] = useState<number | null>(null)
  const links = useQuery({ queryKey: ['gbp-share-links', locationId], queryFn: () => getGbpShareLinks(locationId), enabled: Number.isFinite(locationId) })
  const revoke = useMutation({
    mutationFn: (id: number) => revokeGbpShareLink(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['gbp-share-links', locationId] }),
  })

  if (links.isLoading) return <Skeleton className="h-24 w-full rounded-lg" />
  const list = links.data ?? []

  return (
    <section aria-labelledby="share-title" className="rounded-lg border bg-card p-4 sm:p-6 print:hidden">
      <h2 id="share-title" className="mb-3 text-base font-semibold">
        Links compartilhados
      </h2>
      {list.length === 0 && <p className="text-sm text-muted-foreground">Nenhum link gerado para este perfil.</p>}
      <ul className="divide-y">
        {list.map((link) => {
          const status = statusOf(link)
          const url = `${window.location.origin}/gbp-report/${link.token}`
          return (
            <li key={link.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${STATUS_CLASS[status]}`}>{STATUS_LABEL[status]}</span>
                  <span className="text-xs text-muted-foreground">
                    Criado {formatRelativeTime(link.created_at)} · {status === 'active' ? 'expira' : 'expirou'}{' '}
                    {new Date(link.expires_at).toLocaleDateString('pt-BR')}
                  </span>
                </div>
                <div className="truncate text-xs text-muted-foreground" title={url}>
                  {brand.agencyName}: /gbp-report/…{link.token.slice(-8)}
                </div>
              </div>
              {status === 'active' && (
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={async () => {
                      await navigator.clipboard.writeText(url)
                      setCopiedId(link.id)
                      window.setTimeout(() => setCopiedId(null), 2000)
                    }}
                  >
                    <Copy className="size-3.5" aria-hidden /> {copiedId === link.id ? 'Copiado' : 'Copiar'}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={revoke.isPending}
                    onClick={() => {
                      if (window.confirm('Revogar este link? Quem tiver o endereço deixa de ver o relatório.')) revoke.mutate(link.id)
                    }}
                  >
                    <Ban className="size-3.5" aria-hidden /> Revogar
                  </Button>
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
