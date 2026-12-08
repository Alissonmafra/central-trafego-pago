import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Bell, CheckCheck } from 'lucide-react'
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Button } from '@/components/ui/button'
import { getNotifications, markAllNotificationsRead, markNotificationRead, type NotificationRow, type NotificationType } from '@/lib/api'
import { formatRelativeTime } from '@/lib/period'

const TYPE_LABEL: Record<NotificationType, string> = { action: 'Ação necessária', news: 'Novidade', maintenance: 'Manutenção' }
const TYPE_DOT: Record<NotificationType, string> = { action: 'bg-red-500', news: 'bg-emerald-500', maintenance: 'bg-amber-500' }

function startOfWeek() {
  const d = new Date()
  const day = d.getDay()
  const diff = d.getDate() - day + (day === 0 ? -6 : 1)
  const monday = new Date(d.setDate(diff))
  monday.setHours(0, 0, 0, 0)
  return monday.getTime()
}

// Central de notificações (doc 25, §17). Hoje sem gerador automático de alertas no backend — mostra o
// que existir na tabela `notifications`; a criação deles (proteção, nota caiu, avaliação negativa, post com falha) fica para depois.
export function NotificationBell() {
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const notifications = useQuery({ queryKey: ['notifications'], queryFn: () => getNotifications(50), enabled: open, refetchInterval: 60000 })
  const unread = useQuery({ queryKey: ['notifications-unread-count'], queryFn: () => getNotifications(200) })
  const unreadCount = (unread.data ?? []).filter((n) => !n.read_at).length

  const toggleRead = useMutation({
    mutationFn: (n: NotificationRow) => markNotificationRead(n.id, !n.read_at),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['notifications'] }); queryClient.invalidateQueries({ queryKey: ['notifications-unread-count'] }) },
  })
  const markAll = useMutation({
    mutationFn: () => markAllNotificationsRead((notifications.data ?? []).filter((n) => !n.read_at).map((n) => n.id)),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['notifications'] }); queryClient.invalidateQueries({ queryKey: ['notifications-unread-count'] }) },
  })

  const { thisWeek, earlier } = useMemo(() => {
    const cutoff = startOfWeek()
    const rows = notifications.data ?? []
    return {
      thisWeek: rows.filter((n) => new Date(n.created_at).getTime() >= cutoff),
      earlier: rows.filter((n) => new Date(n.created_at).getTime() < cutoff),
    }
  }, [notifications.data])

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger render={
        <button type="button" className="relative rounded-md p-2 hover:bg-muted" aria-label="Notificações">
          <Bell className="size-4" aria-hidden />
          {unreadCount > 0 && <span className="absolute right-1 top-1 flex size-2 rounded-full bg-red-500" aria-hidden />}
        </button>
      } />
      <DropdownMenuContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between border-b px-3 py-2">
          <span className="text-sm font-semibold">Notificações</span>
          <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" disabled={markAll.isPending || unreadCount === 0} onClick={() => markAll.mutate()}>
            <CheckCheck className="size-3.5" aria-hidden /> Marcar como lidas
          </Button>
        </div>
        <div className="max-h-96 overflow-y-auto">
          {notifications.isLoading && <p className="p-4 text-center text-xs text-muted-foreground">Carregando…</p>}
          {!notifications.isLoading && (notifications.data ?? []).length === 0 && (
            <p className="p-6 text-center text-xs text-muted-foreground">Tudo em dia — você está em dia.</p>
          )}
          {thisWeek.length > 0 && (
            <div>
              <div className="px-3 pt-2 text-[11px] font-semibold uppercase text-muted-foreground">Esta semana</div>
              {thisWeek.map((n) => <NotificationItem key={n.id} n={n} onToggle={() => toggleRead.mutate(n)} />)}
            </div>
          )}
          {earlier.length > 0 && (
            <div>
              <div className="px-3 pt-2 text-[11px] font-semibold uppercase text-muted-foreground">Anteriores</div>
              {earlier.map((n) => <NotificationItem key={n.id} n={n} onToggle={() => toggleRead.mutate(n)} />)}
            </div>
          )}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function NotificationItem({ n, onToggle }: { n: NotificationRow; onToggle: () => void }) {
  return (
    <button type="button" onClick={onToggle} className={`flex w-full items-start gap-2 border-b px-3 py-2 text-left text-xs hover:bg-muted/50 ${n.read_at ? 'opacity-60' : ''}`}>
      <span className={`mt-1 size-1.5 shrink-0 rounded-full ${TYPE_DOT[n.type]}`} aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{n.title}</span>
        {n.body && <span className="block text-muted-foreground">{n.body}</span>}
        <span className="mt-0.5 flex items-center gap-1.5 text-[10px] text-muted-foreground">
          <span>{TYPE_LABEL[n.type]}</span> · <span>{formatRelativeTime(n.created_at)}</span>
        </span>
      </span>
    </button>
  )
}
