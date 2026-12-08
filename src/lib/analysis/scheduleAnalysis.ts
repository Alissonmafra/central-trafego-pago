import type { AdsetScheduleStatus } from '@/types'
import { BENCHMARKS } from './benchmarks'

export type ScheduleAlertLevel = 'ended' | 'urgent' | 'warn' | null

export interface ScheduleFinding {
  adsetId: number
  adsetName: string
  campaignName: string | null
  level: ScheduleAlertLevel
  daysUntilEnd: number | null
  message: string
  isTopPerformer: boolean
}

/**
 * Conjunto com orçamento total (lifetime_budget) parado de entregar — só
 * classifica como "encerrado por data" quando a data já passou E não há
 * entrega recente. Nunca confunde com pausa manual (isso é outra causa,
 * fica pra quem lê o status bruto decidir se aplica aqui).
 */
export function classifyScheduleStatus(row: AdsetScheduleStatus, topPerformerIds: Set<number>): ScheduleFinding | null {
  if (!row.end_time) return null
  const end = new Date(row.end_time)
  const now = new Date()
  const daysUntilEnd = (end.getTime() - now.getTime()) / 86_400_000
  const hasRecentDelivery = row.latest_insight_date !== null && (now.getTime() - new Date(row.latest_insight_date).getTime()) / 86_400_000 <= 2
  const isTopPerformer = topPerformerIds.has(row.adset_id)

  // Só alerta "encerrado por data" se isso aconteceu há pouco tempo — um
  // conjunto que terminou meses atrás e segue pausado não é uma notícia
  // nova, é só histórico, e não deve virar ruído na análise.
  const endedRecently = daysUntilEnd <= 0 && daysUntilEnd >= -14
  if (endedRecently && !hasRecentDelivery) {
    return {
      adsetId: row.adset_id,
      adsetName: row.adset_name,
      campaignName: row.campaign_name,
      level: 'ended',
      daysUntilEnd,
      message: 'O conjunto deixou de entregar porque a programação chegou à data de término configurada.',
      isTopPerformer,
    }
  }
  if (daysUntilEnd > 0 && daysUntilEnd <= BENCHMARKS.schedule.urgentWithinDays) {
    return {
      adsetId: row.adset_id,
      adsetName: row.adset_name,
      campaignName: row.campaign_name,
      level: 'urgent',
      daysUntilEnd,
      message: `O conjunto encerrará em aproximadamente ${Math.max(1, Math.round(daysUntilEnd))} dia caso sua programação não seja prorrogada.${isTopPerformer ? ' Esse conjunto está entre os melhores da campanha.' : ''}`,
      isTopPerformer,
    }
  }
  if (daysUntilEnd > 0 && daysUntilEnd <= BENCHMARKS.schedule.warnWithinDays) {
    return {
      adsetId: row.adset_id,
      adsetName: row.adset_name,
      campaignName: row.campaign_name,
      level: 'warn',
      daysUntilEnd,
      message: `Conjunto próximo da data de término (${Math.round(daysUntilEnd)} dias).${isTopPerformer ? ' Está entre os melhores da campanha — avaliar prorrogação.' : ''}`,
      isTopPerformer,
    }
  }
  return null
}

export function findScheduleAlerts(rows: AdsetScheduleStatus[], topPerformerIds: Set<number> = new Set()): ScheduleFinding[] {
  return rows
    .map((r) => classifyScheduleStatus(r, topPerformerIds))
    .filter((f): f is ScheduleFinding => f !== null)
    .sort((a, b) => (a.daysUntilEnd ?? 0) - (b.daysUntilEnd ?? 0))
}
