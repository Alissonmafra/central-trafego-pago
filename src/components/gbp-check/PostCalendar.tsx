// Calendário mensal do Gerenciador de Postagens (doc 25, §10): dias de dom a sáb, eventos coloridos por status.
export type CalendarEventStatus = 'scheduled' | 'published' | 'failed'

export interface CalendarEvent {
  key: string
  date: Date
  status: CalendarEventStatus
  label: string
}

export const STATUS_COLOR: Record<CalendarEventStatus, string> = {
  scheduled: '#0099EE',
  published: '#00AA66',
  failed: '#D33D44',
}
export const STATUS_LABEL: Record<CalendarEventStatus, string> = {
  scheduled: 'Agendada',
  published: 'Publicada',
  failed: 'Falhou',
}

const DOW = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

function sameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
}

export function MonthCalendar({
  month,
  events,
  onDayClick,
}: {
  month: Date
  events: CalendarEvent[]
  onDayClick: (date: Date) => void
}) {
  const year = month.getFullYear()
  const m = month.getMonth()
  const firstOfMonth = new Date(year, m, 1)
  const gridStart = new Date(year, m, 1 - firstOfMonth.getDay())
  const today = new Date()
  const days: Date[] = Array.from({ length: 42 }, (_, i) => new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i))

  return (
    <div className="rounded-lg border bg-card">
      <div className="grid grid-cols-7 border-b text-center text-xs font-semibold uppercase text-muted-foreground">
        {DOW.map((d) => <div key={d} className="py-2">{d}</div>)}
      </div>
      <div className="grid grid-cols-7">
        {days.map((day) => {
          const inMonth = day.getMonth() === m
          const isPast = day < new Date(today.getFullYear(), today.getMonth(), today.getDate())
          const dayEvents = events.filter((e) => sameDay(e.date, day))
          return (
            <button
              key={day.toISOString()}
              type="button"
              onClick={() => onDayClick(day)}
              className={`min-h-24 border-b border-r p-1.5 text-left align-top last:border-r-0 ${inMonth ? '' : 'text-muted-foreground/40'} ${isPast && inMonth ? 'bg-muted/40' : ''} hover:bg-muted/60`}
            >
              <div className={`text-xs ${sameDay(day, today) ? 'inline-flex size-5 items-center justify-center rounded-full bg-primary font-semibold text-primary-foreground' : ''}`}>
                {day.getDate()}
              </div>
              <div className="mt-1 space-y-0.5">
                {dayEvents.slice(0, 3).map((e) => (
                  <div key={e.key} className="truncate rounded px-1 py-0.5 text-[10px] font-medium text-white" style={{ background: STATUS_COLOR[e.status] }} title={e.label}>
                    {e.label}
                  </div>
                ))}
                {dayEvents.length > 3 && <div className="text-[10px] text-muted-foreground">+{dayEvents.length - 3}</div>}
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}

export function CalendarLegend() {
  return (
    <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
      {(Object.keys(STATUS_LABEL) as CalendarEventStatus[]).map((s) => (
        <span key={s} className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full" style={{ background: STATUS_COLOR[s] }} aria-hidden /> {STATUS_LABEL[s]}
        </span>
      ))}
    </div>
  )
}
