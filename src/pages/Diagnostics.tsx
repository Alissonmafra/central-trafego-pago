import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { CircleCheck, TriangleAlert } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { getAnomalies } from '@/lib/api'
import { ALERT_GROUPS, CATEGORY_LABEL, compareAlerts, SEVERITY_LABEL, SEVERITY_STYLE } from '@/lib/alerts'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'

export default function Diagnostics() {
  const navigate = useNavigate()
  const { data, isLoading } = useQuery({ queryKey: ['anomalies'], queryFn: () => getAnomalies() })

  const open = useMemo(() => (data ?? []).filter((a) => !a.resolved), [data])

  const accountsAffected = useMemo(() => {
    const set = new Set(open.map((a) => a.ad_account_id))
    return set.size
  }, [open])

  const priorities = useMemo(
    () => [...open].sort(compareAlerts).slice(0, 8),
    [open],
  )

  return (
    <AppShell
      title="Diagnósticos"
      subtitle={isLoading ? 'Carregando...' : `${open.length} alerta(s) em aberto, em ${accountsAffected} conta(s)`}
    >
      {isLoading ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-xl" />
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          <div>
            <h3 className="mb-3 text-sm font-semibold text-muted-foreground">Saúde por área (todas as contas)</h3>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
              {ALERT_GROUPS.map((g) => {
                const issues = open.filter((a) => a.category === g.category)
                const affectedAccounts = new Set(issues.map((a) => a.ad_account_id)).size
                const healthy = issues.length === 0
                return (
                  <Card key={g.category} className={healthy ? '' : 'border-amber-200'}>
                    <CardContent className="p-4">
                      <div className="mb-1.5 flex items-center gap-2">
                        {healthy ? (
                          <CircleCheck className="size-4 text-emerald-600" />
                        ) : (
                          <TriangleAlert className="size-4 text-amber-600" />
                        )}
                        <span className="text-sm font-medium">{g.label}</span>
                      </div>
                      {healthy ? (
                        <p className="text-xs text-muted-foreground">Saudável em todas as contas.</p>
                      ) : (
                        <p className="text-xs text-muted-foreground">
                          {issues.length} alerta(s) em {affectedAccounts} conta(s)
                        </p>
                      )}
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          </div>

          <div>
            <h3 className="mb-3 text-sm font-semibold text-muted-foreground">Prioridades da agência</h3>
            {priorities.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhuma prioridade no momento — nenhum alerta em aberto. 🎉</p>
            ) : (
              <ol className="space-y-2">
                {priorities.map((a, i) => (
                  <li
                    key={a.id}
                    className="flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm hover:bg-muted/40"
                    onClick={() => navigate(`/clientes/${a.ad_account_id}`)}
                  >
                    <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold">
                      {i + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${SEVERITY_STYLE[a.severity]}`}>
                          {SEVERITY_LABEL[a.severity]}
                        </span>
                        <span className="text-xs font-medium">{a.account_name}</span>
                        <span className="text-xs text-muted-foreground">{a.category ? CATEGORY_LABEL[a.category] : ''}</span>
                      </div>
                      <p className="mt-1">{a.description}</p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      )}
    </AppShell>
  )
}
