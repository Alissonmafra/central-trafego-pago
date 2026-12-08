import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { RefreshCw, Search, Send, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { cn } from '@/lib/utils'
import {
  deleteMonthlyReportSend,
  getEvolutionGroups,
  getEvolutionInstances,
  saveMonthlyReportSend,
  sendMonthlyReportNow,
  syncEvolutionGroups,
  type MonthlyReportSend,
} from '@/lib/api'

const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

/** "2026-10-01" → "outubro/2026" */
export function monthLabel(iso: string) {
  const [y, m] = iso.split('-').map(Number)
  return `${MONTHS[m - 1]}/${y}`
}

/** Mês que o próximo envio automático (dia 1º) cobre: o mês atual, horário de Brasília. */
function currentMonthLabel() {
  const [y, m] = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit' })
    .format(new Date())
    .split('-')
    .map(Number)
  return `${MONTHS[m - 1]}/${y}`
}

/** Mês que o "Enviar agora" manda (o anterior ao mês atual, horário de Brasília). */
function previousMonthLabel() {
  const [y, m] = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit' })
    .format(new Date())
    .split('-')
    .map(Number)
  return m === 1 ? `dezembro/${y - 1}` : `${MONTHS[m - 2]}/${y}`
}

export function monthlyStatusText(s: MonthlyReportSend): { text: string; tone: 'ok' | 'error' | 'muted' } {
  if (s.last_status === 'failed') return { text: `Falhou: ${s.last_error ?? 'sem detalhe'}`, tone: 'error' }
  if (s.last_status === 'sending') return { text: 'Enviando agora…', tone: 'muted' }
  if (s.last_period && s.last_sent_at) {
    const when = new Date(s.last_sent_at).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
    return { text: `Último: ${monthLabel(s.last_period)}, enviado ${when}${s.last_docs_total && s.last_docs_total > 1 ? ` (${s.last_docs_total} PDFs)` : ''}`, tone: 'ok' }
  }
  return { text: 'Ainda não enviado', tone: 'muted' }
}

export function MonthlySendDialog({
  client,
  current,
  onClose,
}: {
  client: { id: number; name: string; report_token: string | null; report_client_gmb_locations: { gmb_location_id: number }[] }
  current: MonthlyReportSend | undefined
  onClose: () => void
}) {
  const qc = useQueryClient()
  const [instance, setInstance] = useState(current?.evolution_instance_name ?? 'Agencia')
  const [group, setGroup] = useState<{ id: string; name: string } | null>(current ? { id: current.group_id, name: current.group_name } : null)
  const [active, setActive] = useState(current?.is_active ?? true)
  const gbpCount = client.report_client_gmb_locations.length
  const [includeMeta, setIncludeMeta] = useState(current?.include_meta ?? !!client.report_token)
  const [includeGbp, setIncludeGbp] = useState(current?.include_gbp ?? false)
  const [search, setSearch] = useState('')
  const [syncing, setSyncing] = useState(false)
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null)

  const { data: instances } = useQuery({ queryKey: ['evolution-instances'], queryFn: getEvolutionInstances })
  const { data: groups } = useQuery({
    queryKey: ['evolution-groups', instance, search],
    queryFn: () => getEvolutionGroups(instance, search || undefined),
    enabled: !!instance && !group,
    // a atualização dos grupos leva 1–2 min: enquanto roda, recarrega a lista a cada 10s
    refetchInterval: syncing ? 10_000 : false,
  })
  const selectedInstance = (instances ?? []).find((i) => i.instance_name === instance)
  const refresh = () => qc.invalidateQueries({ queryKey: ['monthly-report-sends'] })

  const payload = () => ({
    report_client_id: client.id,
    evolution_instance_name: instance,
    group_id: group!.id,
    group_name: group!.name,
    is_active: active,
    include_meta: includeMeta,
    include_gbp: includeGbp,
  })
  // quantos PDFs saem por mês com as opções marcadas
  const docs = (includeMeta && client.report_token ? 1 : 0) + (includeGbp ? gbpCount : 0)

  const save = useMutation({
    mutationFn: () => saveMonthlyReportSend(payload()),
    onSuccess: () => {
      refresh()
      onClose()
    },
    onError: () => setMessage({ text: 'Não foi possível salvar. Tente de novo.', error: true }),
  })
  const remove = useMutation({
    mutationFn: () => deleteMonthlyReportSend(client.id),
    onSuccess: () => {
      refresh()
      onClose()
    },
    onError: () => setMessage({ text: 'Não foi possível remover. Tente de novo.', error: true }),
  })
  const sendNow = useMutation({
    mutationFn: async () => {
      // salva antes, para o robô usar o grupo que está na tela
      await saveMonthlyReportSend(payload())
      return sendMonthlyReportNow(client.id)
    },
    onMutate: () => setMessage({ text: `Gerando ${docs > 1 ? `os ${docs} PDFs` : 'o PDF'} e enviando… pode levar ${docs > 1 ? 'alguns minutos' : 'até um minuto'}.` }),
    onSuccess: () => setMessage({ text: `Enviado no grupo ${group!.name}.` }),
    onError: (e) => setMessage({ text: e instanceof Error && e.message ? e.message : 'Falha ao enviar.', error: true }),
    onSettled: refresh,
  })

  async function handleSync() {
    setSyncing(true)
    try {
      await syncEvolutionGroups(instance)
    } catch {
      setSyncing(false)
      return
    }
    setTimeout(() => {
      qc.invalidateQueries({ queryKey: ['evolution-groups'] })
      setSyncing(false)
    }, 150_000)
  }

  const busy = save.isPending || remove.isPending || sendNow.isPending
  const disconnected = selectedInstance && selectedInstance.connection_status !== 'open'

  return (
    <Dialog open onOpenChange={(v) => !v && !sendNow.isPending && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogTitle>Envio mensal — {client.name}</DialogTitle>
        <p className="text-sm text-muted-foreground">
          Todo dia 1º, às 9h, os relatórios do mês anterior vão em PDF para o grupo escolhido. O próximo envio automático
          leva o de <strong>{currentMonthLabel()}</strong>. Os clientes recebem um de cada vez, com 2 a 4 minutos entre um e
          outro.
        </p>
        <div className="space-y-1.5">
          <p className="text-xs font-medium">O que enviar</p>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-0.5 size-4" checked={includeMeta} onChange={(e) => setIncludeMeta(e.target.checked)} />
            <span>
              Relatório de anúncios
              {!client.report_token && <span className="block text-xs text-amber-700">Este cliente está sem link de relatório ativo. Gere o link para este PDF ir junto.</span>}
            </span>
          </label>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-0.5 size-4" checked={includeGbp} onChange={(e) => setIncludeGbp(e.target.checked)} />
            <span>
              Relatório avançado do Google Meu Negócio
              <span className={cn('block text-xs', gbpCount === 0 ? 'text-amber-700' : 'text-muted-foreground')}>
                {gbpCount === 0
                  ? 'Nenhum local do Google Meu Negócio vinculado a este cliente. Vincule em “Locais do Perfil de Empresa”.'
                  : `Um PDF por local vinculado (${gbpCount}), com os dados do mês.`}
              </span>
            </span>
          </label>
        </div>

        <div className="space-y-1.5">
          <p className="text-xs font-medium">WhatsApp que envia</p>
          <Select
            value={instance}
            onValueChange={(v) => {
              setInstance(v ?? '')
              setGroup(null)
            }}
          >
            <SelectTrigger><SelectValue placeholder="Escolha o WhatsApp" /></SelectTrigger>
            <SelectContent>
              {(instances ?? []).map((i) => (
                <SelectItem key={i.instance_name} value={i.instance_name}>
                  {i.instance_name} {i.connection_status === 'open' ? '🟢' : '🔴'}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {disconnected && <p className="text-xs text-red-600">Este WhatsApp está desconectado. Reconecte antes do dia 1º.</p>}
        </div>

        <div className="space-y-1.5">
          <p className="text-xs font-medium">Grupo do cliente</p>
          {group ? (
            <div className="flex items-center justify-between rounded-lg border p-2.5">
              <span className="truncate text-sm font-medium">{group.name}</span>
              <Button size="icon" variant="ghost" title="Trocar grupo" disabled={busy} onClick={() => setGroup(null)}>
                <X className="size-3.5" />
              </Button>
            </div>
          ) : (
            <div>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                  <Input className="pl-8" placeholder="Pesquisar grupo..." value={search} onChange={(e) => setSearch(e.target.value)} autoFocus />
                </div>
                <Button type="button" size="icon" variant="outline" title="Atualizar lista de grupos" disabled={syncing || !instance} onClick={handleSync}>
                  <RefreshCw className={cn('size-3.5', syncing && 'animate-spin')} />
                </Button>
              </div>
              {syncing && <p className="mt-1 text-xs text-muted-foreground">Buscando os grupos novos do WhatsApp… leva 1 a 2 minutos, a lista se atualiza sozinha.</p>}
              <div className="mt-2 max-h-56 overflow-y-auto rounded-lg border">
                {(groups ?? []).length === 0 ? (
                  <p className="p-3 text-center text-xs text-muted-foreground">
                    {search ? 'Nenhum grupo encontrado. Grupo novo? Clique no botão de atualizar ao lado da busca.' : 'Nenhum grupo nesse WhatsApp. Clique em atualizar.'}
                  </p>
                ) : (
                  (groups ?? []).map((g) => (
                    <button
                      key={g.remote_group_id}
                      type="button"
                      className="flex w-full items-center justify-between border-b px-3 py-2 text-left text-sm last:border-0 hover:bg-muted/50"
                      onClick={() => setGroup({ id: g.remote_group_id, name: g.group_name })}
                    >
                      <span className="truncate">{g.group_name}</span>
                      {g.participant_count != null && <span className="ml-2 shrink-0 text-xs text-muted-foreground">{g.participant_count} membros</span>}
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="size-4" checked={active} onChange={(e) => setActive(e.target.checked)} />
          Enviar automaticamente todo dia 1º
        </label>

        {current && (
          <p className={cn('text-xs', monthlyStatusText(current).tone === 'error' ? 'text-red-600' : 'text-muted-foreground')}>
            {monthlyStatusText(current).text}
          </p>
        )}
        {message && <p className={cn('text-sm', message.error ? 'text-red-600' : 'text-emerald-700')}>{message.text}</p>}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            {current && (
              <Button
                variant="ghost"
                size="sm"
                className="text-red-600 hover:text-red-700"
                disabled={busy}
                onClick={() => {
                  if (window.confirm(`Parar e remover o envio mensal de ${client.name}?`)) remove.mutate()
                }}
              >
                Remover
              </Button>
            )}
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={busy || !group || docs === 0 || !!disconnected}
              title="Manda agora o PDF do mês passado no grupo"
              onClick={() => {
                if (window.confirm(`Enviar agora ${docs > 1 ? `os ${docs} PDFs` : 'o relatório'} de ${previousMonthLabel()} no grupo "${group!.name}"? O cliente recebe de verdade.`)) sendNow.mutate()
              }}
            >
              <Send className="size-3.5" /> Enviar agora
            </Button>
            <Button size="sm" disabled={busy || !group || (!includeMeta && !includeGbp)} onClick={() => save.mutate()}>
              Salvar
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
