import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getAccountActivities } from '@/lib/api'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'

const DAY_OPTIONS = [30, 60, 90]

export function OptimizationHistoryTab({ accountId }: { accountId: number }) {
  const [days, setDays] = useState(30)
  const { data, isLoading } = useQuery({
    queryKey: ['account-activities', accountId, days],
    queryFn: () => getAccountActivities(accountId, days),
  })

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          Toda alteração feita por uma pessoa nesta conta (status, orçamento, criativo...) — eventos automáticos do próprio Meta não entram aqui.
        </p>
        <div className="flex items-center gap-1.5 text-xs">
          {DAY_OPTIONS.map((d) => (
            <Button key={d} size="sm" variant={days === d ? 'default' : 'outline'} onClick={() => setDays(d)}>
              {d} dias
            </Button>
          ))}
        </div>
      </div>

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Data</TableHead>
              <TableHead>Quem</TableHead>
              <TableHead>O que foi feito</TableHead>
              <TableHead>Onde</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading &&
              Array.from({ length: 6 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell colSpan={4}>
                    <Skeleton className="h-6 w-full" />
                  </TableCell>
                </TableRow>
              ))}
            {!isLoading && (data ?? []).length === 0 && (
              <TableRow>
                <TableCell colSpan={4} className="py-10 text-center text-sm text-muted-foreground">
                  Nenhuma otimização registrada nos últimos {days} dias.
                </TableCell>
              </TableRow>
            )}
            {!isLoading &&
              (data ?? []).map((a) => (
                <TableRow key={a.id}>
                  <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                    {new Date(a.event_time).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-sm font-medium">{a.actor_name ?? '—'}</TableCell>
                  <TableCell className="text-sm">{a.translated_event_type ?? a.event_type ?? '—'}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{a.object_name ?? '—'}</TableCell>
                </TableRow>
              ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
