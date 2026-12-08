import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Activity, Check, Clock, Copy, AtSign, Eye, FileText, Link2, MapPin, Megaphone, Plus, RotateCw, Search, Trash2, XCircle } from 'lucide-react'
import { MonthlySendDialog, monthlyStatusText } from '@/components/reports/MonthlySendDialog'
import { AppShell } from '@/components/layout/AppShell'
import {
  addClientAdAccount,
  addClientGa4Property,
  addClientGmbLocation,
  addClientGoogleAccount,
  addClientPage,
  createReportClient,
  deleteReportClient,
  getAccountsHealth,
  getFacebookPages,
  getGa4AccountsHealth,
  getGmbLocationsHealth,
  getGoogleAdsAccountsHealth,
  getReportClients,
  regenerateReportToken,
  removeClientAdAccount,
  removeClientGa4Property,
  removeClientGmbLocation,
  removeClientGoogleAccount,
  removeClientPage,
  renameReportClient,
  revokeReportToken,
} from '@/lib/api'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import type { ReportClient } from '@/types'
import { getMonthlyReportSends } from '@/lib/api'

/** Guarda a mensagem da última ação que falhou; a próxima ação limpa. */
function useActionError() {
  const [error, setError] = useState<string | null>(null)
  const onFail = (action: string) => ({
    onMutate: () => setError(null),
    onError: () => setError(`Não foi possível ${action}. Tente de novo.`),
  })
  return { error, onFail }
}

export default function Reports() {
  const queryClient = useQueryClient()
  const { data: clients, isLoading } = useQuery({ queryKey: ['report-clients'], queryFn: getReportClients })
  const [search, setSearch] = useState('')
  const [copiedId, setCopiedId] = useState<number | null>(null)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [newName, setNewName] = useState('')
  const [monthlyId, setMonthlyId] = useState<number | null>(null)
  const { data: monthlySends } = useQuery({ queryKey: ['monthly-report-sends'], queryFn: getMonthlyReportSends })
  const monthlyBy = useMemo(() => new Map((monthlySends ?? []).map((m) => [m.report_client_id, m])), [monthlySends])

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['report-clients'] })
  const { error, onFail } = useActionError()

  const create = useMutation({
    ...onFail('criar o cliente'),
    mutationFn: (name: string) => createReportClient(name),
    onSuccess: (row) => {
      invalidate()
      setNewName('')
      if (row?.id) setEditingId(row.id)
    },
  })
  const regenerate = useMutation({ ...onFail('gerar o link'), mutationFn: regenerateReportToken, onSuccess: invalidate })
  const revoke = useMutation({ ...onFail('desativar o link'), mutationFn: revokeReportToken, onSuccess: invalidate })
  const remove = useMutation({ ...onFail('excluir o cliente'), mutationFn: deleteReportClient, onSuccess: invalidate })

  const rows = useMemo(() => {
    let list = clients ?? []
    if (search.trim()) {
      const q = search.trim().toLowerCase()
      list = list.filter((c) => c.name.toLowerCase().includes(q))
    }
    return list
  }, [clients, search])

  function linkFor(token: string) {
    return `${window.location.origin}/r/${token}`
  }

  async function copyLink(id: number, token: string) {
    const text = linkFor(token)
    let ok = false
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text)
        ok = true
      }
    } catch {
      ok = false
    }
    if (!ok) {
      // Fallback for browsers/contexts that block the async Clipboard API
      // (e.g. clipboard permission denied, non-focused document).
      const textarea = document.createElement('textarea')
      textarea.value = text
      textarea.style.position = 'fixed'
      textarea.style.opacity = '0'
      document.body.appendChild(textarea)
      textarea.focus()
      textarea.select()
      try {
        ok = document.execCommand('copy')
      } catch {
        ok = false
      }
      document.body.removeChild(textarea)
    }
    if (ok) {
      setCopiedId(id)
      setTimeout(() => setCopiedId((v) => (v === id ? null : v)), 1500)
    } else {
      window.prompt('Não foi possível copiar automaticamente. Copie o link abaixo:', text)
    }
  }

  const editingClient = (clients ?? []).find((c) => c.id === editingId) ?? null

  return (
    <AppShell
      title="Relatórios"
      subtitle="Agrupe as contas de anúncios, Páginas e Instagram de cada cliente num único link de relatório"
    >
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative w-64">
          <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
          <Input placeholder="Buscar cliente..." className="pl-8" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <form
          className="flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            if (newName.trim()) create.mutate(newName.trim())
          }}
        >
          <Input
            placeholder="Nome do novo cliente..."
            className="w-56"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
          />
          <Button type="submit" size="sm" disabled={!newName.trim() || create.isPending}>
            <Plus className="size-3.5" /> Novo cliente
          </Button>
        </form>
        <span className="ml-auto text-xs text-muted-foreground">{rows.length} cliente(s)</span>
      </div>

      {error && <p role="alert" className="mb-3 text-sm text-red-600">{error}</p>}

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Cliente</TableHead>
              <TableHead>Contas de anúncios</TableHead>
              <TableHead>Google Ads</TableHead>
              <TableHead>GA4</TableHead>
              <TableHead>Meu Negócio</TableHead>
              <TableHead>Instagram / Páginas</TableHead>
              <TableHead>Envio mensal (PDF)</TableHead>
              <TableHead>Link do relatório</TableHead>
              <TableHead className="text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading &&
              Array.from({ length: 6 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell colSpan={9}>
                    <Skeleton className="h-6 w-full" />
                  </TableCell>
                </TableRow>
              ))}
            {!isLoading && rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={9} className="py-10 text-center text-sm text-muted-foreground">
                  Nenhum cliente encontrado.
                </TableCell>
              </TableRow>
            )}
            {!isLoading &&
              rows.map((c) => {
                const busy = regenerate.isPending || revoke.isPending || remove.isPending
                const igCount = c.report_client_instagram.length
                const resolvedCount = c.report_client_instagram.filter((i) => i.instagram_account_id).length
                return (
                  <TableRow key={c.id} className="cursor-pointer" onClick={() => setEditingId(c.id)}>
                    <TableCell className="font-medium">{c.name}</TableCell>
                    <TableCell>
                      <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                        <Megaphone className="size-3.5" /> {c.report_client_ad_accounts.length}{' '}
                        {c.report_client_ad_accounts.length === 1 ? 'conta' : 'contas'}
                      </span>
                    </TableCell>
                    <TableCell>
                      {c.report_client_google_accounts.length === 0 ? (
                        <span className="text-xs text-muted-foreground">Nenhuma</span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                          <Search className="size-3.5" /> {c.report_client_google_accounts.length}{' '}
                          {c.report_client_google_accounts.length === 1 ? 'conta' : 'contas'}
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      {c.report_client_ga4_properties.length === 0 ? (
                        <span className="text-xs text-muted-foreground">Nenhuma</span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                          <Activity className="size-3.5" /> {c.report_client_ga4_properties.length}{' '}
                          {c.report_client_ga4_properties.length === 1 ? 'propriedade' : 'propriedades'}
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      {c.report_client_gmb_locations.length === 0 ? (
                        <span className="text-xs text-muted-foreground">Nenhuma</span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                          <MapPin className="size-3.5" /> {c.report_client_gmb_locations.length}{' '}
                          {c.report_client_gmb_locations.length === 1 ? 'local' : 'locais'}
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      {igCount === 0 ? (
                        <span className="text-xs text-muted-foreground">Nenhuma</span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                          <AtSign className="size-3.5" /> {resolvedCount}/{igCount} vinculada(s)
                        </span>
                      )}
                    </TableCell>
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      {(() => {
                        const m = monthlyBy.get(c.id)
                        if (!m)
                          return (
                            <Button size="sm" variant="ghost" className="h-7 px-2 text-xs text-muted-foreground" onClick={() => setMonthlyId(c.id)}>
                              <FileText className="size-3.5" /> Escolher grupo
                            </Button>
                          )
                        const st = monthlyStatusText(m)
                        return (
                          <button type="button" className="max-w-[13rem] text-left" onClick={() => setMonthlyId(c.id)} title={st.text}>
                            <span className={`flex items-center gap-1 truncate text-xs font-medium ${m.is_active ? 'text-emerald-700' : 'text-muted-foreground line-through'}`}>
                              <FileText className="size-3.5 shrink-0" /> {m.group_name}
                            </span>
                            <span className={`block truncate text-[11px] ${st.tone === 'error' ? 'text-red-600' : 'text-muted-foreground'}`}>
                              {m.is_active ? st.text : 'Pausado'}
                            </span>
                          </button>
                        )
                      })()}
                    </TableCell>
                    <TableCell className="max-w-[11rem]">
                      {c.report_token ? (
                        <span className="block truncate font-mono text-xs text-muted-foreground" title={linkFor(c.report_token)}>
                          {linkFor(c.report_token)}
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground">Nenhum link ativo</span>
                      )}
                    </TableCell>
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      <div className="flex justify-end gap-2">
                        {c.report_token ? (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busy}
                              title="Visualizar relatório"
                              render={<a href={linkFor(c.report_token)} target="_blank" rel="noreferrer" />}
                            >
                              <Eye className="size-3.5" />
                            </Button>
                            <Button size="sm" variant="outline" disabled={busy} onClick={() => copyLink(c.id, c.report_token!)}>
                              {copiedId === c.id ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
                              {copiedId === c.id ? 'Copiado' : 'Copiar'}
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busy}
                              onClick={() => {
                                if (window.confirm(`Criar um link novo para ${c.name}? O link atual para de funcionar na hora.`)) regenerate.mutate(c.id)
                              }}
                              title="Novo link: gera um link novo e invalida o anterior na hora"
                              aria-label="Novo link"
                            >
                              <RotateCw className="size-3.5" />
                            </Button>
                            <Button size="sm" variant="outline" disabled={busy} onClick={() => { if (window.confirm(`Desativar o link de ${c.name}? O cliente não vai mais conseguir abrir o relatório.`)) revoke.mutate(c.id) }} className="text-red-600 hover:text-red-700" title="Desativar o link" aria-label="Desativar">
                              <XCircle className="size-3.5" />
                            </Button>
                          </>
                        ) : (
                          <Button size="sm" disabled={busy} onClick={() => regenerate.mutate(c.id)}>
                            <Link2 className="size-3.5" /> Gerar link
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busy}
                          onClick={() => {
                            if (confirm(`Excluir o cliente "${c.name}"? Isso remove o link de relatório e os vínculos de contas/Instagram (não apaga dados de campanhas).`)) remove.mutate(c.id)
                          }}
                          className="text-red-600 hover:text-red-700"
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                )
              })}
          </TableBody>
        </Table>
      </div>

      {monthlyId !== null && (() => {
        const mc = (clients ?? []).find((c) => c.id === monthlyId)
        return mc ? <MonthlySendDialog client={mc} current={monthlyBy.get(mc.id)} onClose={() => setMonthlyId(null)} /> : null
      })()}

      <Sheet open={!!editingClient} onOpenChange={(open) => !open && setEditingId(null)}>
        <SheetContent className="w-full overflow-y-auto p-0 sm:max-w-lg">
          {editingClient && <ClientEditor client={editingClient} onChanged={invalidate} />}
        </SheetContent>
      </Sheet>
    </AppShell>
  )
}

function ClientEditor({ client, onChanged }: { client: ReportClient; onChanged: () => void }) {
  const { data: allAccounts } = useQuery({ queryKey: ['accounts-health'], queryFn: getAccountsHealth })
  const { data: allGoogleAccounts } = useQuery({ queryKey: ['google-ads-accounts-health'], queryFn: getGoogleAdsAccountsHealth })
  const { data: allGa4Properties } = useQuery({ queryKey: ['ga4-accounts-health'], queryFn: getGa4AccountsHealth })
  const { data: allGmbLocations } = useQuery({ queryKey: ['gmb-locations-health'], queryFn: getGmbLocationsHealth })
  const { data: allPages } = useQuery({ queryKey: ['facebook-pages'], queryFn: getFacebookPages })
  const { data: allClients } = useQuery({ queryKey: ['report-clients'], queryFn: getReportClients })
  const queryClient = useQueryClient()
  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['report-clients'] })
    onChanged()
  }

  const { error, onFail } = useActionError()
  const [name, setName] = useState(client.name)
  const [pickAccount, setPickAccount] = useState('')
  const [pickGoogleAccount, setPickGoogleAccount] = useState('')
  const [pickGa4Property, setPickGa4Property] = useState('')
  const [pickGmbLocation, setPickGmbLocation] = useState('')
  const [pickPage, setPickPage] = useState('')

  const rename = useMutation({ ...onFail('mudar o nome'), mutationFn: (n: string) => renameReportClient(client.id, n), onSuccess: invalidate })
  const addAcc = useMutation({
    ...onFail('vincular a conta'),
    mutationFn: (adAccountId: number) => addClientAdAccount(client.id, adAccountId),
    onSuccess: () => {
      invalidate()
      setPickAccount('')
    },
  })
  const removeAcc = useMutation({ ...onFail('desvincular a conta'), mutationFn: removeClientAdAccount, onSuccess: invalidate })
  const addGoogleAcc = useMutation({
    ...onFail('vincular a conta Google Ads'),
    mutationFn: (googleAdsAccountId: number) => addClientGoogleAccount(client.id, googleAdsAccountId),
    onSuccess: () => {
      invalidate()
      setPickGoogleAccount('')
    },
  })
  const removeGoogleAcc = useMutation({ ...onFail('desvincular a conta Google Ads'), mutationFn: removeClientGoogleAccount, onSuccess: invalidate })
  const addGa4Prop = useMutation({
    ...onFail('vincular a propriedade GA4'),
    mutationFn: (ga4PropertyId: number) => addClientGa4Property(client.id, ga4PropertyId),
    onSuccess: () => {
      invalidate()
      setPickGa4Property('')
    },
  })
  const removeGa4Prop = useMutation({ ...onFail('desvincular a propriedade GA4'), mutationFn: removeClientGa4Property, onSuccess: invalidate })
  const addGmbLoc = useMutation({
    ...onFail('vincular o local'),
    mutationFn: (gmbLocationId: number) => addClientGmbLocation(client.id, gmbLocationId),
    onSuccess: () => {
      invalidate()
      setPickGmbLocation('')
    },
  })
  const removeGmbLoc = useMutation({ ...onFail('desvincular o local'), mutationFn: removeClientGmbLocation, onSuccess: invalidate })
  const addPage = useMutation({
    ...onFail('vincular a Página'),
    mutationFn: ({ pageId, pageName }: { pageId: string; pageName: string }) => addClientPage(client.id, pageId, pageName),
    onSuccess: () => {
      invalidate()
      setPickPage('')
    },
  })
  const removePage = useMutation({ ...onFail('desvincular a Página'), mutationFn: removeClientPage, onSuccess: invalidate })

  const assignedAccountIds = new Set((allClients ?? []).flatMap((c) => c.report_client_ad_accounts.map((l) => l.ad_account_id)))
  const availableAccounts = (allAccounts ?? []).filter((a) => !assignedAccountIds.has(a.ad_account_id))
  const assignedGoogleAccountIds = new Set(
    (allClients ?? []).flatMap((c) => c.report_client_google_accounts.map((l) => l.google_ads_account_id)),
  )
  const availableGoogleAccounts = (allGoogleAccounts ?? []).filter((a) => !assignedGoogleAccountIds.has(a.google_ads_account_id))
  const assignedGa4PropertyIds = new Set(
    (allClients ?? []).flatMap((c) => c.report_client_ga4_properties.map((l) => l.ga4_property_id)),
  )
  const availableGa4Properties = (allGa4Properties ?? []).filter((p) => !assignedGa4PropertyIds.has(p.ga4_property_id))
  const assignedGmbLocationIds = new Set(
    (allClients ?? []).flatMap((c) => c.report_client_gmb_locations.map((l) => l.gmb_location_id)),
  )
  const linkedPageIds = new Set(client.report_client_instagram.map((l) => l.facebook_page_id))
  const availablePages = (allPages ?? []).filter((p) => !linkedPageIds.has(p.id))
  const availableGmbLocations = (allGmbLocations ?? []).filter((l) => !assignedGmbLocationIds.has(l.gmb_location_id))

  return (
    <div className="flex h-full flex-col">
      <SheetHeader className="border-b">
        <SheetTitle>{client.name}</SheetTitle>
      </SheetHeader>

      <div className="flex-1 space-y-6 overflow-y-auto p-4">
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-muted-foreground">Nome do cliente</label>
          <div className="flex gap-2">
            <Input value={name} onChange={(e) => setName(e.target.value)} />
            <Button size="sm" variant="outline" disabled={name.trim() === client.name || !name.trim() || rename.isPending} onClick={() => rename.mutate(name.trim())}>
              Salvar
            </Button>
          </div>
        </div>

        <div>
          <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
            <Megaphone className="size-3.5" /> Contas de anúncios ({client.report_client_ad_accounts.length})
          </label>
          <div className="space-y-1.5">
            {client.report_client_ad_accounts.map((l) => (
              <div key={l.id} className="flex items-center justify-between rounded-md border px-2.5 py-1.5 text-sm">
                <span>{l.ad_accounts?.name ?? `Conta #${l.ad_account_id}`}</span>
                <Button size="icon-sm" variant="ghost" disabled={removeAcc.isPending} onClick={() => removeAcc.mutate(l.id)}>
                  <Trash2 className="size-3.5 text-red-600" />
                </Button>
              </div>
            ))}
            {client.report_client_ad_accounts.length === 0 && <p className="text-xs text-muted-foreground">Nenhuma conta vinculada ainda.</p>}
          </div>
          <div className="mt-2 flex gap-2">
            <Select value={pickAccount} onValueChange={(v) => setPickAccount(v ?? '')}>
              <SelectTrigger className="w-full">
                <SelectValue>{(v: string) => allAccounts?.find((a) => String(a.ad_account_id) === v)?.account_name ?? 'Selecionar conta de anúncios...'}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {availableAccounts.map((a) => (
                  <SelectItem key={a.ad_account_id} value={String(a.ad_account_id)}>
                    {a.account_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button size="sm" disabled={!pickAccount || addAcc.isPending} onClick={() => addAcc.mutate(Number(pickAccount))}>
              <Plus className="size-3.5" />
            </Button>
          </div>
        </div>

        <div>
          <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
            <Search className="size-3.5" /> Contas Google Ads ({client.report_client_google_accounts.length})
          </label>
          <div className="space-y-1.5">
            {client.report_client_google_accounts.map((l) => (
              <div key={l.id} className="flex items-center justify-between rounded-md border px-2.5 py-1.5 text-sm">
                <span>{l.google_ads_accounts?.name ?? `Conta #${l.google_ads_account_id}`}</span>
                <Button size="icon-sm" variant="ghost" disabled={removeGoogleAcc.isPending} onClick={() => removeGoogleAcc.mutate(l.id)}>
                  <Trash2 className="size-3.5 text-red-600" />
                </Button>
              </div>
            ))}
            {client.report_client_google_accounts.length === 0 && (
              <p className="text-xs text-muted-foreground">Nenhuma conta vinculada ainda.</p>
            )}
          </div>
          <div className="mt-2 flex gap-2">
            <Select value={pickGoogleAccount} onValueChange={(v) => setPickGoogleAccount(v ?? '')}>
              <SelectTrigger className="w-full">
                <SelectValue>{(v: string) => allGoogleAccounts?.find((a) => String(a.google_ads_account_id) === v)?.account_name ?? 'Selecionar conta Google Ads...'}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {availableGoogleAccounts.map((a) => (
                  <SelectItem key={a.google_ads_account_id} value={String(a.google_ads_account_id)}>
                    {a.account_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button size="sm" disabled={!pickGoogleAccount || addGoogleAcc.isPending} onClick={() => addGoogleAcc.mutate(Number(pickGoogleAccount))}>
              <Plus className="size-3.5" />
            </Button>
          </div>
        </div>

        <div>
          <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
            <Activity className="size-3.5" /> Propriedades GA4 ({client.report_client_ga4_properties.length})
          </label>
          <div className="space-y-1.5">
            {client.report_client_ga4_properties.map((l) => (
              <div key={l.id} className="flex items-center justify-between rounded-md border px-2.5 py-1.5 text-sm">
                <span>{l.ga4_properties?.property_name ?? `Propriedade #${l.ga4_property_id}`}</span>
                <Button size="icon-sm" variant="ghost" disabled={removeGa4Prop.isPending} onClick={() => removeGa4Prop.mutate(l.id)}>
                  <Trash2 className="size-3.5 text-red-600" />
                </Button>
              </div>
            ))}
            {client.report_client_ga4_properties.length === 0 && (
              <p className="text-xs text-muted-foreground">Nenhuma propriedade vinculada ainda.</p>
            )}
          </div>
          <div className="mt-2 flex gap-2">
            <Select value={pickGa4Property} onValueChange={(v) => setPickGa4Property(v ?? '')}>
              <SelectTrigger className="w-full">
                <SelectValue>{(v: string) => allGa4Properties?.find((p) => String(p.ga4_property_id) === v)?.property_name ?? 'Selecionar propriedade GA4...'}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {availableGa4Properties.map((p) => (
                  <SelectItem key={p.ga4_property_id} value={String(p.ga4_property_id)}>
                    {p.property_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button size="sm" disabled={!pickGa4Property || addGa4Prop.isPending} onClick={() => addGa4Prop.mutate(Number(pickGa4Property))}>
              <Plus className="size-3.5" />
            </Button>
          </div>
        </div>

        <div>
          <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
            <MapPin className="size-3.5" /> Locais do Perfil de Empresa ({client.report_client_gmb_locations.length})
          </label>
          <div className="space-y-1.5">
            {client.report_client_gmb_locations.map((l) => (
              <div key={l.id} className="flex items-center justify-between rounded-md border px-2.5 py-1.5 text-sm">
                <span>{l.gmb_locations?.title ?? `Local #${l.gmb_location_id}`}</span>
                <Button size="icon-sm" variant="ghost" disabled={removeGmbLoc.isPending} onClick={() => removeGmbLoc.mutate(l.id)}>
                  <Trash2 className="size-3.5 text-red-600" />
                </Button>
              </div>
            ))}
            {client.report_client_gmb_locations.length === 0 && (
              <p className="text-xs text-muted-foreground">Nenhum local vinculado ainda.</p>
            )}
          </div>
          <div className="mt-2 flex gap-2">
            <Select value={pickGmbLocation} onValueChange={(v) => setPickGmbLocation(v ?? '')}>
              <SelectTrigger className="w-full">
                <SelectValue>{(v: string) => allGmbLocations?.find((l) => String(l.gmb_location_id) === v)?.location_name ?? 'Selecionar local do Perfil de Empresa...'}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {availableGmbLocations.map((l) => (
                  <SelectItem key={l.gmb_location_id} value={String(l.gmb_location_id)}>
                    {l.location_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button size="sm" disabled={!pickGmbLocation || addGmbLoc.isPending} onClick={() => addGmbLoc.mutate(Number(pickGmbLocation))}>
              <Plus className="size-3.5" />
            </Button>
          </div>
        </div>

        <div>
          <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
            <AtSign className="size-3.5" /> Páginas / Instagram ({client.report_client_instagram.length})
          </label>
          <div className="space-y-1.5">
            {client.report_client_instagram.map((l) => (
              <div key={l.id} className="flex items-center justify-between rounded-md border px-2.5 py-1.5 text-sm">
                <div>
                  <div>{l.facebook_page_name ?? l.facebook_page_id}</div>
                  {l.instagram_accounts?.username ? (
                    <span className="inline-flex items-center gap-1 text-xs text-emerald-600">
                      <Check className="size-3" /> @{l.instagram_accounts.username}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs text-amber-600">
                      <Clock className="size-3" /> aguardando resolução (próxima sincronização)
                    </span>
                  )}
                </div>
                <Button size="icon-sm" variant="ghost" disabled={removePage.isPending} onClick={() => removePage.mutate(l.id)}>
                  <Trash2 className="size-3.5 text-red-600" />
                </Button>
              </div>
            ))}
            {client.report_client_instagram.length === 0 && <p className="text-xs text-muted-foreground">Nenhuma página vinculada ainda.</p>}
          </div>
          <div className="mt-2 flex gap-2">
            <Select value={pickPage} onValueChange={(v) => setPickPage(v ?? '')}>
              <SelectTrigger className="w-full">
                <SelectValue>{(v: string) => allPages?.find((p) => p.id === v)?.name ?? 'Selecionar Página do Facebook...'}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {availablePages.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              size="sm"
              disabled={!pickPage || addPage.isPending}
              onClick={() => {
                const page = (allPages ?? []).find((p) => p.id === pickPage)
                if (page) addPage.mutate({ pageId: page.id, pageName: page.name })
              }}
            >
              <Plus className="size-3.5" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
