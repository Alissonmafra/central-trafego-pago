import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AppShell } from '@/components/layout/AppShell'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Printer, Plus, Trash2 } from 'lucide-react'
import {
  getAgencyServices,
  saveAgencyService,
  setAgencyServiceActive,
  getAgencyProposals,
  saveAgencyProposal,
  getGbpCheckLocations,
} from '@/lib/api'
import { computeProposal, type DiscountType, type ProposalLine } from '@/lib/proposals'
import brand from '@/lib/gbp/brand.config.json'
import type { AgencyProposal, AgencyService } from '@/types'

const brl = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
// Aceita 1500,50 · 1.500,50 · 1500.50 · 1.500 (ponto seguido de 3 dígitos é milhar)
const parseMoney = (s: string) => {
  const t = s.replace(/[R$\s]/g, '')
  const n = Number(t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : /^\d{1,3}(\.\d{3})+$/.test(t) ? t.replace(/\./g, '') : t || NaN)
  return Number.isFinite(n) && n >= 0 ? n : NaN
}
const parsePct = (s: string) => {
  const n = Number(s.replace(',', '.'))
  return Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : 0
}

const defaultValidUntil = () => {
  const d = new Date()
  d.setDate(d.getDate() + 15)
  return d.toISOString().slice(0, 10)
}

interface PrintableProposal {
  clientName: string
  validUntil: string
  lines: ProposalLine[]
  installments: number
  bonus: string
  totals: ReturnType<typeof computeProposal>
  discountType: DiscountType
  discountPct: number
}

export default function AgencyProposals() {
  const queryClient = useQueryClient()
  const services = useQuery({ queryKey: ['agency-services'], queryFn: getAgencyServices })
  const proposals = useQuery({ queryKey: ['agency-proposals'], queryFn: getAgencyProposals })
  const locations = useQuery({ queryKey: ['gbp-check-locations'], queryFn: getGbpCheckLocations })

  // Catálogo
  const [svcTitle, setSvcTitle] = useState('')
  const [svcPrice, setSvcPrice] = useState('')
  const [svcDesc, setSvcDesc] = useState('')
  const [svcError, setSvcError] = useState<string | null>(null)

  const addService = useMutation({
    mutationFn: () => {
      const price = parseMoney(svcPrice)
      if (!svcTitle.trim() || Number.isNaN(price)) throw new Error('invalid')
      return saveAgencyService({ title: svcTitle.trim(), price, description: svcDesc.trim() || null, active: true })
    },
    onMutate: () => setSvcError(null),
    onSuccess: () => {
      setSvcTitle('')
      setSvcPrice('')
      setSvcDesc('')
      queryClient.invalidateQueries({ queryKey: ['agency-services'] })
    },
    onError: () => setSvcError('Informe um nome e um preço válido.'),
  })

  const toggleService = useMutation({
    mutationFn: ({ id, active }: { id: number; active: boolean }) => setAgencyServiceActive(id, active),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['agency-services'] }),
  })

  // Proposta
  const [clientName, setClientName] = useState('')
  const [validUntil, setValidUntil] = useState(defaultValidUntil)
  const [lines, setLines] = useState<ProposalLine[]>([])
  const [discountType, setDiscountType] = useState<DiscountType>('none')
  const [discountPct, setDiscountPct] = useState('0')
  const [installments, setInstallments] = useState(1)
  const [bonus, setBonus] = useState('')
  const [locationId, setLocationId] = useState<number | null>(null)
  const [printing, setPrinting] = useState<PrintableProposal | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saveMessage, setSaveMessage] = useState<string | null>(null)

  const activeServices = useMemo(() => (services.data ?? []).filter((s) => s.active), [services.data])
  const totals = useMemo(
    () => computeProposal({ lines, discountType, discountPct: parsePct(discountPct), installments }),
    [lines, discountType, discountPct, installments],
  )

  const addLine = (s: AgencyService) => {
    setLines((prev) => (prev.some((l) => l.serviceId === s.id) ? prev : [...prev, { serviceId: s.id, title: s.title, unitPrice: s.price, quantity: 1, itemDiscountPct: 0 }]))
  }
  const updateLine = (serviceId: number, patch: Partial<ProposalLine>) => {
    setLines((prev) => prev.map((l) => (l.serviceId === serviceId ? { ...l, ...patch } : l)))
  }
  const removeLine = (serviceId: number) => setLines((prev) => prev.filter((l) => l.serviceId !== serviceId))

  const saveProposal = useMutation({
    mutationFn: () => {
      if (!clientName.trim()) throw new Error('Informe o nome do cliente.')
      if (lines.length === 0) throw new Error('Adicione pelo menos um serviço.')
      const row: Omit<AgencyProposal, 'id' | 'created_at'> = {
        client_name: clientName.trim(),
        valid_until: validUntil,
        items: lines,
        discount_type: discountType,
        discount_value: discountType === 'total' ? parsePct(discountPct) : 0,
        bonus: bonus.trim() || null,
        installments,
        subtotal: totals.subtotal,
        total: totals.total,
        gbp_check_location_id: locationId,
      }
      return saveAgencyProposal(row)
    },
    onMutate: () => {
      setSaveError(null)
      setSaveMessage(null)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['agency-proposals'] })
      setPrinting(toPrintable())
      setSaveMessage(`Proposta de ${clientName.trim()} salva. Para imprimir, use "Propostas salvas" abaixo.`)
      setClientName('')
      setValidUntil(defaultValidUntil())
      setLines([])
      setDiscountType('none')
      setDiscountPct('0')
      setInstallments(1)
      setBonus('')
      setLocationId(null)
    },
    onError: (e: Error) => setSaveError(e.message || 'Não foi possível salvar a proposta.'),
  })

  function toPrintable(): PrintableProposal {
    return { clientName, validUntil, lines, installments, bonus, totals, discountType, discountPct: parsePct(discountPct) }
  }

  const printSaved = (p: AgencyProposal) => {
    const pct = p.discount_type === 'total' ? p.discount_value : 0
    const t = computeProposal({ lines: p.items, discountType: p.discount_type, discountPct: pct, installments: p.installments })
    setPrinting({
      clientName: p.client_name,
      validUntil: p.valid_until,
      lines: p.items,
      installments: p.installments,
      bonus: p.bonus ?? '',
      totals: t,
      discountType: p.discount_type,
      discountPct: pct,
    })
  }

  return (
    <AppShell title="Criar proposta" subtitle="Catálogo de serviços e propostas comerciais">
      {/* Visão de impressão: só aparece ao imprimir */}
      {printing && (
        <div className="hidden print:block">
          <PrintView p={printing} />
        </div>
      )}

      <div className="space-y-8 print:hidden">
        <section className="grid gap-6 lg:grid-cols-[1fr_1.4fr]" aria-labelledby="catalog-title">
          <div className="space-y-3 rounded-lg border bg-card p-4">
            <h2 id="catalog-title" className="text-base font-semibold">Catálogo de serviços</h2>
            {services.isLoading && <Skeleton className="h-40 w-full" />}
            <ul className="divide-y text-sm">
              {(services.data ?? []).map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-2 py-2">
                  <div className="min-w-0">
                    <div className={`truncate font-medium ${s.active ? '' : 'text-muted-foreground line-through'}`}>{s.title}</div>
                    <div className="text-xs text-muted-foreground">{brl(s.price)}{s.description ? ` · ${s.description}` : ''}</div>
                  </div>
                  <Button size="sm" variant="ghost" onClick={() => toggleService.mutate({ id: s.id, active: !s.active })}>
                    {s.active ? 'Desativar' : 'Ativar'}
                  </Button>
                </li>
              ))}
              {services.data && services.data.length === 0 && <li className="py-3 text-xs text-muted-foreground">Nenhum serviço cadastrado.</li>}
            </ul>

            <form
              className="space-y-2 border-t pt-3"
              onSubmit={(e) => { e.preventDefault(); addService.mutate() }}
            >
              <input className="h-9 w-full rounded-md border bg-background px-2 text-sm" placeholder="Nome do serviço" value={svcTitle} onChange={(e) => setSvcTitle(e.target.value)} aria-label="Nome do serviço" />
              <div className="flex gap-2">
                <input className="h-9 w-40 rounded-md border bg-background px-2 text-sm" placeholder="Preço mensal (R$)" inputMode="decimal" value={svcPrice} onChange={(e) => setSvcPrice(e.target.value)} aria-label="Preço" />
                <input className="h-9 min-w-0 flex-1 rounded-md border bg-background px-2 text-sm" placeholder="Descrição (opcional)" value={svcDesc} onChange={(e) => setSvcDesc(e.target.value)} aria-label="Descrição" />
              </div>
              {svcError && <p role="alert" className="text-xs text-red-600">{svcError}</p>}
              <Button type="submit" size="sm" variant="outline" disabled={addService.isPending}>
                <Plus className="size-3.5" aria-hidden /> Adicionar serviço
              </Button>
            </form>
          </div>

          <div className="space-y-4 rounded-lg border bg-card p-4">
            <h2 className="text-base font-semibold">Nova proposta</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1 text-sm">
                <span className="font-medium">Cliente</span>
                <input className="h-9 w-full rounded-md border bg-background px-2" value={clientName} onChange={(e) => setClientName(e.target.value)} />
              </label>
              <label className="space-y-1 text-sm">
                <span className="font-medium">Válida até</span>
                <input type="date" className="h-9 w-full rounded-md border bg-background px-2" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} />
              </label>
              <label className="space-y-1 text-sm">
                <span className="font-medium">Local (opcional)</span>
                <select className="h-9 w-full rounded-md border bg-background px-2" value={locationId ?? ''} onChange={(e) => setLocationId(e.target.value ? Number(e.target.value) : null)}>
                  <option value="">Nenhum</option>
                  {(locations.data ?? []).map((l) => <option key={l.id} value={l.id}>{l.title}</option>)}
                </select>
              </label>
              <label className="space-y-1 text-sm">
                <span className="font-medium">Bônus (texto livre)</span>
                <input className="h-9 w-full rounded-md border bg-background px-2" value={bonus} onChange={(e) => setBonus(e.target.value)} placeholder="Ex.: 1 mês de gestão grátis" />
              </label>
            </div>

            <div className="space-y-2">
              <span className="text-sm font-medium">Serviços</span>
              <div className="flex flex-wrap gap-1.5">
                {activeServices.map((s) => (
                  <button key={s.id} type="button" onClick={() => addLine(s)} className="rounded-full border px-2.5 py-1 text-xs hover:bg-muted">
                    + {s.title}
                  </button>
                ))}
                {activeServices.length === 0 && <span className="text-xs text-muted-foreground">Cadastre um serviço ao lado.</span>}
              </div>
              {lines.length > 0 && (
                <table className="w-full text-sm">
                  <thead className="text-left text-xs text-muted-foreground">
                    <tr>
                      <th className="py-1 font-medium">Serviço</th>
                      <th className="py-1 font-medium">Qtd</th>
                      <th className="py-1 font-medium">Valor</th>
                      {discountType === 'item' && <th className="py-1 font-medium">Desc. %</th>}
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {lines.map((l) => (
                      <tr key={l.serviceId} className="border-t">
                        <td className="py-1.5">{l.title}</td>
                        <td><input type="number" min={1} className="h-8 w-16 rounded-md border bg-background px-2" value={l.quantity} onChange={(e) => updateLine(l.serviceId, { quantity: Math.max(1, Number(e.target.value) || 1) })} aria-label={`Quantidade de ${l.title}`} /></td>
                        <td className="tabular-nums">{brl(l.unitPrice)}</td>
                        {discountType === 'item' && (
                          <td><input inputMode="decimal" className="h-8 w-20 rounded-md border bg-background px-2" value={l.itemDiscountPct} onChange={(e) => updateLine(l.serviceId, { itemDiscountPct: parsePct(e.target.value) })} aria-label={`Desconto de ${l.title}`} /></td>
                        )}
                        <td className="text-right"><button type="button" onClick={() => removeLine(l.serviceId)} className="p-1 text-muted-foreground hover:text-red-600" aria-label={`Remover ${l.title}`}><Trash2 className="size-3.5" aria-hidden /></button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <label className="space-y-1 text-sm">
                <span className="font-medium">Desconto</span>
                <select className="h-9 w-full rounded-md border bg-background px-2" value={discountType} onChange={(e) => setDiscountType(e.target.value as DiscountType)}>
                  <option value="none">Sem desconto</option>
                  <option value="item">Por serviço</option>
                  <option value="total">No total</option>
                </select>
              </label>
              {discountType === 'total' && (
                <label className="space-y-1 text-sm">
                  <span className="font-medium">Desconto no total (%)</span>
                  <input inputMode="decimal" className="h-9 w-full rounded-md border bg-background px-2" value={discountPct} onChange={(e) => setDiscountPct(e.target.value)} />
                </label>
              )}
              <label className="space-y-1 text-sm">
                <span className="font-medium">Parcelas</span>
                <input type="number" min={1} max={24} className="h-9 w-full rounded-md border bg-background px-2" value={installments} onChange={(e) => setInstallments(Math.min(24, Math.max(1, Number(e.target.value) || 1)))} />
              </label>
            </div>

            <dl className="grid grid-cols-2 gap-x-4 gap-y-1 rounded-md bg-muted/40 p-3 text-sm sm:grid-cols-4">
              <dt className="text-muted-foreground">Subtotal</dt><dd className="tabular-nums sm:col-span-3 sm:text-right">{brl(totals.subtotal)}</dd>
              <dt className="text-muted-foreground">Desc. por serviço</dt><dd className="tabular-nums sm:col-span-3 sm:text-right">−{brl(totals.itemDiscount)}</dd>
              <dt className="text-muted-foreground">Desc. no total</dt><dd className="tabular-nums sm:col-span-3 sm:text-right">−{brl(totals.totalDiscount)}</dd>
              <dt className="font-semibold">Total</dt><dd className="font-semibold tabular-nums sm:col-span-3 sm:text-right">{brl(totals.total)}</dd>
              <dt className="text-muted-foreground">Parcela</dt><dd className="tabular-nums sm:col-span-3 sm:text-right">{installments}x de {brl(totals.installmentValue)}</dd>
            </dl>

            {saveError && <p role="alert" className="text-sm text-red-600">{saveError}</p>}
            {saveMessage && <p aria-live="polite" className="text-sm text-emerald-700 dark:text-emerald-400">{saveMessage}</p>}
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => saveProposal.mutate()} disabled={saveProposal.isPending}>Salvar proposta</Button>
              <Button variant="outline" onClick={() => { setPrinting(toPrintable()); window.setTimeout(() => window.print(), 50) }} disabled={lines.length === 0}>
                <Printer className="size-3.5" aria-hidden /> Imprimir
              </Button>
            </div>
          </div>
        </section>

        <section aria-labelledby="saved-title" className="space-y-3">
          <h2 id="saved-title" className="text-base font-semibold">Propostas salvas</h2>
          {proposals.isLoading && <Skeleton className="h-40 w-full" />}
          {proposals.data && proposals.data.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma proposta salva ainda.</p>}
          {proposals.data && proposals.data.length > 0 && (
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 text-left text-xs text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 font-medium">Cliente</th>
                    <th className="px-3 py-2 font-medium">Criada em</th>
                    <th className="px-3 py-2 font-medium">Válida até</th>
                    <th className="px-3 py-2 text-right font-medium">Total</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {proposals.data.map((p) => (
                    <tr key={p.id} className="border-t">
                      <td className="px-3 py-2">{p.client_name}</td>
                      <td className="px-3 py-2 tabular-nums">{new Date(p.created_at).toLocaleDateString('pt-BR')}</td>
                      <td className="px-3 py-2 tabular-nums">{new Date(p.valid_until + 'T00:00:00').toLocaleDateString('pt-BR')}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{brl(p.total)}</td>
                      <td className="px-3 py-2 text-right">
                        <Button size="sm" variant="ghost" onClick={() => { printSaved(p); window.setTimeout(() => window.print(), 50) }}>
                          <Printer className="size-3.5" aria-hidden /> Imprimir
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </AppShell>
  )
}

function PrintView({ p }: { p: PrintableProposal }) {
  return (
    <div className="space-y-6 text-sm text-black">
      <header className="flex items-center justify-between border-b pb-3">
        <div>
          <div className="text-lg font-bold">{brand.agencyName}</div>
          <div className="text-xs">{brand.contact}</div>
        </div>
        <div className="text-right text-xs">
          <div>Proposta comercial</div>
          <div>Válida até {new Date(p.validUntil + 'T00:00:00').toLocaleDateString('pt-BR')}</div>
        </div>
      </header>
      <p>Cliente: <strong>{p.clientName}</strong></p>
      <table className="w-full border-collapse">
        <thead>
          <tr className="border-b text-left text-xs">
            <th className="py-1">Serviço</th><th className="py-1">Qtd</th><th className="py-1 text-right">Valor</th><th className="py-1 text-right">Total</th>
          </tr>
        </thead>
        <tbody>
          {p.lines.map((l) => (
            <tr key={l.serviceId} className="border-b">
              <td className="py-1">{l.title}{l.itemDiscountPct > 0 ? ` (−${l.itemDiscountPct}%)` : ''}</td>
              <td className="py-1">{l.quantity}</td>
              <td className="py-1 text-right tabular-nums">{brl(l.unitPrice)}</td>
              <td className="py-1 text-right tabular-nums">{brl(l.unitPrice * l.quantity * (1 - l.itemDiscountPct / 100))}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <dl className="ml-auto grid w-72 grid-cols-2 gap-1">
        <dt>Subtotal</dt><dd className="text-right tabular-nums">{brl(p.totals.subtotal)}</dd>
        {p.totals.itemDiscount > 0 && <><dt>Desconto por serviço</dt><dd className="text-right tabular-nums">−{brl(p.totals.itemDiscount)}</dd></>}
        {p.totals.totalDiscount > 0 && <><dt>Desconto no total ({p.discountPct}%)</dt><dd className="text-right tabular-nums">−{brl(p.totals.totalDiscount)}</dd></>}
        <dt className="font-bold">Total</dt><dd className="text-right font-bold tabular-nums">{brl(p.totals.total)}</dd>
        <dt>Condição</dt><dd className="text-right tabular-nums">{p.installments}x de {brl(p.totals.installmentValue)}</dd>
      </dl>
      {p.bonus && <p><strong>Bônus:</strong> {p.bonus}</p>}
    </div>
  )
}
