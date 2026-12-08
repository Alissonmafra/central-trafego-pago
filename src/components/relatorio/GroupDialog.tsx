import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { deleteReportGroup, getGbpCheckLocations, getReportGroups, saveReportGroup, type ReportGroup } from '@/lib/api'

export function GroupDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const queryClient = useQueryClient()
  const groups = useQuery({ queryKey: ['report-groups'], queryFn: getReportGroups, enabled: open })
  const locations = useQuery({ queryKey: ['ranking-locations'], queryFn: getGbpCheckLocations, enabled: open })
  const [editing, setEditing] = useState<ReportGroup | 'new' | null>(null)
  const [name, setName] = useState('')
  const [ids, setIds] = useState<number[]>([])

  const start = (g: ReportGroup | 'new') => {
    setEditing(g)
    setName(g === 'new' ? '' : g.name)
    setIds(g === 'new' ? [] : g.location_ids)
  }
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['report-groups'] })

  const save = useMutation({
    mutationFn: () => saveReportGroup({ id: editing && editing !== 'new' ? editing.id : undefined, name: name.trim(), location_ids: ids }),
    onSuccess: () => {
      setEditing(null)
      refresh()
    },
  })
  const remove = useMutation({
    mutationFn: (id: number) => deleteReportGroup(id),
    onSuccess: refresh,
  })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Grupos de locais</DialogTitle>
          <DialogDescription>Um grupo reúne locais (ex.: uma rede com filiais) para o relatório consolidado.</DialogDescription>
        </DialogHeader>

        {editing ? (
          <div className="space-y-3 text-sm">
            <label className="space-y-1 block">
              <span className="font-medium">Nome do grupo</span>
              <Input value={name} onChange={(e) => setName(e.target.value)} />
            </label>
            <div className="max-h-60 space-y-1 overflow-auto rounded border p-2">
              {(locations.data ?? []).map((l) => (
                <label key={l.id} className="flex items-center gap-2">
                  <input type="checkbox" checked={ids.includes(l.id)} onChange={(e) => setIds(e.target.checked ? [...ids, l.id] : ids.filter((x) => x !== l.id))} />
                  <span>{l.title}</span>
                </label>
              ))}
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setEditing(null)}>Voltar</Button>
              <Button onClick={() => save.mutate()} disabled={!name.trim() || ids.length === 0 || save.isPending}>Salvar grupo</Button>
            </div>
          </div>
        ) : (
          <div className="space-y-2 text-sm">
            {(groups.data ?? []).map((g) => (
              <div key={g.id} className="flex items-center justify-between gap-2 rounded border p-2">
                <span>{g.name} <span className="text-xs text-muted-foreground">({g.location_ids.length} locais)</span></span>
                <span className="flex gap-1">
                  <Button size="sm" variant="ghost" onClick={() => start(g)}>Editar</Button>
                  <Button size="sm" variant="ghost" onClick={() => window.confirm(`Excluir o grupo “${g.name}”?`) && remove.mutate(g.id)}>Excluir</Button>
                </span>
              </div>
            ))}
            <Button size="sm" variant="outline" onClick={() => start('new')}>Novo grupo</Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
