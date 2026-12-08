import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Sparkles, Copy, Send, Wand2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { createGbpAction, getGbpAiJobs } from '@/lib/api'
import { useAiJob } from '@/hooks/useAiJob'
import { formatRelativeTime } from '@/lib/period'

const MAX = 750

// Sugerir/melhorar descrição com IA (doc 25, §1.1 e §1.4): botão roxo no painel lateral, abre modal.
export function DescriptionAssistant({ locationId, currentDescription }: { locationId: number; currentDescription: string | null }) {
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [extra, setExtra] = useState('')
  const [draft, setDraft] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<string | null>(null)
  const ai = useAiJob((job) => {
    const text = String((job.result as { description?: string } | null)?.description ?? '')
    if (text) setDraft(text.slice(0, MAX))
  })
  const history = useQuery({
    queryKey: ['gbp-description-history', locationId],
    queryFn: () => getGbpAiJobs(locationId, 'description'),
    enabled: open,
  })
  const publish = useMutation({
    mutationFn: (text: string) => createGbpAction(locationId, 'profile_update', null, { description: text }),
    onSuccess: () => {
      setFeedback('Descrição enviada para a fila. Aparece no perfil em até 1 minuto.')
      queryClient.invalidateQueries({ queryKey: ['gbp-actions', locationId] })
    },
    onError: () => setFeedback('Não foi possível enviar a descrição. Tente novamente.'),
  })

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex h-10 w-full items-center justify-center gap-2 rounded-full text-[13px] font-semibold text-white"
        style={{ background: 'linear-gradient(135deg,#9D5CFF,#7C3AED)' }}
      >
        <Sparkles className="size-3.5" aria-hidden /> Sugerir ou melhorar descrição
      </button>
    )
  }

  const past = (history.data ?? []).filter((j) => j.status === 'done' && (j.result as { description?: string } | null)?.description)

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-h-[85vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Descrição sugerida pela IA</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
      <p className="text-xs text-muted-foreground">
        Atual: {currentDescription ? `${currentDescription.length} caracteres` : 'sem descrição'}. A sugestão tem no máximo {MAX} caracteres e só é publicada depois da sua confirmação.
      </p>

      <label className="block text-xs text-muted-foreground">
        Informações extras do negócio (opcional)
        <textarea
          className="mt-1 w-full rounded-md border bg-background p-2 text-sm"
          rows={3}
          maxLength={1000}
          placeholder="Ex: 20 anos de mercado, atendimento a domicílio, entrega grátis acima de R$ 100"
          value={extra}
          onChange={(e) => setExtra(e.target.value)}
        />
      </label>

      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          disabled={ai.running}
          onClick={() => { setDraft(null); ai.start(locationId, 'description', { mode: 'new', extra_info: extra.trim() || undefined }) }}
        >
          <Sparkles className="size-3.5" aria-hidden /> {ai.running ? 'Gerando…' : 'Sugerir nova descrição'}
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={ai.running || !currentDescription}
          onClick={() => { setDraft(null); ai.start(locationId, 'description', { mode: 'improve', current_description: currentDescription, extra_info: extra.trim() || undefined }) }}
        >
          <Wand2 className="size-3.5" aria-hidden /> Melhorar descrição atual
        </Button>
      </div>
      {ai.error && <p role="alert" className="text-xs text-red-600">{ai.error}</p>}

      {draft && (
        <div className="space-y-2">
          <textarea className="w-full rounded-md border bg-background p-2 text-sm" rows={6} maxLength={MAX} value={draft} onChange={(e) => setDraft(e.target.value)} aria-label="Sugestão de descrição" />
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>{draft.length}/{MAX} caracteres</span>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => navigator.clipboard.writeText(draft)}><Copy className="size-3.5" aria-hidden /> Copiar</Button>
              <Button size="sm" disabled={publish.isPending || draft.trim().length < 50}
                onClick={() => { if (window.confirm('Publicar esta descrição no perfil do Google?')) publish.mutate(draft.trim()) }}>
                <Send className="size-3.5" aria-hidden /> Publicar no perfil
              </Button>
            </div>
          </div>
        </div>
      )}
      {feedback && <p className="text-xs text-muted-foreground" aria-live="polite">{feedback}</p>}

      {past.length > 0 && (
        <div>
          <h3 className="mb-2 text-xs font-semibold uppercase text-muted-foreground">Sugestões anteriores</h3>
          <ul className="space-y-2">
            {past.slice(0, 8).map((j) => (
              <li key={j.id} className="rounded-md bg-muted/60 p-2 text-xs">
                <div className="mb-1 flex justify-between text-muted-foreground">
                  <span>{formatRelativeTime(j.created_at)}</span>
                  <button type="button" className="text-primary hover:underline" onClick={() => setDraft(String((j.result as { description?: string }).description ?? '').slice(0, MAX))}>Usar esta</button>
                </div>
                <p className="line-clamp-3">{(j.result as { description?: string }).description}</p>
              </li>
            ))}
          </ul>
        </div>
      )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
