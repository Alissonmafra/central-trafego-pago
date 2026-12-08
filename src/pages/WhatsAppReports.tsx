import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Plus,
  Pencil,
  Copy,
  Send,
  FlaskConical,
  History,
  Pause,
  Play,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { cn } from '@/lib/utils'
import { dateInAccountTz, resolvePreset } from '@/lib/period'
import {
  getReportClients,
  getWhatsAppAutomations,
  createWhatsAppAutomation,
  updateWhatsAppAutomation,
  deleteWhatsAppAutomation,
  getWhatsAppDeliveries,
  getEvolutionInstances,
  getEvolutionGroups,
  syncEvolutionGroups,
  sendWhatsAppReportNow,
} from '@/lib/api'
import type {
  WhatsAppReportAutomation,
  WhatsAppReportDestinationType,
  WhatsAppReportFrequency,
  WhatsAppReportFormat,
  EvolutionGroup,
} from '@/types'

const WEEKDAY_LABELS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']

function fmtDateTime(iso: string | null) {
  if (!iso) return '—'
  return new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
}

function statusBadge(a: WhatsAppReportAutomation) {
  if (!a.is_active) return <Badge variant="secondary">Pausada</Badge>
  if (a.frequency === 'manual') return <Badge variant="outline">Manual</Badge>
  return <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200">Ativa</Badge>
}

interface FormState {
  id?: number
  report_client_id: number | null
  ad_account_ids: number[]
  evolution_instance_name: string
  destination_type: WhatsAppReportDestinationType
  destination_id: string
  destination_name: string
  frequency: WhatsAppReportFrequency
  weekday: number
  send_time: string
  report_format: WhatsAppReportFormat
  include_ai_analysis: boolean
  compare_previous_period: boolean
  include_campaigns: boolean
  include_adsets: boolean
}

function emptyForm(): FormState {
  return {
    report_client_id: null,
    ad_account_ids: [],
    evolution_instance_name: '',
    destination_type: 'group',
    destination_id: '',
    destination_name: '',
    frequency: 'daily',
    weekday: 1,
    send_time: '08:00',
    report_format: 'resumido',
    include_ai_analysis: false,
    compare_previous_period: false,
    include_campaigns: false,
    include_adsets: false,
  }
}

export default function WhatsAppReports() {
  const qc = useQueryClient()
  const [sheetOpen, setSheetOpen] = useState(false)
  const [form, setForm] = useState<FormState>(emptyForm())
  const [historyAutomation, setHistoryAutomation] = useState<WhatsAppReportAutomation | null>(null)
  const [testDialog, setTestDialog] = useState<{ automation: WhatsAppReportAutomation; isNow: boolean } | null>(null)

  const { data: automations, isLoading } = useQuery({ queryKey: ['wa-automations'], queryFn: getWhatsAppAutomations })
  const { data: clients } = useQuery({ queryKey: ['report-clients'], queryFn: getReportClients })
  const { data: deliveries } = useQuery({ queryKey: ['wa-deliveries-today'], queryFn: () => getWhatsAppDeliveries(), refetchInterval: 60_000 })

  const todaySends = useMemo(() => {
    const today = dateInAccountTz(new Date())
    return (deliveries ?? []).filter((d) => dateInAccountTz(new Date(d.created_at)) === today)
  }, [deliveries])

  const dashboard = {
    active: (automations ?? []).filter((a) => a.is_active).length,
    today: todaySends.length,
    sent: todaySends.filter((d) => d.status === 'sent').length,
    failed: todaySends.filter((d) => d.status === 'failed').length,
  }

  const deleteMut = useMutation({
    mutationFn: (id: number) => deleteWhatsAppAutomation(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['wa-automations'] }),
  })
  const [toggleError, setToggleError] = useState<string | null>(null)
  const toggleActiveMut = useMutation({
    mutationFn: async (a: WhatsAppReportAutomation) => {
      if (!a.is_active) {
        const instances = await qc.fetchQuery({ queryKey: ['evolution-instances'], queryFn: getEvolutionInstances })
        if (instances.find((i) => i.instance_name === a.evolution_instance_name)?.connection_status !== 'open') {
          setToggleError(`WhatsApp "${a.evolution_instance_name}" desconectado — reconecte a instância antes de ativar essa automação.`)
          return
        }
      }
      await updateWhatsAppAutomation(a.id, { is_active: !a.is_active, next_run_at: null })
    },
    onMutate: () => setToggleError(null),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['wa-automations'] }),
    onError: (_err, a) => setToggleError(`Não foi possível ${a.is_active ? 'pausar' : 'ativar'} a automação. Tente de novo.`),
  })

  function openNew() {
    setForm(emptyForm())
    setSheetOpen(true)
  }
  function openEdit(a: WhatsAppReportAutomation) {
    setForm({
      id: a.id,
      report_client_id: a.report_client_id,
      ad_account_ids: a.ad_account_ids,
      evolution_instance_name: a.evolution_instance_name,
      destination_type: a.destination_type,
      destination_id: a.destination_id,
      destination_name: a.destination_name,
      frequency: a.frequency,
      weekday: a.weekday ?? 1,
      send_time: a.send_time?.slice(0, 5) ?? '08:00',
      report_format: a.report_format,
      include_ai_analysis: a.include_ai_analysis,
      compare_previous_period: a.compare_previous_period,
      include_campaigns: a.include_campaigns,
      include_adsets: a.include_adsets,
    })
    setSheetOpen(true)
  }
  function duplicate(a: WhatsAppReportAutomation) {
    openEdit(a)
    setForm((f) => ({ ...f, id: undefined }))
  }

  return (
    <AppShell title="Relatórios WhatsApp" subtitle="Envio automático e manual de resumos das campanhas dos clientes pelo WhatsApp">
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <SummaryCard label="Automações ativas" value={dashboard.active} />
        <SummaryCard label="Envios hoje" value={dashboard.today} />
        <SummaryCard label="Enviados com sucesso" value={dashboard.sent} tone="text-emerald-600" />
        <SummaryCard label="Falhas hoje" value={dashboard.failed} tone={dashboard.failed > 0 ? 'text-red-600' : undefined} />
      </div>

      <div className="mb-4 flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{(automations ?? []).length} automação(ões) configurada(s)</p>
        <Button size="sm" onClick={openNew}>
          <Plus className="mr-1.5 size-4" /> Nova automação
        </Button>
      </div>

      {toggleError && <p role="alert" className="mb-3 text-sm text-red-600">{toggleError}</p>}

      {isLoading ? (
        <Skeleton className="h-64 w-full rounded-xl" />
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Cliente</TableHead>
                <TableHead>Instância</TableHead>
                <TableHead>Destinatário</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead>Frequência</TableHead>
                <TableHead>Próximo envio</TableHead>
                <TableHead>Último envio</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(automations ?? []).length === 0 && (
                <TableRow>
                  <TableCell colSpan={9} className="py-10 text-center text-sm text-muted-foreground">
                    Nenhuma automação configurada ainda.
                  </TableCell>
                </TableRow>
              )}
              {(automations ?? []).map((a) => (
                <TableRow key={a.id}>
                  <TableCell className="font-medium">{a.report_clients?.name ?? `#${a.report_client_id}`}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{a.evolution_instance_name}</TableCell>
                  <TableCell className="max-w-40 truncate text-xs" title={a.destination_name}>{a.destination_name}</TableCell>
                  <TableCell className="text-xs">{a.destination_type === 'group' ? 'Grupo' : 'Número'}</TableCell>
                  <TableCell className="text-xs">
                    {a.frequency === 'daily' ? `Diário ${a.send_time?.slice(0, 5)}` : a.frequency === 'weekly' ? `Semanal (${WEEKDAY_LABELS[a.weekday ?? 1]}) ${a.send_time?.slice(0, 5)}` : 'Manual'}
                  </TableCell>
                  <TableCell className="text-xs">{fmtDateTime(a.next_run_at)}</TableCell>
                  <TableCell className="text-xs">{fmtDateTime(a.last_run_at)}</TableCell>
                  <TableCell>{statusBadge(a)}</TableCell>
                  <TableCell>
                    <div className="flex items-center justify-end gap-1">
                      <Button size="icon" variant="ghost" title="Editar" onClick={() => openEdit(a)}>
                        <Pencil className="size-3.5" />
                      </Button>
                      <Button size="icon" variant="ghost" title="Duplicar" onClick={() => duplicate(a)}>
                        <Copy className="size-3.5" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        title={a.is_active ? 'Pausar' : 'Ativar'}
                        disabled={toggleActiveMut.isPending}
                        onClick={() => toggleActiveMut.mutate(a)}
                      >
                        {a.is_active ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
                      </Button>
                      <Button size="icon" variant="ghost" title="Enviar agora" onClick={() => setTestDialog({ automation: a, isNow: true })}>
                        <Send className="size-3.5" />
                      </Button>
                      <Button size="icon" variant="ghost" title="Testar envio" onClick={() => setTestDialog({ automation: a, isNow: false })}>
                        <FlaskConical className="size-3.5" />
                      </Button>
                      <Button size="icon" variant="ghost" title="Ver histórico" onClick={() => setHistoryAutomation(a)}>
                        <History className="size-3.5" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        title="Excluir"
                        onClick={() => {
                          if (confirm(`Excluir a automação de "${a.report_clients?.name}"? Essa ação não pode ser desfeita.`)) deleteMut.mutate(a.id)
                        }}
                      >
                        <Trash2 className="size-3.5 text-red-500" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <AutomationSheet open={sheetOpen} onOpenChange={setSheetOpen} form={form} setForm={setForm} clients={clients ?? []} />

      {historyAutomation && <HistoryDialog automation={historyAutomation} onClose={() => setHistoryAutomation(null)} />}
      {testDialog && (
        <TestSendDialog
          automation={testDialog.automation}
          isNow={testDialog.isNow}
          onClose={() => setTestDialog(null)}
        />
      )}
    </AppShell>
  )
}

function SummaryCard({ label, value, tone }: { label: string; value: number; tone?: string }) {
  return (
    <div className="rounded-lg border bg-card p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={cn('mt-1 text-2xl font-semibold', tone)}>{value}</p>
    </div>
  )
}

// ============================================================
// Sheet de criação/edição
// ============================================================
function AutomationSheet({
  open,
  onOpenChange,
  form,
  setForm,
  clients,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  form: FormState
  setForm: (f: FormState | ((f: FormState) => FormState)) => void
  clients: { id: number; name: string; report_client_ad_accounts: { ad_account_id: number }[] }[]
}) {
  const qc = useQueryClient()
  const [groupSearch, setGroupSearch] = useState('')
  const [syncing, setSyncing] = useState(false)

  const { data: instances } = useQuery({ queryKey: ['evolution-instances'], queryFn: getEvolutionInstances, enabled: open })
  const { data: groups } = useQuery({
    queryKey: ['evolution-groups', form.evolution_instance_name, groupSearch],
    queryFn: () => getEvolutionGroups(form.evolution_instance_name, groupSearch || undefined),
    enabled: open && !!form.evolution_instance_name && form.destination_type === 'group',
  })

  const selectedInstance = (instances ?? []).find((i) => i.instance_name === form.evolution_instance_name)
  const selectedClient = clients.find((c) => c.id === form.report_client_id)

  const saveMut = useMutation({
    mutationFn: async () => {
      const payload = {
        report_client_id: form.report_client_id!,
        platform: 'meta_ads' as const,
        ad_account_ids: form.ad_account_ids.length > 0 ? form.ad_account_ids : (selectedClient?.report_client_ad_accounts.map((l) => l.ad_account_id) ?? []),
        evolution_instance_name: form.evolution_instance_name,
        destination_type: form.destination_type,
        destination_id: form.destination_id,
        destination_name: form.destination_name,
        frequency: form.frequency,
        weekday: form.frequency === 'weekly' ? form.weekday : null,
        send_time: form.send_time,
        timezone: 'America/Sao_Paulo',
        report_format: form.report_format,
        include_ai_analysis: form.include_ai_analysis,
        compare_previous_period: form.compare_previous_period,
        include_campaigns: form.include_campaigns,
        include_adsets: form.include_adsets,
      }
      if (form.id) {
        await updateWhatsAppAutomation(form.id, payload)
      } else {
        // Nunca ativa sozinha ao criar (o usuário ativa depois, via botão "Ativar" na lista).
        await createWhatsAppAutomation({ ...payload, is_active: false })
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['wa-automations'] })
      onOpenChange(false)
    },
  })

  async function handleSyncGroups() {
    if (!form.evolution_instance_name) return
    setSyncing(true)
    try {
      await syncEvolutionGroups(form.evolution_instance_name)
    } catch {
      setSyncing(false)
      return
    }
    setTimeout(() => {
      qc.invalidateQueries({ queryKey: ['evolution-groups'] })
      setSyncing(false)
    }, 8000)
  }

  const canSave =
    !!form.report_client_id &&
    !!form.evolution_instance_name &&
    !!form.destination_id &&
    (form.frequency !== 'weekly' || form.weekday !== null)

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-xl">
        <SheetHeader>
          <SheetTitle>{form.id ? 'Editar automação' : 'Novo relatório WhatsApp'}</SheetTitle>
        </SheetHeader>

        <div className="space-y-6 px-4 pb-6">
          <Field label="Cliente">
            <Select
              value={form.report_client_id ? String(form.report_client_id) : ''}
              onValueChange={(v) => setForm((f) => ({ ...f, report_client_id: v ? Number(v) : null }))}
            >
              <SelectTrigger>
                <SelectValue>{(v: string) => clients.find((c) => String(c.id) === v)?.name ?? 'Selecione o cliente'}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {clients.map((c) => (
                  <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {selectedClient && (
              <p className="mt-1 text-xs text-muted-foreground">
                {selectedClient.report_client_ad_accounts.length} conta(s) Meta Ads vinculada(s) — todas incluídas no relatório.
              </p>
            )}
          </Field>

          <Field label="Instância WhatsApp (Evolution API)">
            <Select
              value={form.evolution_instance_name}
              onValueChange={(v) => setForm((f) => ({ ...f, evolution_instance_name: v ?? '', destination_id: '', destination_name: '' }))}
            >
              <SelectTrigger><SelectValue placeholder="Selecione a instância" /></SelectTrigger>
              <SelectContent>
                {(instances ?? []).map((i) => (
                  <SelectItem key={i.instance_name} value={i.instance_name}>
                    {i.instance_name} {i.connection_status === 'open' ? '🟢' : '🔴'}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {selectedInstance && (
              <p className={cn('mt-1 text-xs', selectedInstance.connection_status === 'open' ? 'text-emerald-600' : 'text-red-600')}>
                {selectedInstance.connection_status === 'open'
                  ? `🟢 Conectada — ${selectedInstance.profile_name ?? selectedInstance.owner_jid ?? ''}`
                  : '🔴 WhatsApp desconectado — não é possível ativar essa automação até reconectar.'}
              </p>
            )}
          </Field>

          <Field label="Tipo de destinatário">
            <div className="flex gap-2">
              <ToggleButton active={form.destination_type === 'individual'} onClick={() => setForm((f) => ({ ...f, destination_type: 'individual', destination_id: '', destination_name: '' }))}>
                Número individual
              </ToggleButton>
              <ToggleButton active={form.destination_type === 'group'} onClick={() => setForm((f) => ({ ...f, destination_type: 'group', destination_id: '', destination_name: '' }))}>
                Grupo do WhatsApp
              </ToggleButton>
            </div>
          </Field>

          {form.destination_type === 'individual' ? (
            <Field label="Número (com DDI + DDD)">
              <Input
                placeholder="Ex: 5500000000000"
                value={form.destination_id}
                onChange={(e) => {
                  const digits = e.target.value.replace(/\D/g, '')
                  // o nome acompanha o número até alguém digitar um nome próprio
                  setForm((f) => ({
                    ...f,
                    destination_id: digits,
                    destination_name: !f.destination_name || f.destination_name === f.destination_id ? digits : f.destination_name,
                  }))
                }}
              />
              <Input
                className="mt-2"
                placeholder="Nome do contato (só pra identificação na lista)"
                value={form.destination_name}
                onChange={(e) => setForm((f) => ({ ...f, destination_name: e.target.value }))}
              />
            </Field>
          ) : (
            <Field label="Grupo do WhatsApp">
              {!form.evolution_instance_name ? (
                <p className="text-xs text-muted-foreground">Selecione a instância primeiro.</p>
              ) : form.destination_id ? (
                <div className="flex items-center justify-between rounded-lg border p-2.5">
                  <span className="truncate text-sm font-medium">{form.destination_name}</span>
                  <Button size="icon" variant="ghost" onClick={() => setForm((f) => ({ ...f, destination_id: '', destination_name: '' }))}>
                    <X className="size-3.5" />
                  </Button>
                </div>
              ) : (
                <div>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                      <Input className="pl-8" placeholder="Pesquisar grupo..." value={groupSearch} onChange={(e) => setGroupSearch(e.target.value)} />
                    </div>
                    <Button type="button" size="icon" variant="outline" title="Atualizar grupos" disabled={syncing} onClick={handleSyncGroups}>
                      <RefreshCw className={cn('size-3.5', syncing && 'animate-spin')} />
                    </Button>
                  </div>
                  {syncing && <p className="mt-1 text-xs text-muted-foreground">Sincronizando grupos com o WhatsApp — pode levar alguns minutos para muitos grupos.</p>}
                  <div className="mt-2 max-h-56 overflow-y-auto rounded-lg border">
                    {(groups ?? []).length === 0 ? (
                      <p className="p-3 text-center text-xs text-muted-foreground">
                        {groupSearch ? 'Nenhum grupo encontrado.' : 'Nenhum grupo sincronizado ainda — clique em atualizar.'}
                      </p>
                    ) : (
                      (groups ?? []).map((g: EvolutionGroup) => (
                        <button
                          key={g.remote_group_id}
                          type="button"
                          className="flex w-full items-center justify-between border-b px-3 py-2 text-left text-sm last:border-0 hover:bg-muted/50"
                          onClick={() => setForm((f) => ({ ...f, destination_id: g.remote_group_id, destination_name: g.group_name }))}
                        >
                          <span className="truncate">{g.group_name}</span>
                          {g.participant_count != null && <span className="ml-2 shrink-0 text-xs text-muted-foreground">{g.participant_count} membros</span>}
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </Field>
          )}

          <Field label="Frequência">
            <div className="flex gap-2">
              {(['manual', 'daily', 'weekly'] as const).map((f) => (
                <ToggleButton key={f} active={form.frequency === f} onClick={() => setForm((s) => ({ ...s, frequency: f }))}>
                  {f === 'manual' ? 'Manual' : f === 'daily' ? 'Diário' : 'Semanal'}
                </ToggleButton>
              ))}
            </div>
          </Field>

          {form.frequency !== 'manual' && (
            <Field label={form.frequency === 'daily' ? 'Horário de envio (relatório traz o dia anterior)' : 'Dia da semana e horário (relatório traz os 7 dias anteriores)'}>
              <div className="flex gap-2">
                {form.frequency === 'weekly' && (
                  <Select value={String(form.weekday)} onValueChange={(v) => setForm((f) => ({ ...f, weekday: Number(v) }))}>
                    <SelectTrigger className="w-40"><SelectValue>{(v: string) => WEEKDAY_LABELS[Number(v)]}</SelectValue></SelectTrigger>
                    <SelectContent>
                      {WEEKDAY_LABELS.map((w, i) => (
                        <SelectItem key={i} value={String(i)}>{w}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
                <Input type="time" className="w-32" value={form.send_time} onChange={(e) => setForm((f) => ({ ...f, send_time: e.target.value }))} />
              </div>
            </Field>
          )}

          <Field label="Formato do relatório">
            <div className="flex gap-2">
              <ToggleButton active={form.report_format === 'resumido'} onClick={() => setForm((f) => ({ ...f, report_format: 'resumido' }))}>Resumido</ToggleButton>
              <ToggleButton active={form.report_format === 'completo'} onClick={() => setForm((f) => ({ ...f, report_format: 'completo' }))}>Completo</ToggleButton>
            </div>
          </Field>

          <Field label="Opções">
            <div className="flex flex-wrap gap-2">
              <ToggleButton active={form.compare_previous_period} onClick={() => setForm((f) => ({ ...f, compare_previous_period: !f.compare_previous_period }))}>
                Comparar com período anterior
              </ToggleButton>
              <ToggleButton active={form.include_adsets} onClick={() => setForm((f) => ({ ...f, include_adsets: !f.include_adsets }))}>
                Destaque de melhor conjunto
              </ToggleButton>
              {form.report_format === 'completo' && (
                <ToggleButton active={form.include_campaigns} onClick={() => setForm((f) => ({ ...f, include_campaigns: !f.include_campaigns }))}>
                  Detalhamento por campanha
                </ToggleButton>
              )}
              <ToggleButton active={form.include_ai_analysis} onClick={() => setForm((f) => ({ ...f, include_ai_analysis: !f.include_ai_analysis }))}>
                Incluir análise da IA (em breve)
              </ToggleButton>
            </div>
          </Field>

          <div className="flex justify-end gap-2 border-t pt-4">
            <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button disabled={!canSave || saveMut.isPending} onClick={() => saveMut.mutate()}>
              {saveMut.isPending ? 'Salvando...' : form.id ? 'Salvar alterações' : 'Salvar automação'}
            </Button>
          </div>
          {!form.id && (
            <p className="text-center text-xs text-muted-foreground">
              A automação é salva pausada. Use "Testar envio" pra conferir a mensagem e depois ative na lista.
            </p>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-1.5 block text-xs font-medium text-muted-foreground">{label}</label>
      {children}
    </div>
  )
}

function ToggleButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors',
        active ? 'border-primary bg-primary/5 text-primary' : 'border-border bg-card text-muted-foreground hover:bg-muted/50',
      )}
    >
      {children}
    </button>
  )
}

// ============================================================
// Histórico de envios
// ============================================================
function HistoryDialog({ automation, onClose }: { automation: WhatsAppReportAutomation; onClose: () => void }) {
  const { data, isLoading } = useQuery({
    queryKey: ['wa-deliveries', automation.id],
    queryFn: () => getWhatsAppDeliveries(automation.id),
  })
  const [expanded, setExpanded] = useState<number | null>(null)

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogTitle>Histórico — {automation.report_clients?.name}</DialogTitle>
        {isLoading ? (
          <Skeleton className="h-48 w-full" />
        ) : (data ?? []).length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">Nenhum envio registrado ainda.</p>
        ) : (
          <div className="max-h-[60vh] space-y-2 overflow-y-auto">
            {(data ?? []).map((d) => (
              <div key={d.id} className="rounded-lg border p-3 text-sm">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-medium">{fmtDateTime(d.created_at)}</span>
                    <span className="ml-2 text-xs text-muted-foreground">
                      Período: {d.period_start} a {d.period_end}
                    </span>
                    {d.is_test && <Badge variant="outline" className="ml-2">Teste</Badge>}
                  </div>
                  <Badge
                    className={cn(
                      d.status === 'sent' && 'bg-emerald-50 text-emerald-700 border-emerald-200',
                      d.status === 'failed' && 'bg-red-50 text-red-700 border-red-200',
                      d.status === 'pending' && 'bg-amber-50 text-amber-700 border-amber-200',
                    )}
                  >
                    {d.status === 'sent' ? 'Enviado' : d.status === 'failed' ? 'Falhou' : d.status === 'pending' ? 'Pendente' : 'Cancelado'}
                  </Badge>
                </div>
                {d.error_message && <p className="mt-1 text-xs text-red-600">{d.error_message}</p>}
                <button className="mt-1.5 text-xs font-medium text-primary hover:underline" onClick={() => setExpanded(expanded === d.id ? null : d.id)}>
                  {expanded === d.id ? 'Ocultar mensagem' : 'Ver mensagem'}
                </button>
                {expanded === d.id && (
                  <pre className="mt-2 whitespace-pre-wrap rounded bg-muted/50 p-2.5 text-xs">{d.message_content ?? '—'}</pre>
                )}
              </div>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

// ============================================================
// Enviar agora / Testar envio
// ============================================================
function TestSendDialog({ automation, isNow, onClose }: { automation: WhatsAppReportAutomation; isNow: boolean; onClose: () => void }) {
  const yesterday = resolvePreset('yesterday').start
  const [start, setStart] = useState(yesterday)
  const [end, setEnd] = useState(yesterday)
  const [result, setResult] = useState<string | null>(null)
  const [sending, setSending] = useState(false)

  async function handleSend() {
    setSending(true)
    setResult(null)
    try {
      const res = await sendWhatsAppReportNow({
        automation_id: isNow ? automation.id : null,
        report_client_id: automation.report_client_id,
        period_start: start,
        period_end: end,
        evolution_instance_name: automation.evolution_instance_name,
        destination_type: automation.destination_type,
        destination_id: automation.destination_id,
        destination_name: automation.destination_name,
        report_format: automation.report_format,
        include_ai_analysis: automation.include_ai_analysis,
        compare_previous_period: automation.compare_previous_period,
        include_campaigns: automation.include_campaigns,
        include_adsets: automation.include_adsets,
        is_test: !isNow,
      })
      setResult(res.status === 'already_sent' ? 'Esse período já tinha sido enviado antes — nada foi reenviado.' : 'Enviado com sucesso!')
    } catch (err) {
      setResult(`Falha ao enviar: ${err instanceof Error && err.message ? err.message : 'confira o histórico.'}`)
    } finally {
      setSending(false)
    }
  }

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md">
        <DialogTitle>{isNow ? 'Enviar relatório agora' : 'Testar envio'}</DialogTitle>
        <p className="text-sm">
          {isNow ? 'Enviando de verdade' : <span className="font-medium text-amber-600">🧪 Teste — identificado na mensagem</span>} para:{' '}
          <strong>{automation.destination_type === 'group' ? `Grupo: ${automation.destination_name}` : automation.destination_name}</strong>
        </p>
        <div className="grid grid-cols-2 gap-2">
          <Field label="De">
            <Input type="date" value={start} onChange={(e) => setStart(e.target.value)} />
          </Field>
          <Field label="Até">
            <Input type="date" value={end} onChange={(e) => setEnd(e.target.value)} />
          </Field>
        </div>
        {result && <p className="text-sm">{result}</p>}
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>Fechar</Button>
          <Button disabled={sending} onClick={handleSend}>
            {sending ? 'Enviando...' : 'Confirmar envio'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
