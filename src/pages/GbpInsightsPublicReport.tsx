import { useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Printer } from 'lucide-react'
import { getGbpInsightsPublicReport } from '@/lib/api'
import { InsightsBody } from '@/components/gbp/InsightsBody'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import brand from '@/lib/gbp/brand.config.json'

function CodeGate({ onSubmit }: { onSubmit: (code: string) => void }) {
  const [value, setValue] = useState('')
  return (
    <div className="mx-auto max-w-sm space-y-4 p-10 text-center">
      <p className="text-lg font-semibold">Relatório protegido</p>
      <p className="text-sm text-muted-foreground">Digite o código de acesso enviado pela Sua Agência.</p>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (value.trim()) onSubmit(value.trim()) }}>
        <Input aria-label="Código de acesso" value={value} onChange={(e) => setValue(e.target.value)} autoComplete="off" />
        <Button type="submit">Entrar</Button>
      </form>
    </div>
  )
}

export default function GbpInsightsPublicReportPage() {
  const { token = '' } = useParams<{ token: string }>()
  const [params] = useSearchParams()
  const queryClient = useQueryClient()
  const [typedCode, setTypedCode] = useState<string | null>(null)
  const code = params.get('code') ?? typedCode
  const from = params.get('from')
  const to = params.get('to')
  const withComments = params.get('comments') === '1'

  const report = useQuery({
    queryKey: ['gbp-insights-public', token, code, from, to, withComments],
    queryFn: () => getGbpInsightsPublicReport(token, code, from, to, withComments),
    enabled: !!token,
    retry: false,
  })

  if (report.isLoading) {
    return <div className="mx-auto max-w-4xl p-6"><Skeleton className="h-96 w-full" /></div>
  }

  const r = report.data
  if (!r) {
    return (
      <div className="mx-auto max-w-md p-10 text-center">
        <p className="text-lg font-semibold">Link inválido ou expirado</p>
        <p className="mt-2 text-sm text-muted-foreground">Peça à Sua Agência um novo link de acesso ao relatório.</p>
      </div>
    )
  }

  if (r.locked) {
    return <CodeGate onSubmit={(c) => { setTypedCode(c); queryClient.invalidateQueries({ queryKey: ['gbp-insights-public', token] }) }} />
  }

  const agency = r.agency ?? { agency_name: null, phone: null, website: null, email: null, address: null, logo_url: null }
  const agencyName = agency.agency_name || brand.agencyName
  const contactLine = [agency.phone, agency.email, agency.website].filter(Boolean).join(' · ')
  const address = [r.location?.locality, r.location?.administrative_area].filter(Boolean).join(' · ')
  const generated = new Date().toLocaleDateString('pt-BR')
  const fmtBr = (d: string) => new Date(d + 'T00:00:00').toLocaleDateString('pt-BR')
  const rangeStart = r.range?.from ? fmtBr(r.range.from) : null
  const rangeEnd = r.range?.to ? fmtBr(r.range.to) : null

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-6 print:max-w-none print:space-y-0 print:p-0">
      <div className="rounded-xl p-8 text-white print:rounded-none" style={{ background: brand.primaryColor }}>
        <div className="flex items-center gap-3">
          {agency.logo_url && <img src={agency.logo_url} alt={agencyName} className="h-12 w-auto rounded bg-white p-1" />}
          <p className="text-sm opacity-80">{agencyName}</p>
        </div>
        <h1 className="mt-6 text-3xl font-bold">Insights do Perfil</h1>
        <p className="mt-2 text-lg">Preparado exclusivamente para {r.location?.title}</p>
        {address && <p className="mt-1 text-sm opacity-80">{address}</p>}
        {rangeStart && rangeEnd && <p className="mt-1 text-sm opacity-80">Período: {rangeStart} a {rangeEnd}</p>}
        <div className="mt-8 flex flex-wrap items-center justify-between gap-2 text-xs opacity-80">
          <span>Gerado em {generated}{contactLine ? ` · ${contactLine}` : ''}</span>
          <span className="rounded border border-white/40 px-2 py-0.5">Documento confidencial</span>
        </div>
        <button type="button" onClick={() => window.print()} className="mt-6 inline-flex items-center gap-2 rounded-md bg-white/15 px-3 py-1.5 text-sm print:hidden">
          <Printer className="size-4" aria-hidden /> Imprimir
        </button>
      </div>

      {r.hidden ? (
        <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">Os dados deste relatório não estão disponíveis para consulta. Fale com a Sua Agência.</p>
      ) : (r.rows ?? []).length === 0 ? (
        <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">Sem métricas coletadas para este período.</p>
      ) : (
        <>
          <InsightsBody rows={r.rows ?? []} agg="day" aiLocationId={null} />

          {withComments && (r.comments ?? []).length > 0 && (
            <section className="space-y-3 rounded-lg border bg-card p-4 print:break-inside-avoid">
              <h2 className="text-sm font-semibold">Comentários</h2>
              <ul className="space-y-2 text-sm">
                {(r.comments ?? []).map((n, i) => (
                  <li key={i} className="rounded-md border p-3">
                    <div className="text-xs text-muted-foreground">{fmtBr(n.period_start)} a {fmtBr(n.period_end)}</div>
                    <p>{n.note}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  )
}
