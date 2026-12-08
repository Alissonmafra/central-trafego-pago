import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { createReportShare, getReportShares, randomAccessCode, revokeReportShare } from '@/lib/api'

const DAYS = [7, 30, 90] as const

export function ShareDialog({ locationId, open, onOpenChange }: { locationId: number; open: boolean; onOpenChange: (v: boolean) => void }) {
  const queryClient = useQueryClient()
  const shares = useQuery({ queryKey: ['report-shares', locationId], queryFn: () => getReportShares(locationId), enabled: open })
  const [days, setDays] = useState<(typeof DAYS)[number]>(30)
  const [code, setCode] = useState(() => randomAccessCode())
  const [showData, setShowData] = useState(true)
  const [created, setCreated] = useState<string | null>(null)

  const create = useMutation({
    mutationFn: () => createReportShare(locationId, { days, code: code.trim() || null, showData }),
    onSuccess: (res) => {
      const url = `${window.location.origin}/relatorio-publico/${res.token}`
      setCreated(code.trim() ? `${url}\nCódigo de acesso: ${code.trim()}` : url)
      queryClient.invalidateQueries({ queryKey: ['report-shares', locationId] })
    },
  })

  const revoke = useMutation({
    mutationFn: (id: number) => revokeReportShare(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['report-shares', locationId] }),
  })

  const codeValid = code.trim() === '' || /^[A-Za-z0-9]{6,12}$/.test(code.trim())

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Compartilhar relatório</DialogTitle>
          <DialogDescription>Link público com validade. Com código, quem acessa precisa digitá-lo.</DialogDescription>
        </DialogHeader>

        <div className="grid gap-3 text-sm">
          <label className="space-y-1">
            <span className="font-medium">Validade</span>
            <select className="h-9 w-full rounded-md border bg-background px-2" value={days} onChange={(e) => setDays(Number(e.target.value) as typeof days)}>
              {DAYS.map((d) => <option key={d} value={d}>{d} dias</option>)}
            </select>
          </label>
          <label className="space-y-1">
            <span className="font-medium">Código de acesso (6 a 12 letras e números, opcional)</span>
            <div className="flex gap-2">
              <Input value={code} onChange={(e) => setCode(e.target.value)} aria-invalid={!codeValid} />
              <Button variant="outline" onClick={() => setCode(randomAccessCode())}>Gerar</Button>
            </div>
            {!codeValid && <span className="text-xs text-red-700">Use de 6 a 12 letras e números, ou deixe em branco.</span>}
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={showData} onChange={(e) => setShowData(e.target.checked)} />
            <span>Mostrar os dados do local (desmarque para mostrar só a capa)</span>
          </label>
        </div>

        <Button onClick={() => create.mutate()} disabled={!codeValid || create.isPending}>
          {create.isPending ? 'Criando…' : 'Criar link'}
        </Button>
        {create.isError && <p className="text-sm text-red-700">Não foi possível criar o link.</p>}
        {created && (
          <div className="rounded-md border bg-muted/40 p-3 text-xs">
            <pre className="whitespace-pre-wrap break-all">{created}</pre>
            <Button size="sm" variant="outline" className="mt-2" onClick={() => navigator.clipboard.writeText(created)}>Copiar</Button>
          </div>
        )}

        <div className="space-y-2">
          <p className="text-sm font-medium">Links ativos</p>
          {(shares.data ?? []).filter((s) => !s.revoked_at && new Date(s.expires_at) > new Date()).length === 0 && (
            <p className="text-xs text-muted-foreground">Nenhum link ativo.</p>
          )}
          <ul className="space-y-1 text-xs">
            {(shares.data ?? []).filter((s) => !s.revoked_at && new Date(s.expires_at) > new Date()).map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-2 rounded border p-2">
                <span>Até {new Date(s.expires_at).toLocaleDateString('pt-BR')} · {s.access_code ? 'com código' : 'sem código'} · {s.show_data ? 'com dados' : 'só capa'}</span>
                <Button size="sm" variant="ghost" onClick={() => revoke.mutate(s.id)} disabled={revoke.isPending}>Revogar</Button>
              </li>
            ))}
          </ul>
        </div>
      </DialogContent>
    </Dialog>
  )
}
