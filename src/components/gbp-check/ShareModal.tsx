import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Link2 } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { createGbpShareLink } from '@/lib/api'
import { ShareLinks } from '@/components/gbp-check/ShareLinks'

// Compartilhar (doc 25, §1.3-6). A referência tem link + código de acesso separado; aqui só o link,
// porque o link público ainda não tem coluna de código no banco — ficaria fingindo uma trava que não existe.
export function ShareModal({ open, onOpenChange, locationId }: { open: boolean; onOpenChange: (v: boolean) => void; locationId: number }) {
  const queryClient = useQueryClient()
  const [copied, setCopied] = useState(false)

  const create = useMutation({
    mutationFn: async () => {
      const link = await createGbpShareLink(locationId, 30)
      const url = `${window.location.origin}/gbp-report/${link.token}`
      await navigator.clipboard.writeText(url)
      return link
    },
    onSuccess: () => {
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2500)
      queryClient.invalidateQueries({ queryKey: ['gbp-share-links', locationId] })
    },
  })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Compartilhar análise de saúde completa</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Gera um link público, somente leitura, válido por 30 dias. Quem tiver o link vê o relatório sem precisar de login.
          </p>
          <Button className="w-full" disabled={create.isPending} onClick={() => create.mutate()}>
            <Link2 className="size-4" aria-hidden /> {copied ? 'Link copiado!' : 'Gerar novo link'}
          </Button>
          {create.isError && <p role="alert" className="text-xs text-red-600">Não foi possível gerar o link. Tente novamente.</p>}
          <ShareLinks locationId={locationId} />
        </div>
      </DialogContent>
    </Dialog>
  )
}
