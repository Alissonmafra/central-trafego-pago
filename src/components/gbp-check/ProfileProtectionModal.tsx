import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ShieldCheck, ShieldOff } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { getGbpLocationSettings, saveGbpProfileProtection } from '@/lib/api'

const PROTECTED_FIELDS = ['Nome do negócio', 'Endereço', 'Telefone', 'Categoria principal', 'Horário de funcionamento', 'Website']

// Proteção do perfil (doc 25, §1.3-3). O histórico de tentativas revertidas depende de um job no
// servidor que ainda não existe neste sistema — por isso a seção fica com o estado vazio, sem inventar dados.
export function ProfileProtectionModal({ open, onOpenChange, locationId }: { open: boolean; onOpenChange: (v: boolean) => void; locationId: number }) {
  const queryClient = useQueryClient()
  const settings = useQuery({ queryKey: ['gbp-location-settings', locationId], queryFn: () => getGbpLocationSettings(locationId), enabled: open })
  const enabled = settings.data?.profile_protection === true

  const toggle = useMutation({
    mutationFn: () => saveGbpProfileProtection(locationId, !enabled),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['gbp-location-settings', locationId] }),
  })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Proteção do perfil</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 text-sm">
          <p className="text-muted-foreground">
            Com a proteção ativa, acompanhamos os campos abaixo. Para atualizar algo manualmente no Google, desative a proteção, edite e reative
            depois.
          </p>
          <Button
            variant={enabled ? 'default' : 'outline'}
            className="w-full"
            aria-pressed={enabled}
            disabled={settings.isLoading || toggle.isPending}
            onClick={() => toggle.mutate()}
          >
            {enabled ? <ShieldCheck className="size-4" aria-hidden /> : <ShieldOff className="size-4" aria-hidden />}
            {enabled ? 'Proteção ativada' : 'Proteção desativada'}
          </Button>
          {toggle.isError && <p role="alert" className="text-xs text-red-600">Não foi possível salvar. Tente novamente.</p>}

          <div>
            <h3 className="mb-2 text-xs font-semibold uppercase text-muted-foreground">Informações protegidas</h3>
            <ul className="grid grid-cols-2 gap-1.5 text-xs">
              {PROTECTED_FIELDS.map((f) => (
                <li key={f} className="rounded-md bg-muted/50 px-2 py-1">{f}</li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="mb-2 text-xs font-semibold uppercase text-muted-foreground">Histórico de proteção</h3>
            <p className="text-xs text-muted-foreground">
              Ainda sem histórico. Quando o sistema detectar e revertir uma alteração feita fora daqui, ela aparece aqui com data e campo.
            </p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
