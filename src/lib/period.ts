export type PeriodPreset =
  | 'today'
  | 'yesterday'
  | 'last7'
  | 'last14'
  | 'last30'
  | 'thisMonth'
  | 'lastMonth'
  | 'thisYear'
  | 'custom'

export interface DateRange {
  start: string // YYYY-MM-DD
  end: string // YYYY-MM-DD
}

export const PERIOD_LABELS: Record<PeriodPreset, string> = {
  today: 'Hoje',
  yesterday: 'Ontem',
  last7: 'Últimos 7 dias',
  last14: 'Últimos 14 dias',
  last30: 'Últimos 30 dias',
  thisMonth: 'Este mês',
  lastMonth: 'Mês passado',
  thisYear: 'Este ano',
  custom: 'Personalizado',
}

/** Rótulo curto pra caber em cards/badges compactos. */
export const PERIOD_SHORT_LABELS: Record<PeriodPreset, string> = {
  today: 'hoje',
  yesterday: 'ontem',
  last7: '7d',
  last14: '14d',
  last30: '30d',
  thisMonth: 'mês',
  lastMonth: 'mês passado',
  thisYear: 'ano',
  custom: 'período',
}

/**
 * Timezone único usado pra resolver todos os presets de período — auditoria de 2026-08-31
 * (Meta Ads) encontrou que o sistema usava implicitamente o timezone do navegador/servidor,
 * causando datas erradas. Fixo em America/Sao_Paulo porque nenhuma conta atendida está em
 * outro timezone e a Meta não expõe hoje o timezone de cada ad_account no nosso pipeline —
 * revisar se isso mudar (ver project_meta_ads_bi_pipeline.md).
 */
export const ACCOUNT_TIMEZONE = 'America/Sao_Paulo'

/**
 * "Agora" no timezone da conta, não no timezone do navegador/SO.
 *
 * Bug encontrado na auditoria: `new Date().toISOString().slice(0,10)` calculado com o relógio
 * local do navegador convertia pra UTC antes de extrair a data — entre 21h00 e 23h59 no horário
 * de Brasília (UTC-3), o UTC já tinha virado o dia seguinte, fazendo TODOS os presets (Hoje,
 * Últimos 30 dias, Este mês...) calcularem a data final um dia à frente da real. Isso explicava
 * diretamente o tipo de divergência "01/08–30/08 no Meta vira 02/08–31/08 no sistema".
 *
 * A correção: sempre ler a data via Intl.DateTimeFormat fixado no timezone da conta, e depois
 * tratar o resultado como meia-noite UTC — daí em diante toda aritmética de dias usa métodos UTC
 * (getUTCDate/setUTCDate), nunca os locais, pra nunca mais depender do timezone de quem executa.
 */
function nowInAccountTz(): Date {
  return new Date(`${dateInAccountTz(new Date())}T00:00:00Z`)
}

/** Dia do calendário (YYYY-MM-DD) de um instante, no timezone da conta. */
export function dateInAccountTz(d: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: ACCOUNT_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d)
}

function toIso(d: Date): string {
  return d.toISOString().slice(0, 10)
}

function addDays(d: Date, days: number): Date {
  const copy = new Date(d)
  copy.setUTCDate(copy.getUTCDate() + days)
  return copy
}

export function resolvePreset(preset: PeriodPreset, custom?: DateRange): DateRange {
  const now = nowInAccountTz()
  const yesterday = addDays(now, -1)
  switch (preset) {
    case 'today':
      return { start: toIso(now), end: toIso(now) }
    case 'yesterday':
      return { start: toIso(yesterday), end: toIso(yesterday) }
    // "Últimos N dias" é uma janela FECHADA terminando ONTEM, não hoje — dado de hoje ainda
    // está incompleto/em processamento na Meta, e é assim que o Gerenciador de Anúncios define
    // esses presets por padrão. Achado da auditoria: antes esses presets incluíam hoje.
    case 'last7':
      return { start: toIso(addDays(yesterday, -6)), end: toIso(yesterday) }
    case 'last14':
      return { start: toIso(addDays(yesterday, -13)), end: toIso(yesterday) }
    case 'last30':
      return { start: toIso(addDays(yesterday, -29)), end: toIso(yesterday) }
    case 'thisMonth': {
      // "Este mês" é mês-até-hoje — inclui hoje de propósito, diferente de "Últimos N dias".
      const first = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))
      return { start: toIso(first), end: toIso(now) }
    }
    case 'lastMonth': {
      const firstOfThis = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))
      const lastMonthEnd = addDays(firstOfThis, -1)
      const lastMonthStart = new Date(Date.UTC(lastMonthEnd.getUTCFullYear(), lastMonthEnd.getUTCMonth(), 1))
      return { start: toIso(lastMonthStart), end: toIso(lastMonthEnd) }
    }
    case 'thisYear': {
      const firstOfYear = new Date(Date.UTC(now.getUTCFullYear(), 0, 1))
      return { start: toIso(firstOfYear), end: toIso(now) }
    }
    case 'custom':
      return custom ?? { start: toIso(addDays(yesterday, -6)), end: toIso(yesterday) }
  }
}

/** "2h atrás", "3d atrás", ou a data quando já faz muito tempo. */
export function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime()
  const minutes = Math.floor(diffMs / 60_000)
  if (minutes < 1) return 'agora'
  if (minutes < 60) return `${minutes}min atrás`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h atrás`
  const days = Math.floor(hours / 24)
  if (days < 30) return `${days}d atrás`
  return new Date(iso).toLocaleDateString('pt-BR')
}

/** dd/mm/aaaa a partir de uma data YYYY-MM-DD, sem conversão de timezone (a string já é a data
 * de calendário certa — reformatar via `new Date(iso)` reintroduziria o mesmo tipo de bug corrigido
 * acima, já que `new Date('2026-08-01')` é meia-noite UTC e pode exibir 31/07 em timezones atrás de UTC). */
export function formatDateBR(iso: string): string {
  const [y, m, d] = iso.split('-')
  return `${d}/${m}/${y}`
}

/** Período anterior de mesma duração, terminando um dia antes do início do período atual. */
export function previousPeriod(range: DateRange): DateRange {
  const start = new Date(`${range.start}T00:00:00Z`)
  const end = new Date(`${range.end}T00:00:00Z`)
  const days = Math.round((end.getTime() - start.getTime()) / 86400000) + 1
  const prevEnd = addDays(start, -1)
  const prevStart = addDays(prevEnd, -(days - 1))
  return { start: toIso(prevStart), end: toIso(prevEnd) }
}
