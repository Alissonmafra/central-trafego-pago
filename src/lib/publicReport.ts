import type { PublicGa4ReportProperty, PublicGmbReportLocation, PublicGoogleReportAccount, PublicReport, PublicReportAccount, PublicReportInstagramAccount } from '@/types'

// Conta vinculada que não teve nada no período não entra no relatório do cliente.
const some = (...values: (number | null | undefined)[]) => values.some((v) => Number(v ?? 0) > 0)

export const hasMetaData = (a: PublicReportAccount) =>
  some(a.metrics.spend, a.metrics.impressions) || [...a.campaignRows, ...a.adsetRows, ...a.adRows].some((r) => some(r.spend, r.impressions))

export const hasGoogleData = (g: PublicGoogleReportAccount) => some(g.metrics.spend, g.metrics.impressions, g.metrics.clicks, g.metrics.conversions)

export const hasGa4Data = (p: PublicGa4ReportProperty) => some(p.metrics.sessions, p.metrics.active_users, p.metrics.screen_page_views, p.metrics.event_count)

export const hasGmbData = (l: PublicGmbReportLocation) => some(l.metrics.total_views, l.metrics.total_actions, l.reviewsThisPeriod)

export const hasInstagramData = (i: PublicReportInstagramAccount) => {
  const c = i.current
  return some(c.follower_count, c.reach, c.profile_views, c.likes, c.comments, c.shares, c.saves) || i.posts.length > 0 || i.stories.length > 0
}

/** Só as contas com dados no período. */
export function visibleReport(d: PublicReport) {
  return {
    accounts: d.accounts.filter(hasMetaData),
    instagramAccounts: d.instagramAccounts.filter(hasInstagramData),
    googleAccounts: d.googleAccounts.filter(hasGoogleData),
    ga4Properties: d.ga4Properties.filter(hasGa4Data),
    gmbLocations: d.gmbLocations.filter(hasGmbData),
  }
}
