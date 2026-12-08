import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query'
import { AlertTriangle, Check } from 'lucide-react'
import { acknowledgeGbpProfileChange, getGbpProfileChanges } from '@/lib/api'
import { formatRelativeTime } from '@/lib/period'
import { Button } from '@/components/ui/button'

const FIELD_LABEL: Record<string, string> = {
  title: 'Nome',
  primary_phone: 'Telefone',
  website_uri: 'Site',
  description: 'Descrição',
  primary_category: 'Categoria principal',
  additional_categories: 'Categorias secundárias',
  regular_hours: 'Horário de funcionamento',
  special_hours: 'Horário especial',
  address_lines: 'Endereço',
  opening_date: 'Data de fundação',
}

function short(v: string | null) {
  if (!v) return '—'
  return v.length > 120 ? v.slice(0, 120) + '…' : v
}

export function GbpProfileChanges({ locationId }: { locationId: number }) {
  const queryClient = useQueryClient()
  const query = useQuery({
    queryKey: ['gbp-profile-changes', locationId],
    queryFn: () => getGbpProfileChanges(locationId),
    enabled: Number.isFinite(locationId),
  })
  const ack = useMutation({
    mutationFn: (id: number) => acknowledgeGbpProfileChange(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['gbp-profile-changes', locationId] }),
  })

  const changes = query.data ?? []
  if (!changes.length) return null
  const external = changes.filter((c) => c.source === 'externa').length

  return (
    <div className={`rounded-lg border p-4 ${external ? 'border-red-200 bg-red-50/40' : 'bg-card'}`}>
      <div className="mb-3 flex items-center gap-2 text-sm font-semibold">
        <AlertTriangle className={`size-4 ${external ? 'text-red-600' : 'text-muted-foreground'}`} />
        Alterações no perfil ainda não reconhecidas ({changes.length})
        {external > 0 && <span className="rounded-full bg-red-600 px-2 py-0.5 text-[10px] font-medium text-white">{external} externa(s)</span>}
      </div>
      <div className="space-y-2">
        {changes.map((c) => (
          <div key={c.id} className="flex flex-wrap items-start justify-between gap-3 rounded-md border bg-card p-3 text-xs">
            <div className="min-w-0 flex-1">
              <div className="mb-1 flex flex-wrap items-center gap-2">
                <span className="font-medium">{FIELD_LABEL[c.field] ?? c.field}</span>
                <span
                  className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                    c.source === 'externa' ? 'border-red-200 bg-red-50 text-red-700' : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  }`}
                >
                  {c.source === 'externa' ? 'Feita por terceiro/Google' : 'Feita pela gestão'}
                </span>
                <span className="text-muted-foreground">{formatRelativeTime(c.detected_at)}</span>
              </div>
              <div className="text-muted-foreground line-through">{short(c.old_value)}</div>
              <div>{short(c.new_value)}</div>
            </div>
            <Button size="sm" variant="outline" disabled={ack.isPending} onClick={() => ack.mutate(c.id)}>
              <Check className="size-3.5" /> Reconhecer
            </Button>
          </div>
        ))}
      </div>
    </div>
  )
}
