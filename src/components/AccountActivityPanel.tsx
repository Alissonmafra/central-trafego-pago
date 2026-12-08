import { useQuery } from '@tanstack/react-query'
import { getAccountLastActivity } from '@/lib/api'
import { formatRelativeTime } from '@/lib/period'

/** Linha compacta no cabeçalho da conta — o histórico completo mora na aba "Histórico de otimizações". */
export function AccountActivityPanel({ accountId }: { accountId: number }) {
  const lastActivityQuery = useQuery({
    queryKey: ['account-last-activity', accountId],
    queryFn: () => getAccountLastActivity(accountId),
  })

  return (
    <p className="mt-1 text-xs text-muted-foreground">
      {lastActivityQuery.isLoading ? (
        'Carregando última otimização...'
      ) : lastActivityQuery.data ? (
        <>
          ⚙️ Última otimização:{' '}
          <span className="font-medium text-foreground">{lastActivityQuery.data.translated_event_type ?? lastActivityQuery.data.object_type}</span>
          {lastActivityQuery.data.object_name ? ` em "${lastActivityQuery.data.object_name}"` : ''}
          {lastActivityQuery.data.actor_name ? ` · por ${lastActivityQuery.data.actor_name}` : ''}
          {' · '}
          {formatRelativeTime(lastActivityQuery.data.event_time)}
        </>
      ) : (
        '⚙️ Nenhuma otimização registrada ainda nesta conta.'
      )}
    </p>
  )
}
