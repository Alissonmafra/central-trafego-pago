import { AppShell } from '@/components/layout/AppShell'
import { Construction } from 'lucide-react'

export default function ComingSoon({ title }: { title: string }) {
  return (
    <AppShell title={title}>
      <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-24 text-center">
        <Construction className="mb-3 size-8 text-muted-foreground" />
        <p className="text-sm font-medium">Em breve</p>
        <p className="mt-1 max-w-sm text-xs text-muted-foreground">
          Essa área faz parte das próximas fases da Central de Inteligência de Tráfego Pago.
        </p>
      </div>
    </AppShell>
  )
}
