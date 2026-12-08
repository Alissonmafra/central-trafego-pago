import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Camera as Instagram } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { removeGbpExternalInstagram, setGbpExternalInstagram } from '@/lib/api'
import type { GbpPostsMonthRow } from '@/types'

/** Situação do Instagram que alimenta as postagens automáticas do local. */
export function instagramSourceText(r: GbpPostsMonthRow): { label: string; detail: string; tone: 'ok' | 'error' | 'muted' } {
  if (r.external_instagram) {
    if (r.external_ok === false) return { label: `@${r.external_instagram}`, detail: r.external_error ?? 'Falha ao ler o perfil', tone: 'error' }
    if (r.external_ok == null) return { label: `@${r.external_instagram}`, detail: 'Buscando postagens… (até 10 min)', tone: 'muted' }
    return { label: `@${r.external_instagram}`, detail: `Fora da BM · ${r.external_recent_posts ?? 0} post(s) em 30 dias`, tone: 'ok' }
  }
  if (r.bm_instagram) return { label: r.bm_instagram.split(', ').map((u) => `@${u}`).join(', '), detail: 'Da BM', tone: 'ok' }
  return { label: 'Sem Instagram', detail: 'Clique para vincular', tone: 'muted' }
}

export function ExternalInstagramDialog({ row, onClose }: { row: GbpPostsMonthRow; onClose: () => void }) {
  const qc = useQueryClient()
  const [value, setValue] = useState(row.external_instagram ? `@${row.external_instagram}` : '')
  const [error, setError] = useState<string | null>(null)
  const refresh = () => qc.invalidateQueries({ queryKey: ['gbp-posts-this-month'] })

  const save = useMutation({
    mutationFn: () => setGbpExternalInstagram(row.gmb_location_id, value),
    onSuccess: () => {
      refresh()
      onClose()
    },
    onError: (e) => setError(e instanceof Error ? e.message : 'Não foi possível salvar.'),
  })
  const remove = useMutation({
    mutationFn: () => removeGbpExternalInstagram(row.gmb_location_id),
    onSuccess: () => {
      refresh()
      onClose()
    },
    onError: () => setError('Não foi possível remover. Tente de novo.'),
  })
  const busy = save.isPending || remove.isPending

  return (
    <Dialog open onOpenChange={(v) => !v && !busy && onClose()}>
      <DialogContent className="max-w-md">
        <DialogTitle className="flex items-center gap-2">
          <Instagram className="size-4" aria-hidden /> Instagram das postagens — {row.location_title}
        </DialogTitle>
        <p className="text-sm text-muted-foreground">
          As postagens automáticas do Google usam as fotos e legendas deste Instagram. Use quando o Instagram do cliente
          não está na sua BM: basta o @ ou o link do perfil.
          {row.bm_instagram && <> Hoje o local usa o da BM: <strong>{row.bm_instagram.split(', ').map((u) => `@${u}`).join(', ')}</strong>.</>}
        </p>
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault()
            setError(null)
            if (value.trim()) save.mutate()
          }}
        >
          <Input autoFocus placeholder="@perfil ou instagram.com/perfil" value={value} onChange={(e) => setValue(e.target.value)} disabled={busy} />
          <p className="text-xs text-muted-foreground">
            Precisa ser conta comercial ou de criador (a Meta só libera a leitura dessas). As postagens aparecem em até 10 minutos.
          </p>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div>
              {row.external_instagram && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="text-red-600 hover:text-red-700"
                  disabled={busy}
                  onClick={() => {
                    if (window.confirm(`Desvincular @${row.external_instagram}? ${row.bm_instagram ? 'O local volta a usar o Instagram da BM.' : 'O local fica sem Instagram para as postagens automáticas.'}`)) remove.mutate()
                  }}
                >
                  Desvincular
                </Button>
              )}
            </div>
            <Button type="submit" size="sm" disabled={busy || !value.trim()}>
              Salvar
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
