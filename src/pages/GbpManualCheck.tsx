import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { ArrowLeft, Check, ChevronDown, ChevronRight, Printer, ListChecks, X } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { getGbpCheckLocations, getGbpManualChecks, saveGbpManualCheck } from '@/lib/api'
import { MANUAL_CHECK_ITEMS } from '@/types'
import { LocationPicker } from '@/components/gbp-check/LocationPicker'
import { SourceFilter, type ProfileSource } from '@/components/gbp-check/SourceFilter'
import { ExternalProfilesPanel } from '@/components/gbp-check/ExternalProfilesPanel'
import { ManualCheckRings } from '@/components/gbp-check/ManualCheckRings'
import { ProfileCard } from '@/components/gbp-check/ProfileCard'
import { formatRelativeTime } from '@/lib/period'

// Pontuação detalhada (doc 25, §2): dois círculos, vermelho com a contagem de não verificados e verde com a de verificados.
function ScoreCircle({ count, gradient, label }: { count: number; gradient: string; label: string }) {
  return (
    <div className="flex items-center gap-4 rounded-[20px] border border-[#E2E8F0] p-4">
      <span className="flex size-11 shrink-0 items-center justify-center rounded-full text-base font-bold text-white shadow" style={{ background: gradient }}>
        {count}
      </span>
      <div className="text-sm font-semibold text-foreground">{label}</div>
    </div>
  )
}

export default function GbpManualCheck() {
  const queryClient = useQueryClient()
  const [source, setSource] = useState<ProfileSource>('own')
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [open, setOpen] = useState<Set<string>>(new Set())
  const locations = useQuery({ queryKey: ['gbp-check-locations'], queryFn: getGbpCheckLocations })
  const activeId = selectedId ?? locations.data?.[0]?.id ?? null
  const checks = useQuery({
    queryKey: ['gbp-manual-checks', activeId],
    queryFn: () => getGbpManualChecks(activeId!),
    enabled: activeId !== null,
  })
  const save = useMutation({
    mutationFn: (args: { key: string; answer: boolean }) => saveGbpManualCheck(activeId!, args.key, args.answer),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['gbp-manual-checks', activeId] }),
  })

  const answers = useMemo(() => new Map((checks.data ?? []).map((c) => [c.item_key, c])), [checks.data])
  const ringItems = MANUAL_CHECK_ITEMS.map((i) => ({ key: i.key, label: i.label, answer: answers.get(i.key)?.answer ?? null }))
  const verified = ringItems.filter((i) => i.answer === true).length
  const notVerified = MANUAL_CHECK_ITEMS.length - verified
  const allOpen = open.size === MANUAL_CHECK_ITEMS.length

  const markAll = () => {
    for (const item of MANUAL_CHECK_ITEMS) save.mutate({ key: item.key, answer: true })
  }

  const toggle = (key: string) =>
    setOpen((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })

  return (
    <AppShell title="Análise manual" subtitle="Itens que a API não informa bem e que a equipe confere à mão">
      <Link to="/gbp-check" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> GBP Check
      </Link>

      <div className="mb-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <SourceFilter value={source} onChange={setSource} />
          {source === 'own' && (
            <LocationPicker locations={locations.data ?? []} selectedId={activeId} onSelect={setSelectedId} />
          )}
        </div>
        {source === 'own' && activeId !== null && (
          <DropdownMenu>
            <DropdownMenuTrigger render={
              <Button variant="outline" size="sm">
                Ações <ChevronDown className="size-3.5" aria-hidden />
              </Button>
            } />
            <DropdownMenuContent>
              <DropdownMenuItem onClick={() => window.print()}>
                <Printer className="size-3.5" aria-hidden /> Baixar PDF
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setOpen(allOpen ? new Set() : new Set(MANUAL_CHECK_ITEMS.map((i) => i.key)))}>
                <ChevronDown className="size-3.5" aria-hidden /> {allOpen ? 'Recolher tudo' : 'Expandir tudo'}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={markAll} disabled={save.isPending}>
                <ListChecks className="size-3.5" aria-hidden /> Marcar tudo
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>

      {source === 'external' ? <ExternalProfilesPanel /> : (
        <>
          {locations.isLoading && <Skeleton className="h-64 w-full rounded-lg" />}
          {activeId === null && !locations.isLoading && (
            <p className="py-16 text-center text-sm text-muted-foreground">Nenhuma localização gerenciada para conferir.</p>
          )}

          {activeId !== null && (
            <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
              <div className="min-w-0 space-y-6">
                <section className="grid gap-4 rounded-[32px] border bg-card p-6 shadow-[0_20px_60px_rgba(0,0,0,.1)] sm:grid-cols-2">
                  <ManualCheckRings items={ringItems} />
                  <div className="flex flex-col justify-center gap-3">
                    <h2 className="text-center text-lg font-bold text-foreground sm:text-left">Pontuação detalhada</h2>
                    <ScoreCircle count={notVerified} gradient="linear-gradient(135deg,#FF6B6B,#EE5A24)" label="Não verificado" />
                    <ScoreCircle count={verified} gradient="linear-gradient(135deg,#51CF66,#40C057)" label="Verificado" />
                  </div>
                </section>

                <section className="space-y-3">
                  {checks.isLoading && <Skeleton className="h-48 w-full rounded-lg" />}
                  {checks.isError && <p role="alert" className="text-sm text-red-600">Não foi possível carregar as respostas.</p>}
                  {MANUAL_CHECK_ITEMS.map((item) => {
                    const current = answers.get(item.key)
                    const isOpen = open.has(item.key)
                    return (
                      <div key={item.key} className="rounded-lg border bg-card">
                        <button
                          type="button"
                          className="flex w-full items-center gap-3 p-4 text-left"
                          aria-expanded={isOpen}
                          onClick={() => toggle(item.key)}
                        >
                          <span className={`flex size-7 shrink-0 items-center justify-center rounded-full text-white ${current?.answer === true ? 'bg-emerald-500' : current?.answer === false ? 'bg-red-500' : 'bg-muted-foreground/40'}`}>
                            {current?.answer === true ? <Check className="size-4" aria-hidden /> : <X className="size-4" aria-hidden />}
                          </span>
                          <span className="min-w-0 flex-1 font-medium">{item.label}</span>
                          <ChevronRight className={`size-4 shrink-0 text-muted-foreground transition-transform ${isOpen ? 'rotate-90' : ''}`} aria-hidden />
                        </button>
                        {isOpen && (
                          <div className="space-y-3 border-t px-4 pb-4 pt-3">
                            <p className="text-xs text-muted-foreground">{item.why}</p>
                            {current && <p className="text-[11px] text-muted-foreground">Conferido {formatRelativeTime(current.checked_at)}</p>}
                            <div className="flex items-center gap-2" role="group" aria-label={`Resposta para ${item.label}`}>
                              <span className="text-sm text-muted-foreground">{item.label}?</span>
                              <button
                                type="button"
                                aria-pressed={current?.answer === true}
                                disabled={save.isPending}
                                onClick={() => save.mutate({ key: item.key, answer: true })}
                                className={`inline-flex items-center gap-1 rounded-md border px-3 py-1.5 text-xs font-medium ${current?.answer === true ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300' : 'hover:bg-muted'}`}
                              >
                                <Check className="size-3.5" aria-hidden /> Sim
                              </button>
                              <button
                                type="button"
                                aria-pressed={current?.answer === false}
                                disabled={save.isPending}
                                onClick={() => save.mutate({ key: item.key, answer: false })}
                                className={`inline-flex items-center gap-1 rounded-md border px-3 py-1.5 text-xs font-medium ${current?.answer === false ? 'border-red-500 bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300' : 'hover:bg-muted'}`}
                              >
                                <X className="size-3.5" aria-hidden /> Não
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )
                  })}
                  {save.isError && <p role="alert" className="text-sm text-red-600">Não foi possível salvar a resposta. Tente novamente.</p>}
                </section>
              </div>

              <div className="space-y-6">
                <ProfileCard locationId={activeId} />
              </div>
            </div>
          )}
        </>
      )}
    </AppShell>
  )
}
