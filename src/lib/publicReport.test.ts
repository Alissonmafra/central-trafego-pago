import { describe, expect, it } from 'vitest'
import type { PublicReport } from '@/types'
import { visibleReport } from './publicReport'

const meta = (id: number, spend: number, impressions = 0) => ({ account: { ad_account_id: id }, metrics: { spend, impressions }, campaignRows: [], adsetRows: [], adRows: [] })
const report = (o: object) => ({ accounts: [], instagramAccounts: [], googleAccounts: [], ga4Properties: [], gmbLocations: [], ...o }) as unknown as PublicReport

describe('visibleReport', () => {
  it('esconde a conta Meta sem dados e mantém a que rodou', () => {
    const v = visibleReport(report({ accounts: [meta(1, 120.5, 900), meta(2, 0)] }))
    expect(v.accounts.map((a) => a.account.ad_account_id)).toEqual([1])
  })
  it('mantém a conta com impressão e sem gasto', () => {
    expect(visibleReport(report({ accounts: [meta(1, 0, 10)] })).accounts).toHaveLength(1)
  })
  it('vale também para Google Ads, GA4, Google Meu Negócio e Instagram', () => {
    const z = { spend: 0, impressions: 0, clicks: 0, conversions: 0, sessions: 0, total_views: 0, total_actions: 0 }
    const v = visibleReport(report({
      googleAccounts: [{ metrics: z }, { metrics: { ...z, clicks: 3 } }],
      ga4Properties: [{ metrics: z }, { metrics: { ...z, sessions: 5 } }],
      gmbLocations: [{ metrics: z, reviewsThisPeriod: 0 }, { metrics: z, reviewsThisPeriod: 1 }],
      instagramAccounts: [{ current: { follower_count: null, reach: 0 }, posts: [], stories: [] }, { current: { follower_count: 900, reach: 0 }, posts: [], stories: [] }],
    }))
    expect([v.googleAccounts, v.ga4Properties, v.gmbLocations, v.instagramAccounts].map((x) => x.length)).toEqual([1, 1, 1, 1])
  })
})
