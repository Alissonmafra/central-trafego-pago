import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getGoogleChangeEvents } from '@/lib/api'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'
import type { GoogleChangeEventRow } from '@/types'

const CLIENT_TYPE_LABEL: Record<string, string> = {
  GOOGLE_ADS_WEB_CLIENT: 'Interface web',
  GOOGLE_ADS_API: 'API',
  GOOGLE_ADS_AUTOMATED_RULE: 'Regra automática',
  GOOGLE_ADS_SCRIPTS: 'Script',
  GOOGLE_ADS_RECOMMENDATIONS: 'Recomendação aplicada',
  GOOGLE_ADS_MOBILE_APP: 'App mobile',
  GOOGLE_ADS_BULK_UPLOAD: 'Upload em massa',
  GOOGLE_ADS_EDITOR: 'Google Ads Editor',
  SEARCH_ADS_360_UI: 'Search Ads 360',
  SEARCH_ADS_360_SYNC: 'Search Ads 360 (sync)',
  INTERNAL_TOOL: 'Ferramenta interna Google',
  OTHER: 'Outro',
  UNKNOWN: 'Desconhecido',
  UNSPECIFIED: 'Não especificado',
}

const OPERATION_LABEL: Record<string, string> = {
  CREATE: 'Criado',
  UPDATE: 'Atualizado',
  REMOVE: 'Removido',
}

const OPERATION_CLASS: Record<string, string> = {
  CREATE: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  UPDATE: 'border-sky-200 bg-sky-50 text-sky-700',
  REMOVE: 'border-red-200 bg-red-50 text-red-700',
}

function humanize(s: string | null): string {
  if (!s) return '—'
  return s
    .toLowerCase()
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ')
}

/** Pega o valor num caminho tipo "networkSettings.targetSearchNetwork" dentro do objeto de recurso
 * retornado pelo Google — old_resource/new_resource sempre tem uma única chave raiz (o tipo do recurso). */
function getAtPath(resource: Record<string, unknown> | null, path: string): unknown {
  if (!resource) return undefined
  const root = Object.values(resource)[0]
  if (root == null || typeof root !== 'object') return undefined
  return path.split('.').reduce<unknown>((acc, key) => {
    if (acc == null || typeof acc !== 'object') return undefined
    return (acc as Record<string, unknown>)[key]
  }, root)
}

function formatValue(v: unknown): string {
  if (v === undefined) return '—'
  if (v === null) return 'vazio'
  if (typeof v === 'object') return JSON.stringify(v)
  return String(v)
}

export function GoogleChangeHistoryTab({ accountId }: { accountId: number }) {
  const [days, setDays] = useState(30)
  const since = useMemo(() => {
    const d = new Date()
    d.setDate(d.getDate() - days)
    return d.toISOString().slice(0, 10)
  }, [days])

  const { data, isLoading } = useQuery({
    queryKey: ['google-change-events', accountId, since],
    queryFn: () => getGoogleChangeEvents(accountId, since),
  })

  const [clientTypeFilter, setClientTypeFilter] = useState('all')
  const clientTypes = useMemo(() => [...new Set((data ?? []).map((r) => r.client_type).filter((v): v is string => !!v))], [data])
  const rows = useMemo(() => {
    if (!data) return []
    if (clientTypeFilter === 'all') return data
    return data.filter((r) => r.client_type === clientTypeFilter)
  }, [data, clientTypeFilter])

  return (
    <div>
      <p className="mb-4 text-sm text-muted-foreground">
        Histórico real de otimizações feitas na conta — quem mudou, o quê, quando e por qual via (interface web, API,
        script ou regra automática). Vem direto do "Change History" do Google Ads; o Google guarda no máximo os últimos 30
        dias, por isso o sistema salva permanentemente conforme sincroniza.
      </p>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Select value={String(days)} onValueChange={(v) => setDays(Number(v ?? 30))}>
          <SelectTrigger className="w-40">
            <SelectValue>{(v: string) => `Últimos ${v} dias`}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="7">Últimos 7 dias</SelectItem>
            <SelectItem value="14">Últimos 14 dias</SelectItem>
            <SelectItem value="30">Últimos 30 dias</SelectItem>
          </SelectContent>
        </Select>
        <Select value={clientTypeFilter} onValueChange={(v) => setClientTypeFilter(v ?? 'all')}>
          <SelectTrigger className="w-56">
            <SelectValue>{(v: string) => (v === 'all' ? 'Todas as origens' : CLIENT_TYPE_LABEL[v] ?? humanize(v))}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas as origens</SelectItem>
            {clientTypes.map((ct) => (
              <SelectItem key={ct} value={ct}>
                {CLIENT_TYPE_LABEL[ct] ?? humanize(ct)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span className="ml-auto text-xs text-muted-foreground">{rows.length} mudança(s)</span>
      </div>

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Quando</TableHead>
              <TableHead>Quem</TableHead>
              <TableHead>Origem</TableHead>
              <TableHead>Recurso</TableHead>
              <TableHead>Campanha / Grupo</TableHead>
              <TableHead>Operação</TableHead>
              <TableHead>O que mudou</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading &&
              Array.from({ length: 6 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell colSpan={7}>
                    <Skeleton className="h-6 w-full" />
                  </TableCell>
                </TableRow>
              ))}
            {!isLoading && rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="py-10 text-center text-sm text-muted-foreground">
                  Sem mudanças registradas nesse período.
                </TableCell>
              </TableRow>
            )}
            {!isLoading && rows.map((r) => <ChangeRow key={r.id} row={r} />)}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}

function ChangeRow({ row }: { row: GoogleChangeEventRow }) {
  const fields = (row.changed_fields ?? '').split(',').filter(Boolean)
  return (
    <TableRow>
      <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
        {new Date(row.change_date_time).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' })}
      </TableCell>
      <TableCell className="text-xs">{row.user_email ?? '—'}</TableCell>
      <TableCell className="text-xs text-muted-foreground">{CLIENT_TYPE_LABEL[row.client_type ?? ''] ?? humanize(row.client_type)}</TableCell>
      <TableCell className="text-xs text-muted-foreground">{humanize(row.change_resource_type)}</TableCell>
      <TableCell className="max-w-52 truncate text-xs text-muted-foreground">
        {row.campaign_name ?? '—'}
        {row.ad_group_name && <span className="block text-[11px]">{row.ad_group_name}</span>}
      </TableCell>
      <TableCell>
        <span
          className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-medium ${
            OPERATION_CLASS[row.resource_change_operation ?? ''] ?? 'border-gray-200 bg-gray-50 text-gray-600'
          }`}
        >
          {OPERATION_LABEL[row.resource_change_operation ?? ''] ?? humanize(row.resource_change_operation)}
        </span>
      </TableCell>
      <TableCell className="max-w-96 text-xs">
        {fields.length === 0 ? (
          <span className="text-muted-foreground">—</span>
        ) : (
          <ul className="space-y-0.5">
            {fields.map((f) => {
              const oldV = getAtPath(row.old_resource, f)
              const newV = getAtPath(row.new_resource, f)
              return (
                <li key={f}>
                  <span className="text-muted-foreground">{f}: </span>
                  <span className="line-through decoration-red-400">{formatValue(oldV)}</span>
                  {' → '}
                  <span className="font-medium text-emerald-700">{formatValue(newV)}</span>
                </li>
              )
            })}
          </ul>
        )}
      </TableCell>
    </TableRow>
  )
}
