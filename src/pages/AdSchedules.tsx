import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Search } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { AdScheduleTable } from '@/components/AdScheduleTable'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { getAdSchedules } from '@/lib/api'
import { SITUATION } from '@/lib/adSchedules'
import type { AdSchedule } from '@/types'

type Filter = 'ativos' | 'ate_24h' | 'ate_3d' | 'ate_7d' | 'encerrado' | 'pausados'

const CARDS: { value: Filter; label: string; hint: string; tone: string }[] = [
  { value: 'ate_24h', label: 'Terminam em 24h', hint: 'Renove hoje', tone: 'text-red-700' },
  { value: 'ate_3d', label: 'Terminam em até 3 dias', hint: 'Combine com o cliente', tone: 'text-amber-700' },
  { value: 'ate_7d', label: 'Terminam em até 7 dias', hint: 'Programe a renovação', tone: 'text-sky-700' },
  { value: 'encerrado', label: 'Encerrados', hint: 'Últimos 30 dias, ainda ligados', tone: 'text-red-700' },
  { value: 'ativos', label: 'Todos em andamento', hint: 'Com data de término', tone: '' },
  { value: 'pausados', label: 'Pausados', hint: 'Conjunto ou campanha pausada', tone: 'text-muted-foreground' },
]

const matches: Record<Filter, (s: AdSchedule) => boolean> = {
  ate_24h: (s) => s.situacao === 'ate_24h',
  ate_3d: (s) => s.situacao === 'ate_3d',
  ate_7d: (s) => s.situacao === 'ate_7d',
  encerrado: (s) => s.situacao === 'encerrado',
  ativos: (s) => ['ate_24h', 'ate_3d', 'ate_7d', 'no_prazo'].includes(s.situacao),
  pausados: (s) => s.situacao === 'pausado' || s.situacao === 'campanha_pausada',
}

const PLATFORMS = { todas: 'Meta e Google', meta: 'Só Meta Ads', google: 'Só Google Ads' }

const TIME = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' })

export default function AdSchedules() {
  const { data, isLoading, isError } = useQuery({ queryKey: ['ad-schedules'], queryFn: () => getAdSchedules(), refetchInterval: 5 * 60_000 })
  const [filter, setFilter] = useState<Filter>('ativos')
  const [search, setSearch] = useState('')
  const [platform, setPlatform] = useState<'todas' | 'meta' | 'google'>('todas')

  const all = useMemo(() => (data ?? []).filter((s) => platform === 'todas' || s.plataforma === platform), [data, platform])
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    const list = all.filter(matches[filter]).filter((s) => !q || `${s.conta} ${s.nome} ${s.campanha}`.toLowerCase().includes(q))
    // encerrados: o mais recente primeiro; os demais, o que vence antes
    return list.sort((a, b) =>
      filter === 'encerrado' || filter === 'pausados' ? b.end_time.localeCompare(a.end_time) : SITUATION[a.situacao].order - SITUATION[b.situacao].order || a.end_time.localeCompare(b.end_time),
    )
  }, [all, filter, search])
  const synced = all.reduce<string | null>((m, s) => (s.schedule_synced_at && (!m || s.schedule_synced_at > m) ? s.schedule_synced_at : m), null)

  return (
    <AppShell title="Vencimentos" subtitle="Anúncios com data de término na Meta e no Google Ads: quando terminam e quanto falta gastar">
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6" role="group" aria-label="Filtrar por situação">
        {CARDS.map((c) => (
          <button
            key={c.value}
            type="button"
            aria-pressed={filter === c.value}
            onClick={() => setFilter(c.value)}
            className={`rounded-lg border p-3 text-left transition-colors hover:bg-muted/50 ${filter === c.value ? 'border-primary ring-1 ring-primary' : ''}`}
          >
            <span className={`block text-2xl font-semibold tabular-nums ${c.tone}`}>{isLoading ? '…' : all.filter(matches[c.value]).length}</span>
            <span className="block text-sm font-medium">{c.label}</span>
            <span className="block text-xs text-muted-foreground">{c.hint}</span>
          </button>
        ))}
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative w-72">
          <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" aria-hidden />
          <Input className="pl-8" placeholder="Buscar cliente, conjunto ou campanha..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={platform} onValueChange={(v) => setPlatform((v ?? 'todas') as typeof platform)}>
          <SelectTrigger className="w-48"><SelectValue>{(v: string) => PLATFORMS[v as keyof typeof PLATFORMS]}</SelectValue></SelectTrigger>
          <SelectContent>{Object.entries(PLATFORMS).map(([k, l]) => <SelectItem key={k} value={k}>{l}</SelectItem>)}</SelectContent>
        </Select>
        {synced && <span className="ml-auto text-xs text-muted-foreground">Atualizado em {TIME.format(new Date(synced))}</span>}
      </div>

      {isLoading && <Skeleton className="h-80 w-full rounded-lg" />}
      {isError && <p className="text-sm text-red-600">Não foi possível carregar os vencimentos. Recarregue a página.</p>}
      {data && rows.length === 0 && <div className="rounded-lg border py-16 text-center text-sm text-muted-foreground">Nenhum anúncio nesta situação.</div>}
      {rows.length > 0 && <AdScheduleTable rows={rows} />}

      <p className="mt-3 text-xs text-muted-foreground">
        Quando chega o término, a Meta e o Google param de veicular mesmo que o conjunto ou a campanha continue “Ativo”. Para renovar, abra pelo link, mude a data de término e, se houver, aumente o orçamento total.
      </p>
    </AppShell>
  )
}
