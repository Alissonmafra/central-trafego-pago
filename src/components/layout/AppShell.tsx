import type { ReactNode } from 'react'
import { SidebarProvider, SidebarInset, SidebarTrigger } from '@/components/ui/sidebar'
import { Separator } from '@/components/ui/separator'
import { AppSidebar } from './AppSidebar'
import { CircleHelp } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { NotificationBell } from './NotificationBell'

export function AppShell({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string
  subtitle?: string
  actions?: ReactNode
  children: ReactNode
}) {
  const { pathname } = useLocation()
  const inHelp = pathname.startsWith('/ajuda')
  return (
    <SidebarProvider>
      <AppSidebar />
      {/* min-w-0: sem isso o SidebarInset (item flex) estica até a largura da maior tabela e a página
       * inteira rola na horizontal, passando por baixo da sidebar fixa (bug relatado 2026-10-12). */}
      <SidebarInset className="min-w-0">
        <header className="flex h-14 shrink-0 items-center gap-2 border-b bg-background px-4">
          <SidebarTrigger className="-ml-1" />
          <Separator orientation="vertical" className="mr-2 h-4" />
          <div>
            <h1 className="text-sm font-semibold leading-none">{title}</h1>
            {subtitle && <p className="mt-1 text-xs text-muted-foreground">{subtitle}</p>}
          </div>
          <div className="ml-auto flex items-center gap-2">
            {actions}
            {!inHelp && (
              <Link
                to={`/ajuda/ir?rota=${encodeURIComponent(pathname)}`}
                title="Como usar esta tela"
                aria-label="Como usar esta tela"
                className="inline-flex size-8 items-center justify-center rounded-md hover:bg-muted"
              >
                <CircleHelp className="size-4" aria-hidden />
              </Link>
            )}
            <NotificationBell />
          </div>
        </header>
        {/* overflow-x-hidden: o main nunca deve rolar na horizontal — tabelas largas já têm seu
         * próprio wrapper overflow-x-auto interno. Sem isso, uma tabela larga força o main inteiro
         * (cabeçalho de abas, cards de KPI, e até a sidebar por tabela junto) a ficar rolável na
         * horizontal, cortando a página quando o scroll chega no fim (bug relatado 2026-09-07). */}
        <main className="flex-1 min-w-0 overflow-y-auto overflow-x-hidden p-6">{children}</main>
      </SidebarInset>
    </SidebarProvider>
  )
}
