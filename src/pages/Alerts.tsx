import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { Check, Undo2 } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { getAnomalies, resolveAnomaly } from '@/lib/api'
import { ALERT_GROUPS, CATEGORY_LABEL, compareAlerts, SEVERITY_LABEL, SEVERITY_STYLE } from '@/lib/alerts'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import type { AlertCategory } from '@/types'

const CATEGORIES: (AlertCategory | 'all')[] = ['all', ...ALERT_GROUPS.map((g) => g.category)]

export default function Alerts() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { data, isLoading } = useQuery({ queryKey: ['anomalies'], queryFn: () => getAnomalies() })
  const [category, setCategory] = useState<AlertCategory | 'all'>('all')
  const [showResolved, setShowResolved] = useState(false)

  const mutation = useMutation({
    mutationFn: ({ id, resolved }: { id: number; resolved: boolean }) => resolveAnomaly(id, resolved),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['anomalies'] }),
  })

  const rows = useMemo(() => {
    let list = data ?? []
    if (!showResolved) list = list.filter((a) => !a.resolved)
    if (category !== 'all') list = list.filter((a) => a.category === category)
    return [...list].sort(compareAlerts)
  }, [data, category, showResolved])

  const openCount = (data ?? []).filter((a) => !a.resolved).length

  return (
    <AppShell title="Alertas" subtitle={`${openCount} alerta(s) em aberto em todas as contas`}>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Select value={category} onValueChange={(v) => setCategory((v ?? 'all') as AlertCategory | 'all')}>
          <SelectTrigger className="w-52">
            <SelectValue>
              {(v: AlertCategory | 'all') => (v === 'all' ? 'Todas as categorias' : CATEGORY_LABEL[v])}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            {CATEGORIES.map((c) => (
              <SelectItem key={c} value={c}>
                {c === 'all' ? 'Todas as categorias' : CATEGORY_LABEL[c]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button variant={showResolved ? 'default' : 'outline'} size="sm" onClick={() => setShowResolved((v) => !v)}>
          {showResolved ? 'Mostrando resolvidos' : 'Mostrar resolvidos'}
        </Button>
        <span className="ml-auto text-xs text-muted-foreground">{rows.length} alerta(s)</span>
      </div>

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Data</TableHead>
              <TableHead>Conta</TableHead>
              <TableHead>Categoria</TableHead>
              <TableHead>Severidade</TableHead>
              <TableHead>Descrição</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading &&
              Array.from({ length: 6 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell colSpan={6}>
                    <Skeleton className="h-6 w-full" />
                  </TableCell>
                </TableRow>
              ))}
            {!isLoading && rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="py-10 text-center text-sm text-muted-foreground">
                  Nenhum alerta {showResolved ? '' : 'em aberto'} para esse filtro. 🎉
                </TableCell>
              </TableRow>
            )}
            {rows.map((a) => (
              <TableRow key={a.id} className={a.resolved ? 'opacity-50' : ''}>
                <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{a.date}</TableCell>
                <TableCell className="cursor-pointer font-medium hover:underline" onClick={() => navigate(`/clientes/${a.ad_account_id}`)}>
                  {a.account_name}
                </TableCell>
                <TableCell>
                  <Badge variant="secondary">{a.category ? CATEGORY_LABEL[a.category] : '—'}</Badge>
                </TableCell>
                <TableCell>
                  <span className={`rounded-full border px-2 py-0.5 text-xs font-medium ${SEVERITY_STYLE[a.severity]}`}>
                    {SEVERITY_LABEL[a.severity]}
                  </span>
                </TableCell>
                <TableCell className="max-w-xl text-sm">{a.description}</TableCell>
                <TableCell>
                  <Button
                    size="icon-xs"
                    variant="ghost"
                    disabled={mutation.isPending}
                    onClick={() => mutation.mutate({ id: a.id, resolved: !a.resolved })}
                    title={a.resolved ? 'Reabrir' : 'Marcar como resolvido'}
                  >
                    {a.resolved ? <Undo2 className="size-3.5" /> : <Check className="size-3.5" />}
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </AppShell>
  )
}
