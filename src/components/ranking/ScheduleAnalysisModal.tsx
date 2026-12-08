import { useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { CalendarClock } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { createRankingSchedule, getGbpLocationIdByPlaceId, getGbpLocation, type RankingScheduleFrequency } from '@/lib/api'

const FREQUENCY_LABEL: Record<RankingScheduleFrequency, string> = {
  once: 'Executar uma vez',
  daily: 'Diariamente',
  weekly: 'Semanalmente',
  biweekly: 'A cada duas semanas',
  monthly: 'Mensalmente',
}

function defaultDateTime() {
  const d = new Date(Date.now() + 60 * 60 * 1000)
  d.setMinutes(0, 0, 0)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function ScheduleAnalysisModal({
  sourceAnalysisId,
  placeId,
  placeName,
  placeAddress,
  centerLat,
  centerLng,
  keyword,
  radiusM,
  gridSize,
  points,
}: {
  sourceAnalysisId: number
  placeId: string
  placeName: string
  placeAddress: string | null
  centerLat: number
  centerLng: number
  keyword: string
  radiusM: number
  gridSize: number
  points: { ordem: number; lat: number; lng: number; ativo: boolean; personalizado: boolean }[]
}) {
  const [open, setOpen] = useState(false)
  const [done, setDone] = useState(false)
  const [frequency, setFrequency] = useState<RankingScheduleFrequency>('weekly')
  const [when, setWhen] = useState(defaultDateTime())
  const [businessHoursOnly, setBusinessHoursOnly] = useState(false)

  const locationId = useQuery({
    queryKey: ['gbp-location-id-for-place', placeId],
    queryFn: () => getGbpLocationIdByPlaceId(placeId),
    enabled: open,
  })
  const locationDetail = useQuery({
    queryKey: ['gbp-location-detail-for-schedule', locationId.data],
    queryFn: () => getGbpLocation(locationId.data!),
    enabled: open && locationId.data != null,
  })
  const hasHours = !!locationDetail.data?.regular_hours

  const create = useMutation({
    mutationFn: async () => {
      const nextRun = new Date(when)
      await createRankingSchedule({
        source_analysis_id: sourceAnalysisId,
        gmb_location_id: locationId.data ?? null,
        place_id: placeId,
        place_name: placeName,
        place_address: placeAddress,
        center_lat: centerLat,
        center_lng: centerLng,
        keyword,
        radius_m: radiusM,
        grid_size: gridSize,
        points_json: points,
        frequency,
        business_hours_only: businessHoursOnly && hasHours,
        regular_hours: locationDetail.data?.regular_hours ?? null,
        next_run: nextRun.toISOString(),
      })
    },
    onSuccess: () => setDone(true),
  })

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        setOpen(v)
        if (!v) {
          setDone(false)
          create.reset()
        }
      }}
    >
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        <CalendarClock className="size-3.5" aria-hidden /> Agendar análise
      </Button>
      <DialogContent>
        {done ? (
          <>
            <DialogHeader>
              <DialogTitle>Agendamento criado</DialogTitle>
              <DialogDescription>A próxima análise será feita automaticamente na data definida. Você pode acompanhar e editar em "Histórico de análises" → aba "Agendamentos".</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button onClick={() => setOpen(false)}>Fechar</Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Criar novo agendamento</DialogTitle>
              <DialogDescription>A análise será repetida automaticamente com os mesmos parâmetros.</DialogDescription>
            </DialogHeader>
            <div className="space-y-4 text-sm">
              <div className="rounded-md border bg-muted/40 p-3 text-xs text-muted-foreground">
                <p><strong className="text-foreground">Utilizando como base:</strong></p>
                <p>{placeName}{placeAddress ? ` · ${placeAddress}` : ''}</p>
                <p>Palavra-chave: “{keyword}” · Grade {gridSize}x{gridSize} · Raio {(radiusM / 1000).toLocaleString('pt-BR')} km</p>
              </div>

              <label className="block space-y-1">
                <span className="font-medium">Frequência</span>
                <Select value={frequency} onValueChange={(v) => setFrequency((v ?? 'weekly') as RankingScheduleFrequency)}>
                  <SelectTrigger className="w-full">
                    <SelectValue>{(v: string) => FREQUENCY_LABEL[v as RankingScheduleFrequency]}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.keys(FREQUENCY_LABEL) as RankingScheduleFrequency[]).map((f) => (
                      <SelectItem key={f} value={f}>{FREQUENCY_LABEL[f]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </label>

              <label className="block space-y-1">
                <span className="font-medium">Data e hora da primeira execução</span>
                <input
                  type="datetime-local"
                  className="h-9 w-full rounded-md border bg-background px-2 text-sm"
                  value={when}
                  onChange={(e) => setWhen(e.target.value)}
                />
              </label>

              <label className={`flex items-start gap-2 ${hasHours ? '' : 'opacity-50'}`}>
                <input type="checkbox" className="mt-0.5" checked={businessHoursOnly} disabled={!hasHours} onChange={(e) => setBusinessHoursOnly(e.target.checked)} />
                <span>
                  Mostrar apenas horários comerciais do local
                  {!hasHours && <span className="block text-xs text-muted-foreground">Este local não tem horário de funcionamento cadastrado.</span>}
                </span>
              </label>
              <p className="text-xs text-muted-foreground">Garanta as execuções em horário comercial: fora dele, a análise espera até a próxima janela.</p>
              <p className="text-xs text-muted-foreground">Fuso horário do local: Brasil – São Paulo.</p>

              {create.isError && <p className="text-sm text-red-700">Não foi possível criar o agendamento. Tente novamente.</p>}
            </div>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setOpen(false)}>Cancelar</Button>
              <Button disabled={create.isPending} onClick={() => create.mutate()}>{create.isPending ? 'Criando…' : 'Criar agendamento'}</Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
