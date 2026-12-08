import { useRef } from 'react'
import { Area, AreaChart, Brush, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { toPng } from 'html-to-image'
import { Button } from '@/components/ui/button'
import { Download } from 'lucide-react'

export interface ZoomPoint { date: string; value: number }

// Gráfico de área com zoom (arraste a barra inferior) e download em PNG.
export function ZoomChart({ title, data, color = '#4f46e5' }: { title: string; data: ZoomPoint[]; color?: string }) {
  const ref = useRef<HTMLDivElement>(null)

  const download = async () => {
    if (!ref.current) return
    const url = await toPng(ref.current, { backgroundColor: getComputedStyle(document.body).backgroundColor || '#ffffff', pixelRatio: 2 })
    const a = document.createElement('a')
    a.href = url
    a.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`
    a.click()
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">{title}</h3>
        <Button size="sm" variant="outline" onClick={download} disabled={data.length === 0}>
          <Download className="size-3.5" aria-hidden /> Baixar PNG
        </Button>
      </div>
      <div ref={ref} className="h-64 w-full bg-card p-2">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="currentColor" strokeOpacity={0.1} />
            <XAxis dataKey="date" tick={{ fontSize: 11 }} tickFormatter={(d: string) => new Date(d + 'T00:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} />
            <YAxis tick={{ fontSize: 11 }} width={44} />
            <Tooltip labelFormatter={(d) => new Date(String(d) + 'T00:00:00').toLocaleDateString('pt-BR')} />
            <Area type="monotone" dataKey="value" stroke={color} fill={color} fillOpacity={0.25} name={title} />
            {data.length > 7 && <Brush dataKey="date" height={18} stroke={color} tickFormatter={(d: string) => new Date(d + 'T00:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} />}
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <p className="text-xs text-muted-foreground">Arraste a barra inferior para ampliar um trecho do período.</p>
    </div>
  )
}
