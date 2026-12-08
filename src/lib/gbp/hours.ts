// Status "Aberto agora" / "Fechado agora" a partir de regular_hours (formato Google Business Profile).
// Horário de Brasília é fixo UTC-3 (sem horário de verão desde 2019), então não precisamos de um fuso dinâmico.
export interface GooglePeriod {
  openDay: string
  closeDay?: string
  openTime?: { hours?: number; minutes?: number }
  closeTime?: { hours?: number; minutes?: number }
}
export interface GoogleRegularHours {
  periods?: GooglePeriod[]
}

const DAYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY']

export function isOpenNow(hours: GoogleRegularHours | null | undefined, now = new Date()): boolean | null {
  const periods = hours?.periods
  if (!periods || periods.length === 0) return null
  const brasilia = new Date(now.getTime() - 3 * 3_600_000)
  const day = DAYS[brasilia.getUTCDay()]
  const minutes = brasilia.getUTCHours() * 60 + brasilia.getUTCMinutes()
  return periods.some((p) => {
    if (p.openDay !== day) return false
    const openMin = (p.openTime?.hours ?? 0) * 60 + (p.openTime?.minutes ?? 0)
    let closeMin = (p.closeTime?.hours ?? 0) * 60 + (p.closeTime?.minutes ?? 0)
    if (p.closeDay !== p.openDay || closeMin <= openMin) closeMin = 24 * 60
    return minutes >= openMin && minutes < closeMin
  })
}
