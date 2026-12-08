import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { getGbpLocationSettings, saveGbpLocationSetting } from '@/lib/api'

// Opções de localização (doc 25, §1.3-4): reanálise automática, atualização por e-mail e exibição em Gestão de Locais.
function OptionRow({ label, hint, checked, disabled, onChange }: { label: string; hint: string; checked: boolean; disabled: boolean; onChange: () => void }) {
  return (
    <label className="flex items-start justify-between gap-3 rounded-md border p-3 text-sm">
      <span>
        <span className="block font-medium">{label}</span>
        <span className="block text-xs text-muted-foreground">{hint}</span>
      </span>
      <input type="checkbox" className="mt-0.5 size-4 shrink-0" checked={checked} disabled={disabled} onChange={onChange} aria-label={label} />
    </label>
  )
}

export function LocationOptionsModal({ open, onOpenChange, locationId }: { open: boolean; onOpenChange: (v: boolean) => void; locationId: number }) {
  const queryClient = useQueryClient()
  const settings = useQuery({ queryKey: ['gbp-location-settings', locationId], queryFn: () => getGbpLocationSettings(locationId), enabled: open })

  const save = useMutation({
    mutationFn: (args: { field: 'auto_reindex' | 'periodic_report' | 'included_in_management' | 'instagram_auto_post' | 'instagram_auto_post_target'; value: boolean | number }) =>
      saveGbpLocationSetting(locationId, args.field, args.value),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['gbp-location-settings', locationId] }),
  })
  const autoPostOn = settings.data?.instagram_auto_post !== false
  const autoPostTarget = settings.data?.instagram_auto_post_target ?? 4

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Opções de localização</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <OptionRow
            label="Atualizar análise de saúde automaticamente"
            hint="Refaz a análise deste local todo dia quando a última tiver mais de 7 dias."
            checked={settings.data?.auto_reindex === true}
            disabled={settings.isLoading || save.isPending}
            onChange={() => save.mutate({ field: 'auto_reindex', value: !(settings.data?.auto_reindex === true) })}
          />
          <OptionRow
            label="Enviar atualizações por e-mail"
            hint="Manda um resumo da análise periodicamente para os destinatários configurados."
            checked={settings.data?.periodic_report === true}
            disabled={settings.isLoading || save.isPending}
            onChange={() => save.mutate({ field: 'periodic_report', value: !(settings.data?.periodic_report === true) })}
          />
          <OptionRow
            label="Mostrar em Gestão de Locais"
            hint="Inclui este local na visão consolidada de Gestão de Locais."
            checked={settings.data?.included_in_management === true}
            disabled={settings.isLoading || save.isPending}
            onChange={() => save.mutate({ field: 'included_in_management', value: !(settings.data?.included_in_management === true) })}
          />
          <div className="rounded-md border p-3 text-sm">
            <label className="flex items-start justify-between gap-3">
              <span>
                <span className="block font-medium">Postar automaticamente do Instagram</span>
                <span className="block text-xs text-muted-foreground">
                  Toda semana, prepara para publicar aqui uma foto recente do Instagram do cliente com legenda gerada por IA, até atingir a meta mensal abaixo. Nada vai ao ar sem aprovação em "Aprovar postagens".
                </span>
              </span>
              <input
                type="checkbox"
                className="mt-0.5 size-4 shrink-0"
                checked={autoPostOn}
                disabled={settings.isLoading || save.isPending}
                onChange={() => save.mutate({ field: 'instagram_auto_post', value: !autoPostOn })}
                aria-label="Postar automaticamente do Instagram"
              />
            </label>
            {autoPostOn && (
              <label className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
                Meta de postagens por mês
                <input
                  type="number"
                  min={1}
                  max={30}
                  className="h-7 w-16 rounded-md border bg-background px-2 text-sm text-foreground"
                  value={autoPostTarget}
                  disabled={settings.isLoading || save.isPending}
                  onChange={(e) => {
                    const n = Number(e.target.value)
                    if (Number.isFinite(n) && n >= 1 && n <= 30) save.mutate({ field: 'instagram_auto_post_target', value: n })
                  }}
                  aria-label="Meta de postagens por mês"
                />
              </label>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
