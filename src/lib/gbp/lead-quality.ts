// "Qualidade estimada do perfil GBP" (doc 25, §6): reaproveita o motor de critérios públicos (doc 19),
// só com os dados que a busca de negócios traz (sem avaliações-amostra, sem postagens, sem fotos).
import { evaluatePublic, publicScore, type PublicInput } from './public-criteria'
import type { BusinessExplorationItemRow } from '@/lib/api'

function hasHours(item: BusinessExplorationItemRow): boolean {
  const timetable = item.raw?.work_time?.work_hours?.timetable
  return !!timetable && Object.keys(timetable).length > 0
}

// A busca não traz descrição nem histórico de avaliações: esses critérios ficam fora da média. Se entrassem
// (descrição = 0 e tendência = 50 fixos), nenhum lead passaria de 85% e o verde nunca apareceria.
const NOT_COLLECTED = new Set(['description', 'reviews_trend'])

export function leadQualityPct(item: BusinessExplorationItemRow): number | null {
  const input: PublicInput = {
    name: item.name,
    phone: item.phone,
    website: item.website,
    hoursDefined: hasHours(item),
    description: null,
    logo: !!item.logo_image,
    verified: !!item.verified,
    photos360: null,
    videos: null,
    lastOwnerPhotoDays: null,
    lastPostDays: null,
    reviewsCount: item.review_count ?? 0,
    reviewsAverage: item.rating,
    lastReviewDays: null,
    commentPct: null,
    unansweredPct: null,
    trend: null,
    top10: null,
    segmentAboveAverage: null,
    socialNetworks: null,
  }
  return publicScore(evaluatePublic(input).filter((r) => !NOT_COLLECTED.has(r.key))).score
}

export function leadQualityColor(pct: number | null): string {
  if (pct == null) return '#A0AEC0'
  if (pct <= 50) return '#D33D44'
  if (pct <= 85) return '#FCC111'
  return '#00AA66'
}

// S.A.B. (negócio que atende na região, sem loja física): heurística — sem endereço público.
export function isServiceAreaBusiness(item: BusinessExplorationItemRow): boolean {
  return !item.address
}

export function regularHoursByDay(item: BusinessExplorationItemRow): { day: string; text: string }[] {
  const timetable = item.raw?.work_time?.work_hours?.timetable
  if (!timetable) return []
  const DAY_PT: Record<string, string> = {
    monday: 'Segunda', tuesday: 'Terça', wednesday: 'Quarta', thursday: 'Quinta', friday: 'Sexta', saturday: 'Sábado', sunday: 'Domingo',
  }
  const fmt = (t?: { hour: number; minute: number }) => (t ? `${String(t.hour).padStart(2, '0')}:${String(t.minute).padStart(2, '0')}` : '')
  return Object.entries(timetable).map(([day, periods]) => ({
    day: DAY_PT[day] ?? day,
    text: periods.length === 0 ? 'Fechado' : periods.map((p) => `${fmt(p.open)} – ${fmt(p.close)}`).join(', '),
  }))
}
