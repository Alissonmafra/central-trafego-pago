import type { RawCompetitorAttributes } from './gbp/competitor-analysis'
import type {
  AccountFinancial,
  AccountHealth,
  AccountPeriodMetric,
  MetaPeriodReachRow,
  AdDailyRow,
  AdsetDailyRow,
  AgeGenderRow,
  Ga4AccountHealth,
  GmbLocationHealth,
  Ga4ChannelDailyRow,
  Ga4SessionAcquisitionDailyRow,
  Ga4FirstUserAcquisitionDailyRow,
  Ga4UtmDailyRow,
  Ga4KeyEventRow,
  Ga4EventBusinessRole,
  Ga4EventDailyRow,
  Ga4LandingPageDailyRow,
  Ga4EcommerceDailyRow,
  Ga4ProductDailyRow,
  Ga4GeoDailyRow,
  Ga4DemographicsDailyRow,
  Ga4TechnologyDailyRow,
  CampaignTag,
  GoogleCampaignTag,
  WhatsAppReportAutomation,
  WhatsAppReportDelivery,
  WhatsAppReportDestinationType,
  WhatsAppReportFormat,
  EvolutionInstance,
  EvolutionGroup,
  AgencyPeriodMetrics,
  AnomalyRow,
  CampaignDailyRow,
  CampaignPeriodSummary,
  GoogleCampaignPeriodSummary,
  GoogleAdGroupPeriodSummary,
  CampaignSummary,
  InstagramAccountOption,
  SocialActivityRow,
  SocialContentPlanRow,
  SocialContentType,
  SocialPostAction,
  SocialPostCount,
  SocialPostMediaType,
  SocialPostNetwork,
  CreativeDailyRow,
  AgencyDailyTrend,
  AccountActivity,
  AdSchedule,
  AdsetPeriodSummary,
  AdsetScheduleStatus,
  CampaignAnalysisRow,
  Employee,
  LoginResult,
  ScaleUpOpportunity,
  PeriodMetrics,
  PlatformPositionRow,
  PublicReport,
  FacebookPage,
  ReportClient,
  AccountLastActivity,
  MetaTokenStatus,
  GoogleTokenStatus,
  GoogleAdsAccountHealth,
  GoogleCampaignDailyRow,
  GoogleAdGroupDailyRow,
  GoogleKeywordDailyRow,
  GoogleSearchTermDailyRow,
  GoogleAdDailyRow,
  GoogleDeviceDailyRow,
  GoogleAgeDailyRow,
  GoogleGenderDailyRow,
  GoogleIncomeDailyRow,
  GoogleGeoDailyRow,
  GoogleAudienceDailyRow,
  GoogleVideoDailyRow,
  GoogleShoppingProductDailyRow,
  GoogleAssetGroupRow,
  GoogleAssetGroupAssetRow,
  GoogleAdsAccountFinancial,
  GoogleChangeEventRow,
  AccountFollowerGrowth,
  GbpProfileHealthRow,
  GbpReviewSummaryRow,
  GbpReviewRow,
  GbpDailyMetricRow,
  GbpSearchKeywordRow,
  GbpLocation,
  GbpAction,
  GbpActionType,
  GbpLocalPost,
  GbpSnapshot,
  GbpAutoReply,
  GbpAnalysisItem,
  GbpPreAnalysis,
  GbpCompetitor,
  GbpRankingJob,
  GbpProfileChange,
  GbpCheckLocation,
  GbpHealthCheck,
  GbpHealthCheckItem,
  GbpCriterionMeta,
  GbpHealthCheckJob,
  GbpPublicReport,
  GbpShareLink,
  GbpPortfolioRow,
  GbpManualCheckRow,
  GbpAiJob,
  AiJobType,
  GbpInstagramImportCandidate,
  GbpPostReview,
  GbpPostsMonthRow,
  GbpReviewFull,
  GbpReplyDraft,
  GbpLocationSettings,
  AgencyService,
  AgencyProposal,
} from '@/types'
import { getSession, getToken, logout } from '@/lib/auth'
import type { AnalysisRows } from '@/lib/ranking/local-analysis'

const BASE = '/api'

export class ApiError extends Error {}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getToken()
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.headers ?? {}),
    },
  })
  if (res.status === 401) {
    logout()
    throw new ApiError('401 Unauthorized')
  }
  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw new ApiError(`${res.status} ${res.statusText}: ${text}`)
  }
  if (res.status === 204) return undefined as T
  const text = await res.text()
  return (text ? JSON.parse(text) : undefined) as T
}

export function getAccountsHealth() {
  return request<AccountHealth[]>('/v_account_health?order=account_name.asc')
}

export function getAccountHealth(accountId: number) {
  return request<AccountHealth[]>(`/v_account_health?ad_account_id=eq.${accountId}`)
}

export function getGoogleAdsAccountsHealth() {
  return request<GoogleAdsAccountHealth[]>('/v_google_ads_account_health?order=account_name.asc')
}

export function getGoogleAdsAccountHealth(googleAdsAccountId: number) {
  return request<GoogleAdsAccountHealth[]>(`/v_google_ads_account_health?google_ads_account_id=eq.${googleAdsAccountId}`)
}

export function getGoogleCampaignDaily(googleAdsAccountId: number, sinceIso: string, untilIso: string) {
  return request<GoogleCampaignDailyRow[]>(
    `/v_google_campaign_daily?google_ads_account_id=eq.${googleAdsAccountId}&date=gte.${sinceIso}&date=lte.${untilIso}&order=date.desc`,
  )
}

export function getGoogleAdGroupDaily(googleAdsAccountId: number, sinceIso: string, untilIso: string) {
  return request<GoogleAdGroupDailyRow[]>(
    `/v_google_ad_group_daily?google_ads_account_id=eq.${googleAdsAccountId}&date=gte.${sinceIso}&date=lte.${untilIso}&order=date.desc`,
  )
}

export function getGoogleKeywordDaily(googleAdsAccountId: number, sinceIso: string, untilIso: string) {
  return request<GoogleKeywordDailyRow[]>(
    `/v_google_keyword_daily?google_ads_account_id=eq.${googleAdsAccountId}&date=gte.${sinceIso}&date=lte.${untilIso}&order=date.desc`,
  )
}

export function getGoogleSearchTermDaily(googleAdsAccountId: number, sinceIso: string, untilIso: string) {
  return request<GoogleSearchTermDailyRow[]>(
    `/v_google_search_terms_daily?google_ads_account_id=eq.${googleAdsAccountId}&date=gte.${sinceIso}&date=lte.${untilIso}&order=date.desc`,
  )
}

export function getGoogleAdDaily(googleAdsAccountId: number, sinceIso: string, untilIso: string) {
  return request<GoogleAdDailyRow[]>(
    `/v_google_ad_daily?google_ads_account_id=eq.${googleAdsAccountId}&date=gte.${sinceIso}&date=lte.${untilIso}&order=date.desc`,
  )
}

export function getGoogleDeviceDaily(googleAdsAccountId: number, sinceIso: string, untilIso: string) {
  return request<GoogleDeviceDailyRow[]>(
    `/v_google_device_daily?google_ads_account_id=eq.${googleAdsAccountId}&date=gte.${sinceIso}&date=lte.${untilIso}`,
  )
}

export function getGoogleAgeDaily(googleAdsAccountId: number, sinceIso: string, untilIso: string) {
  return request<GoogleAgeDailyRow[]>(
    `/v_google_age_daily?google_ads_account_id=eq.${googleAdsAccountId}&date=gte.${sinceIso}&date=lte.${untilIso}`,
  )
}

export function getGoogleGenderDaily(googleAdsAccountId: number, sinceIso: string, untilIso: string) {
  return request<GoogleGenderDailyRow[]>(
    `/v_google_gender_daily?google_ads_account_id=eq.${googleAdsAccountId}&date=gte.${sinceIso}&date=lte.${untilIso}`,
  )
}

export function getGoogleIncomeDaily(googleAdsAccountId: number, sinceIso: string, untilIso: string) {
  return request<GoogleIncomeDailyRow[]>(
    `/v_google_income_daily?google_ads_account_id=eq.${googleAdsAccountId}&date=gte.${sinceIso}&date=lte.${untilIso}`,
  )
}

export function getGoogleGeoDaily(googleAdsAccountId: number, sinceIso: string, untilIso: string) {
  return request<GoogleGeoDailyRow[]>(
    `/v_google_geo_daily?google_ads_account_id=eq.${googleAdsAccountId}&date=gte.${sinceIso}&date=lte.${untilIso}`,
  )
}

export function getGoogleAudienceDaily(googleAdsAccountId: number, sinceIso: string, untilIso: string) {
  return request<GoogleAudienceDailyRow[]>(
    `/v_google_audience_daily?google_ads_account_id=eq.${googleAdsAccountId}&date=gte.${sinceIso}&date=lte.${untilIso}`,
  )
}

export function getGoogleVideoDaily(googleAdsAccountId: number, sinceIso: string, untilIso: string) {
  return request<GoogleVideoDailyRow[]>(
    `/v_google_video_daily?google_ads_account_id=eq.${googleAdsAccountId}&date=gte.${sinceIso}&date=lte.${untilIso}`,
  )
}

export function getGoogleShoppingProductDaily(googleAdsAccountId: number, sinceIso: string, untilIso: string) {
  return request<GoogleShoppingProductDailyRow[]>(
    `/v_google_shopping_product_daily?google_ads_account_id=eq.${googleAdsAccountId}&date=gte.${sinceIso}&date=lte.${untilIso}`,
  )
}

export function getGoogleAssetGroups(googleAdsAccountId: number) {
  return request<GoogleAssetGroupRow[]>(`/v_google_asset_groups?google_ads_account_id=eq.${googleAdsAccountId}`)
}

export function getGoogleAssetGroupAssets(googleAdsAccountId: number) {
  return request<GoogleAssetGroupAssetRow[]>(`/v_google_asset_group_assets?google_ads_account_id=eq.${googleAdsAccountId}`)
}

export function getGoogleAccountsFinancial() {
  return request<GoogleAdsAccountFinancial[]>('/v_google_account_financial?order=account_name.asc')
}

export function getGoogleAccountFinancial(googleAdsAccountId: number) {
  return request<GoogleAdsAccountFinancial[]>(`/v_google_account_financial?google_ads_account_id=eq.${googleAdsAccountId}`)
}

export function getGoogleChangeEvents(googleAdsAccountId: number, sinceIso: string) {
  return request<GoogleChangeEventRow[]>(
    `/v_google_change_events?google_ads_account_id=eq.${googleAdsAccountId}&change_date_time=gte.${sinceIso}&order=change_date_time.desc&limit=300`,
  )
}

export async function updateGoogleMonthlyBudget(googleAdsAccountId: number, monthlyBudget: number | null) {
  await request(`/google_ads_accounts?id=eq.${googleAdsAccountId}`, {
    method: 'PATCH',
    body: JSON.stringify({ monthly_budget: monthlyBudget }),
  })
}

/** Remove/reativa uma conta Google Ads da gestão — não desvincula do MCC, só tira/traz de volta
 * da lista de contas e para/retoma a sincronização automática dessa conta. */
export async function setGoogleAccountManaged(googleAdsAccountId: number, managed: boolean) {
  await request(`/google_ads_accounts?id=eq.${googleAdsAccountId}`, {
    method: 'PATCH',
    body: JSON.stringify({ is_managed: managed, unmanaged_at: managed ? null : new Date().toISOString() }),
  })
}

export async function updateGoogleCampaignTag(campaignId: number, tag: GoogleCampaignTag) {
  await request(`/google_campaigns?id=eq.${campaignId}`, {
    method: 'PATCH',
    body: JSON.stringify({ tag }),
  })
}

export function getSocialActivity(startIso: string, endIso: string) {
  return request<SocialActivityRow[]>('/rpc/social_activity_report', {
    method: 'POST',
    body: JSON.stringify({ p_start: startIso, p_end: endIso }),
  })
}

export async function setPostOwnership(recordId: number, source: 'post' | 'story', postedByTeam: boolean | null) {
  const table = source === 'post' ? 'instagram_posts' : 'instagram_stories'
  await request(`/${table}?id=eq.${recordId}`, {
    method: 'PATCH',
    body: JSON.stringify({ posted_by_team: postedByTeam }),
  })
}

export function getInstagramAccountOptions() {
  return request<InstagramAccountOption[]>('/instagram_accounts?select=id,username&order=username.asc')
}

export function getSocialContentPlan(startIso: string, endIso: string) {
  return request<SocialContentPlanRow[]>('/rpc/social_content_plan_report', {
    method: 'POST',
    body: JSON.stringify({ p_start: startIso, p_end: endIso }),
  })
}

export async function createSocialContentPlanEntry(entry: {
  instagram_account_id: number
  planned_date: string
  content_type: SocialContentType
  notes: string | null
}) {
  await request('/social_content_plan', {
    method: 'POST',
    body: JSON.stringify(entry),
  })
}

export async function updateSocialContentPlanEntry(
  id: number,
  entry: Partial<{ planned_date: string; content_type: SocialContentType; notes: string | null }>,
) {
  await request(`/social_content_plan?id=eq.${id}`, {
    method: 'PATCH',
    body: JSON.stringify(entry),
  })
}

export async function deleteSocialContentPlanEntry(id: number) {
  await request(`/social_content_plan?id=eq.${id}`, { method: 'DELETE' })
}

export async function updateCampaignTag(campaignId: number, tag: CampaignTag) {
  await request(`/campaigns?id=eq.${campaignId}`, {
    method: 'PATCH',
    body: JSON.stringify({ tag }),
  })
}

export function getCampaignDaily(accountId: number, sinceIso: string, untilIso: string) {
  return request<CampaignDailyRow[]>(
    `/v_campaign_daily?ad_account_id=eq.${accountId}&date=gte.${sinceIso}&date=lte.${untilIso}&order=date.desc`,
  )
}

export function getAccountPeriodMetrics(accountId: number, startIso: string, endIso: string) {
  return request<PeriodMetrics[]>('/rpc/account_period_metrics', {
    method: 'POST',
    body: JSON.stringify({ p_account_id: accountId, p_start: startIso, p_end: endIso }),
  }).then((rows) => rows[0])
}

export function getAgencyPeriodMetrics(startIso: string, endIso: string) {
  return request<AgencyPeriodMetrics[]>('/rpc/agency_period_metrics', {
    method: 'POST',
    body: JSON.stringify({ p_start: startIso, p_end: endIso }),
  }).then((rows) => rows[0])
}

export function getAccountsPeriodMetrics(startIso: string, endIso: string) {
  return request<AccountPeriodMetric[]>('/rpc/accounts_period_metrics', {
    method: 'POST',
    body: JSON.stringify({ p_start: startIso, p_end: endIso }),
  })
}

// Alcance e cliques únicos no link não são aditivos (a mesma pessoa pode ser contada em mais de
// um dia) — não dá pra reconstruir o valor do período somando linhas diárias. Esses dois campos
// vêm de um cache alimentado pelo workflow n8n "Meta Ads Reach Cache", que busca o valor já
// agregado direto da Meta pro intervalo exato (auditoria de métricas Meta Ads, 2026-08-31).
export function getCampaignReachCache(startIso: string, endIso: string) {
  return request<MetaPeriodReachRow[]>(
    `/meta_period_reach_cache?entity_type=eq.campaign&date_start=eq.${startIso}&date_end=eq.${endIso}`,
  )
}

export function getEntityReachCache(entityType: 'adset' | 'ad', startIso: string, endIso: string) {
  return request<MetaPeriodReachRow[]>(
    `/meta_period_reach_cache?entity_type=eq.${entityType}&date_start=eq.${startIso}&date_end=eq.${endIso}`,
  )
}

export function getAccountAgeGenderPeriod(accountId: number, startIso: string, endIso: string) {
  return request<AgeGenderRow[]>('/rpc/account_age_gender_period', {
    method: 'POST',
    body: JSON.stringify({ p_account_id: accountId, p_start: startIso, p_end: endIso }),
  })
}

export function getAccountPlatformPositionPeriod(accountId: number, startIso: string, endIso: string) {
  return request<PlatformPositionRow[]>('/rpc/account_platform_position_period', {
    method: 'POST',
    body: JSON.stringify({ p_account_id: accountId, p_start: startIso, p_end: endIso }),
  })
}

// Seguidores ganhos por perfil do Instagram vinculado à conta, no período — não atribuível a uma
// campanha específica (a Meta não expõe "follow" como ação de anúncio via API de Insights). Vazio
// pra contas sem perfil de Instagram vinculado em report_client_instagram.
export function getAccountFollowerGrowth(accountId: number, startIso: string, endIso: string) {
  return request<AccountFollowerGrowth>('/rpc/account_follower_growth', {
    method: 'POST',
    body: JSON.stringify({ p_ad_account_id: accountId, p_start: startIso, p_end: endIso }),
  })
}

export function getAnomalies(limit = 1000) {
  return request<AnomalyRow[]>(`/v_anomalies?order=resolved.asc,severity.asc,date.desc&limit=${limit}`)
}

export function getAccountAnomalies(accountId: number, limit = 1000) {
  return request<AnomalyRow[]>(
    `/v_anomalies?ad_account_id=eq.${accountId}&order=resolved.asc,severity.asc,date.desc&limit=${limit}`,
  )
}

export async function resolveAnomaly(id: number, resolved: boolean) {
  await request(`/anomalies?id=eq.${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ resolved, resolved_at: resolved ? new Date().toISOString() : null }),
  })
}

export function getCampaignsSummary() {
  return request<CampaignSummary[]>('/v_campaign_summary?order=spend_7d.desc.nullslast')
}

// Resultado oficial da Meta (objetivo) de cada campanha, conjunto ou anúncio da conta no período.
export function getAccountOfficialResults(accountId: number, level: 'campaign' | 'adset' | 'ad', startIso: string, endIso: string) {
  return request<{ entity_id: number; official: { label: string; value: number; cost: number | null }[] }[]>('/rpc/account_official_results', {
    method: 'POST',
    body: JSON.stringify({ p_account_id: accountId, p_level: level, p_start: startIso, p_end: endIso }),
  })
}

// Todos os conjuntos das contas em gestão, com a situação real e o resultado do objetivo.
export function getAdsetsPeriodSummary(startIso: string, endIso: string) {
  return request<AdsetPeriodSummary[]>('/rpc/adsets_period_summary', {
    method: 'POST',
    body: JSON.stringify({ p_start: startIso, p_end: endIso }),
  })
}

export function getCampaignsPeriodSummary(startIso: string, endIso: string) {
  return request<CampaignPeriodSummary[]>('/rpc/campaigns_period_summary', {
    method: 'POST',
    body: JSON.stringify({ p_start: startIso, p_end: endIso }),
  })
}

export function getGoogleCampaignsPeriodSummary(startIso: string, endIso: string) {
  return request<GoogleCampaignPeriodSummary[]>('/rpc/google_campaigns_period_summary', {
    method: 'POST',
    body: JSON.stringify({ p_start: startIso, p_end: endIso }),
  })
}

export function getGoogleAdGroupsPeriodSummary(startIso: string, endIso: string) {
  return request<GoogleAdGroupPeriodSummary[]>('/rpc/google_ad_groups_period_summary', {
    method: 'POST',
    body: JSON.stringify({ p_start: startIso, p_end: endIso }),
  })
}

export function getAdsetsDaily(accountId: number, sinceIso: string, untilIso: string) {
  return request<AdsetDailyRow[]>(
    `/v_adset_daily?ad_account_id=eq.${accountId}&date=gte.${sinceIso}&date=lte.${untilIso}&order=date.desc`,
  )
}

export function getAdsDaily(accountId: number, sinceIso: string, untilIso: string) {
  return request<AdDailyRow[]>(
    `/v_ad_daily?ad_account_id=eq.${accountId}&date=gte.${sinceIso}&date=lte.${untilIso}&order=date.desc`,
  )
}

export function getCreativesDaily(accountId: number, sinceIso: string, untilIso: string) {
  return request<CreativeDailyRow[]>(
    `/v_creative_daily?ad_account_id=eq.${accountId}&date=gte.${sinceIso}&date=lte.${untilIso}&order=date.desc`,
  )
}

export function getAccountsFinancial() {
  return request<AccountFinancial[]>('/v_account_financial?order=account_name.asc')
}

export function getAccountFinancial(accountId: number) {
  return request<AccountFinancial[]>(`/v_account_financial?ad_account_id=eq.${accountId}`)
}

export async function updateMonthlyBudget(accountId: number, monthlyBudget: number | null) {
  await request(`/ad_accounts?id=eq.${accountId}`, {
    method: 'PATCH',
    body: JSON.stringify({ monthly_budget: monthlyBudget }),
  })
}

/** Remove/reativa uma conta da gestão — não desvincula da BM na Meta, só tira/traz de volta da
 * lista de clientes e para/retoma a sincronização automática dessa conta. */
export async function setAccountManaged(accountId: number, managed: boolean) {
  await request(`/ad_accounts?id=eq.${accountId}`, {
    method: 'PATCH',
    body: JSON.stringify({ is_managed: managed, unmanaged_at: managed ? null : new Date().toISOString() }),
  })
}

export function regenerateReportToken(reportClientId: number) {
  return request<string>('/rpc/regenerate_report_token', {
    method: 'POST',
    body: JSON.stringify({ p_report_client_id: reportClientId }),
  })
}

export async function revokeReportToken(reportClientId: number) {
  await request('/rpc/revoke_report_token', {
    method: 'POST',
    body: JSON.stringify({ p_report_client_id: reportClientId }),
  })
}

export function getFacebookPages() {
  return request<FacebookPage[]>('/facebook_pages?select=id,name&order=name.asc')
}

const REPORT_CLIENT_SELECT =
  'id,name,report_token,is_active,' +
  'report_client_ad_accounts(id,ad_account_id,ad_accounts(name)),' +
  'report_client_instagram(id,facebook_page_id,facebook_page_name,instagram_account_id,instagram_accounts(username)),' +
  'report_client_google_accounts(id,google_ads_account_id,google_ads_accounts(name)),' +
  'report_client_ga4_properties(id,ga4_property_id,ga4_properties(property_name)),' +
  'report_client_gmb_locations(id,gmb_location_id,gmb_locations(title))'

export function getReportClients() {
  return request<ReportClient[]>(`/report_clients?select=${REPORT_CLIENT_SELECT}&order=name.asc`)
}

export async function createReportClient(name: string) {
  const rows = await request<{ id: number }[]>('/report_clients', {
    method: 'POST',
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify({ name }),
  })
  return rows[0]
}

export async function renameReportClient(id: number, name: string) {
  await request(`/report_clients?id=eq.${id}`, { method: 'PATCH', body: JSON.stringify({ name }) })
}

export async function deleteReportClient(id: number) {
  await request(`/report_clients?id=eq.${id}`, { method: 'DELETE' })
}

export async function addClientAdAccount(reportClientId: number, adAccountId: number) {
  await request('/report_client_ad_accounts', {
    method: 'POST',
    body: JSON.stringify({ report_client_id: reportClientId, ad_account_id: adAccountId }),
  })
}

export async function removeClientAdAccount(linkId: number) {
  await request(`/report_client_ad_accounts?id=eq.${linkId}`, { method: 'DELETE' })
}

export async function addClientGoogleAccount(reportClientId: number, googleAdsAccountId: number) {
  await request('/report_client_google_accounts', {
    method: 'POST',
    body: JSON.stringify({ report_client_id: reportClientId, google_ads_account_id: googleAdsAccountId }),
  })
}

export async function removeClientGoogleAccount(linkId: number) {
  await request(`/report_client_google_accounts?id=eq.${linkId}`, { method: 'DELETE' })
}

export async function addClientGa4Property(reportClientId: number, ga4PropertyId: number) {
  await request('/report_client_ga4_properties', {
    method: 'POST',
    body: JSON.stringify({ report_client_id: reportClientId, ga4_property_id: ga4PropertyId }),
  })
}

export async function removeClientGa4Property(linkId: number) {
  await request(`/report_client_ga4_properties?id=eq.${linkId}`, { method: 'DELETE' })
}

export async function addClientGmbLocation(reportClientId: number, gmbLocationId: number) {
  await request('/report_client_gmb_locations', {
    method: 'POST',
    body: JSON.stringify({ report_client_id: reportClientId, gmb_location_id: gmbLocationId }),
  })
}

export async function removeClientGmbLocation(linkId: number) {
  await request(`/report_client_gmb_locations?id=eq.${linkId}`, { method: 'DELETE' })
}

export async function addClientPage(reportClientId: number, pageId: string, pageName: string) {
  await request('/report_client_instagram', {
    method: 'POST',
    body: JSON.stringify({ report_client_id: reportClientId, facebook_page_id: pageId, facebook_page_name: pageName }),
  })
}

export async function removeClientPage(linkId: number) {
  await request(`/report_client_instagram?id=eq.${linkId}`, { method: 'DELETE' })
}

// ---------------------------------------------------------------- Publicação de posts (Instagram/Facebook) direto do sistema
export function getSocialPostActions(limit = 80) {
  return request<SocialPostAction[]>(`/v_social_post_actions?select=*&order=created_at.desc&limit=${limit}`)
}

// Postagens (publicadas ou agendadas) cuja data de referência cai dentro do período — usado pelo Planner.
export function getSocialPostActionsRange(fromIso: string, toIso: string) {
  return request<SocialPostAction[]>(
    `/v_social_post_actions?select=*&display_at=gte.${encodeURIComponent(fromIso)}&display_at=lte.${encodeURIComponent(toIso)}&order=display_at.asc&limit=500`,
  )
}

export function getSocialPostCounts() {
  return request<SocialPostCount[]>('/v_social_post_counts?select=*')
}

export interface NewSocialPost {
  reportClientId: number
  instagramAccountId: number | null
  facebookPageId: string | null
  network: SocialPostNetwork
  contentType: SocialContentType
  caption: string
  mediaUrl: string
  mediaType: SocialPostMediaType
  coverUrl?: string | null
  scheduledAt?: string | null
}

// Um pedido só para todas as contas e redes: ou entram todas na fila, ou nenhuma. Assim, repetir
// depois de uma falha não publica em dobro.
export async function createSocialPostActions(list: NewSocialPost[]) {
  await request('/social_post_actions', {
    method: 'POST',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify(list.map((input) => ({
      report_client_id: input.reportClientId,
      instagram_account_id: input.instagramAccountId,
      facebook_page_id: input.facebookPageId,
      network: input.network,
      content_type: input.contentType,
      caption: input.caption.trim() || null,
      media_url: input.mediaUrl,
      media_type: input.mediaType,
      cover_url: input.coverUrl ?? null,
      scheduled_at: input.scheduledAt ?? null,
    }))),
  })
}

// Cancela uma publicação que ainda não saiu (status pending) — remove o registro da fila, o robô
// nunca chega a publicá-la. O banco bloqueia (via trigger) excluir qualquer publicação que já
// tenha sido processada, então isso só funciona enquanto ela ainda está esperando.
export async function cancelSocialPostAction(id: number) {
  await request(`/social_post_actions?id=eq.${id}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } })
}

// Pede para apagar uma publicação já feita — o robô chama a Meta pra remover o post de verdade
// (não só esconder do sistema) e marca como "deleted" quando confirma.
export async function requestDeleteSocialPost(id: number) {
  await request(`/social_post_actions?id=eq.${id}`, {
    method: 'PATCH',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({ status: 'delete_requested' }),
  })
}

export function getCampaignAnalysisPeriod(accountId: number, startIso: string, endIso: string) {
  return request<CampaignAnalysisRow[]>('/rpc/campaign_analysis_period', {
    method: 'POST',
    body: JSON.stringify({ p_account_id: accountId, p_start: startIso, p_end: endIso }),
  })
}

// Conjuntos e campanhas com orçamento total: data de término e quanto falta gastar. Traz os que
// estão valendo e os que terminaram nos últimos 30 dias.
export function getAdSchedules(accountId?: number) {
  const since = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10)
  return request<AdSchedule[]>(
    `/v_ad_schedules_all?select=*&is_managed=eq.true&end_time=gte.${since}${accountId ? `&plataforma=eq.meta&ad_account_id=eq.${accountId}` : ''}&order=end_time.asc&limit=1000`,
  )
}

export function getAdsetScheduleStatus(accountId: number) {
  return request<AdsetScheduleStatus[]>('/rpc/adset_schedule_status', {
    method: 'POST',
    body: JSON.stringify({ p_account_id: accountId }),
  })
}

export function getCreativesPeriodAll(startIso: string, endIso: string) {
  return request<CreativeDailyRow[]>(`/v_creative_daily?date=gte.${startIso}&date=lte.${endIso}&order=date.desc`)
}

export function getAgencyDailyTrend(startIso: string, endIso: string) {
  return request<AgencyDailyTrend[]>('/rpc/agency_daily_trend', {
    method: 'POST',
    body: JSON.stringify({ p_start: startIso, p_end: endIso }),
  })
}

export function getScaleUpOpportunities(startIso: string, endIso: string) {
  return request<ScaleUpOpportunity[]>('/rpc/scale_up_opportunities', {
    method: 'POST',
    body: JSON.stringify({ p_start: startIso, p_end: endIso }),
  })
}

export function getAccountLastActivity(accountId: number) {
  return request<AccountLastActivity[]>(`/v_account_last_activity?ad_account_id=eq.${accountId}`).then((rows) => rows[0] ?? null)
}

/** Última atualização de TODAS as contas de uma vez (pra não fazer N+1 nos cards da Visão Geral). */
export function getAllAccountsLastActivity() {
  return request<AccountLastActivity[]>('/v_account_last_activity')
}

/** Histórico de atualizações de uma conta — só ações feitas por pessoas, últimos N dias. */
export function getAccountActivities(accountId: number, days = 30) {
  const since = new Date(Date.now() - days * 86_400_000).toISOString()
  return request<AccountActivity[]>(
    `/account_activities?ad_account_id=eq.${accountId}&actor_name=neq.Meta&event_time=gte.${since}&order=event_time.desc&limit=200`,
  )
}

const TOKEN_STATUS_SELECT = 'id,data_access_expires_at,token_expires_at,last_checked_at,last_refreshed_at,last_refresh_ok,last_refresh_error'

export function getMetaTokenStatus() {
  return request<MetaTokenStatus[]>(`/meta_token_status?id=eq.1&select=${TOKEN_STATUS_SELECT}`).then((rows) => rows[0] ?? null)
}

const GOOGLE_TOKEN_STATUS_SELECT = 'service,label,last_checked_at,last_success_at,last_refresh_ok,last_refresh_error'

export function getGoogleTokenStatus() {
  return request<GoogleTokenStatus[]>(`/google_token_status?select=${GOOGLE_TOKEN_STATUS_SELECT}&order=service.asc`)
}

/** Reaproveita o formato de GoogleTokenStatus (mesmo componente de card na tela) pro status real
 * de conexão do WhatsApp — descoberto em 2026-09-22: connectionStatus/connectionState da própria
 * Evolution API mentem (mostram "open" mesmo com o socket travado), então o workflow "Evolution
 * Health Check" testa uma operação real (whatsappNumbers) a cada 15min pra saber de verdade. */
export function getEvolutionHealthStatus() {
  return request<GoogleTokenStatus[]>(
    `/evolution_health_status?select=instance_name,last_checked_at,last_success_at,is_healthy,error_message`,
  ).then((rows) =>
    rows.map((r: any) => ({
      service: r.instance_name,
      label: `WhatsApp — instância "${r.instance_name}"`,
      last_checked_at: r.last_checked_at,
      last_success_at: r.last_success_at,
      last_refresh_ok: r.is_healthy,
      last_refresh_error: r.error_message,
    })),
  )
}

/** Login — não usa o helper `request` porque ainda não há token nesse momento. */
export async function login(email: string, password: string): Promise<LoginResult> {
  const res = await fetch(`${BASE}/rpc/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_email: email, p_password: password }),
  }).catch(() => {
    throw new ApiError('Não foi possível conectar ao servidor. Confira sua internet e tente de novo.')
  })
  if ([400, 401, 403].includes(res.status)) throw new ApiError('E-mail ou senha inválidos.')
  if (!res.ok) throw new ApiError('O servidor está com problema no momento. Tente de novo em alguns minutos.')
  return res.json()
}

export function getEmployees() {
  return request<Employee[]>('/v_employees?order=name.asc')
}

export async function createEmployee(name: string, email: string, password: string, isAdmin: boolean) {
  await request('/rpc/create_employee', {
    method: 'POST',
    body: JSON.stringify({ p_name: name, p_email: email, p_password: password, p_is_admin: isAdmin }),
  })
}

export async function setEmployeeActive(employeeId: number, isActive: boolean) {
  await request('/rpc/set_employee_active', {
    method: 'POST',
    body: JSON.stringify({ p_employee_id: employeeId, p_is_active: isActive }),
  })
}

export async function setEmployeePassword(employeeId: number, newPassword: string) {
  await request('/rpc/set_employee_password', {
    method: 'POST',
    body: JSON.stringify({ p_employee_id: employeeId, p_new_password: newPassword }),
  })
}

export async function deleteEmployee(employeeId: number) {
  await request('/rpc/delete_employee', {
    method: 'POST',
    body: JSON.stringify({ p_employee_id: employeeId }),
  })
}

/** Endpoint público (sem login) — usado pela página /r/:token. */
export function getGa4AccountsHealth() {
  return request<Ga4AccountHealth[]>('/v_ga4_account_health?order=property_name.asc')
}

export function getGa4AccountHealth(ga4PropertyId: number) {
  return request<Ga4AccountHealth[]>(`/v_ga4_account_health?ga4_property_id=eq.${ga4PropertyId}`)
}

/** Remove/reativa uma propriedade GA4 da gestão — não desconecta, só tira/traz de volta da lista
 * e para/retoma a sincronização automática dessa propriedade. */
export async function setGa4PropertyManaged(ga4PropertyId: number, managed: boolean) {
  await request(`/ga4_properties?id=eq.${ga4PropertyId}`, {
    method: 'PATCH',
    body: JSON.stringify({ is_managed: managed, unmanaged_at: managed ? null : new Date().toISOString() }),
  })
}

export function getGmbLocationsHealth() {
  return request<GmbLocationHealth[]>('/v_gmb_location_health?order=location_name.asc')
}

/** Remove/reativa um local do Perfil de Empresa da gestão — não desconecta, só tira/traz de volta
 * da lista e para/retoma a sincronização automática desse local. */
export async function setGmbLocationManaged(gmbLocationId: number, managed: boolean) {
  await request(`/gmb_locations?id=eq.${gmbLocationId}`, {
    method: 'PATCH',
    body: JSON.stringify({ is_managed: managed, unmanaged_at: managed ? null : new Date().toISOString() }),
  })
}

/** Locais tirados da lista (não inclui os perfis externos da pré-análise, que nascem fora da gestão). */
export function getGmbRemovedLocations() {
  return request<{ id: number; title: string; locality: string | null; unmanaged_at: string | null }[]>(
    '/gmb_locations?is_active=eq.true&is_managed=eq.false&google_location_id=not.like.ext:*&select=id,title,locality,unmanaged_at&order=title.asc',
  )
}

export function getGa4ChannelDaily(ga4PropertyId: number, sinceIso: string, untilIso: string) {
  return request<Ga4ChannelDailyRow[]>(
    `/v_ga4_channel_daily?ga4_property_id=eq.${ga4PropertyId}&date=gte.${sinceIso}&date=lte.${untilIso}&order=date.desc`,
  )
}

export function getGa4SessionAcquisitionDaily(ga4PropertyId: number, sinceIso: string, untilIso: string) {
  return request<Ga4SessionAcquisitionDailyRow[]>(
    `/v_ga4_session_acquisition_daily?ga4_property_id=eq.${ga4PropertyId}&date=gte.${sinceIso}&date=lte.${untilIso}&order=date.desc`,
  )
}

export function getGa4FirstUserAcquisitionDaily(ga4PropertyId: number, sinceIso: string, untilIso: string) {
  return request<Ga4FirstUserAcquisitionDailyRow[]>(
    `/v_ga4_first_user_acquisition_daily?ga4_property_id=eq.${ga4PropertyId}&date=gte.${sinceIso}&date=lte.${untilIso}&order=date.desc`,
  )
}

export function getGa4KeyEvents(ga4PropertyId: number) {
  return request<Ga4KeyEventRow[]>(`/v_ga4_key_events?ga4_property_id=eq.${ga4PropertyId}`)
}

export function getGa4UtmDaily(ga4PropertyId: number, sinceIso: string, untilIso: string) {
  return request<Ga4UtmDailyRow[]>(
    `/v_ga4_utm_daily?ga4_property_id=eq.${ga4PropertyId}&date=gte.${sinceIso}&date=lte.${untilIso}&order=date.desc`,
  )
}

export function getGa4EventDaily(ga4PropertyId: number, sinceIso: string, untilIso: string) {
  return request<Ga4EventDailyRow[]>(
    `/v_ga4_event_daily?ga4_property_id=eq.${ga4PropertyId}&date=gte.${sinceIso}&date=lte.${untilIso}&order=date.desc`,
  )
}

export function getGa4LandingPageDaily(ga4PropertyId: number, sinceIso: string, untilIso: string) {
  return request<Ga4LandingPageDailyRow[]>(
    `/v_ga4_landing_page_daily?ga4_property_id=eq.${ga4PropertyId}&date=gte.${sinceIso}&date=lte.${untilIso}&order=date.desc`,
  )
}

export function getGa4EcommerceDaily(ga4PropertyId: number, sinceIso: string, untilIso: string) {
  return request<Ga4EcommerceDailyRow[]>(
    `/v_ga4_ecommerce_daily?ga4_property_id=eq.${ga4PropertyId}&date=gte.${sinceIso}&date=lte.${untilIso}&order=date.desc`,
  )
}

export function getGa4ProductDaily(ga4PropertyId: number, sinceIso: string, untilIso: string) {
  return request<Ga4ProductDailyRow[]>(
    `/v_ga4_product_daily?ga4_property_id=eq.${ga4PropertyId}&date=gte.${sinceIso}&date=lte.${untilIso}&order=date.desc`,
  )
}

export function getGa4GeoDaily(ga4PropertyId: number, sinceIso: string, untilIso: string) {
  return request<Ga4GeoDailyRow[]>(
    `/v_ga4_geo_daily?ga4_property_id=eq.${ga4PropertyId}&date=gte.${sinceIso}&date=lte.${untilIso}&order=date.desc`,
  )
}

export function getGa4DemographicsDaily(ga4PropertyId: number, sinceIso: string, untilIso: string) {
  return request<Ga4DemographicsDailyRow[]>(
    `/v_ga4_demographics_daily?ga4_property_id=eq.${ga4PropertyId}&date=gte.${sinceIso}&date=lte.${untilIso}&order=date.desc`,
  )
}

export function getGa4TechnologyDaily(ga4PropertyId: number, sinceIso: string, untilIso: string) {
  return request<Ga4TechnologyDailyRow[]>(
    `/v_ga4_technology_daily?ga4_property_id=eq.${ga4PropertyId}&date=gte.${sinceIso}&date=lte.${untilIso}&order=date.desc`,
  )
}

export async function updateGa4KeyEventRole(ga4PropertyId: number, eventName: string, role: Ga4EventBusinessRole) {
  await request(`/ga4_key_events?ga4_property_id=eq.${ga4PropertyId}&event_name=eq.${encodeURIComponent(eventName)}`, {
    method: 'PATCH',
    body: JSON.stringify({ business_role: role }),
  })
}

export async function getPublicReport(token: string, startIso: string, endIso: string): Promise<PublicReport | null> {
  const res = await fetch(`/api/rpc/public_report`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_token: token, p_start: startIso, p_end: endIso }),
  })
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`)
  const data = await res.json()
  return data ?? null
}

// ============================================================
// Módulo "Relatórios WhatsApp"
// ============================================================
const WA_AUTOMATION_SELECT = '*,report_clients(name)'

export function getWhatsAppAutomations() {
  return request<WhatsAppReportAutomation[]>(`/whatsapp_report_automations?select=${WA_AUTOMATION_SELECT}&order=created_at.desc`)
}

export function createWhatsAppAutomation(data: Partial<WhatsAppReportAutomation>) {
  return request<WhatsAppReportAutomation[]>('/whatsapp_report_automations', {
    method: 'POST',
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify(data),
  }).then((rows) => rows[0])
}

export async function updateWhatsAppAutomation(id: number, data: Partial<WhatsAppReportAutomation>) {
  await request(`/whatsapp_report_automations?id=eq.${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ ...data, updated_at: new Date().toISOString() }),
  })
}

export async function deleteWhatsAppAutomation(id: number) {
  await request(`/whatsapp_report_automations?id=eq.${id}`, { method: 'DELETE' })
}

export function getWhatsAppDeliveries(automationId?: number) {
  const filter = automationId ? `&automation_id=eq.${automationId}` : ''
  return request<WhatsAppReportDelivery[]>(
    `/whatsapp_report_deliveries?select=*,report_clients(name)&order=created_at.desc&limit=200${filter}`,
  )
}

export function getEvolutionInstances() {
  return request<EvolutionInstance[]>('/evolution_instances?order=instance_name.asc')
}

export function getEvolutionGroups(instanceName: string, search?: string) {
  const q = search ? `&group_name=ilike.*${encodeURIComponent(search)}*` : ''
  return request<EvolutionGroup[]>(
    `/evolution_groups?instance_name=eq.${encodeURIComponent(instanceName)}&is_available=eq.true&order=group_name.asc&limit=50${q}`,
  )
}

/** Dispara a sincronização de grupos daquela instância no n8n — responde na hora (o n8n continua
 * em segundo plano, pode levar alguns minutos pra 200+ grupos). O chamador deve reconsultar
 * getEvolutionGroups/last_synced_at depois de um tempo pra ver o resultado. */
// Os webhooks do n8n conferem o login da Central antes de agir.
function authHeader(): Record<string, string> {
  const token = getToken()
  return token ? { Authorization: `Bearer ${token}` } : {}
}

// ============================================================
// Envio mensal do relatório em PDF (tela Relatórios)
// ============================================================

export interface MonthlyReportSend {
  report_client_id: number
  evolution_instance_name: string
  group_id: string
  group_name: string
  is_active: boolean
  last_period: string | null
  last_status: 'sending' | 'sent' | 'failed' | null
  last_error: string | null
  last_attempt_at: string | null
  last_sent_at: string | null
  /** relatório de anúncios (link /r/) */
  include_meta: boolean
  /** relatório avançado do Google Meu Negócio, um PDF por local vinculado ao cliente */
  include_gbp: boolean
  last_docs_total: number | null
  last_docs_ok: number | null
}

export function getMonthlyReportSends() {
  return request<MonthlyReportSend[]>('/report_monthly_sends?order=report_client_id.asc')
}

export async function saveMonthlyReportSend(row: Pick<MonthlyReportSend, 'report_client_id' | 'evolution_instance_name' | 'group_id' | 'group_name' | 'is_active' | 'include_meta' | 'include_gbp'>) {
  await request('/report_monthly_sends?on_conflict=report_client_id', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({ ...row, updated_at: new Date().toISOString() }),
  })
}

export async function deleteMonthlyReportSend(reportClientId: number) {
  await request(`/report_monthly_sends?report_client_id=eq.${reportClientId}`, { method: 'DELETE' })
}

/** Gera o PDF do mês passado e manda no grupo agora (o robô do dia 1º faz o mesmo sozinho). */
export async function sendMonthlyReportNow(reportClientId: number): Promise<{ status: string; message?: string }> {
  const res = await fetch('/wa-webhook/relatorio-mensal-pdf', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeader() },
    body: JSON.stringify({ report_client_id: reportClientId }),
  })
  if (res.status === 401) throw new ApiError('Sua sessão expirou. Entre de novo para enviar.')
  let result: { status?: string; message?: string } = {}
  try {
    result = await res.json()
  } catch {
    // resposta que não é JSON conta como falha, logo abaixo
  }
  if (!res.ok || result.status !== 'sent') throw new ApiError(result.message || 'O WhatsApp não confirmou o envio.')
  return { status: 'sent', message: result.message }
}

export async function syncEvolutionGroups(instanceName: string) {
  const res = await fetch('/wa-webhook/whatsapp-sync-groups', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeader() },
    body: JSON.stringify({ instance_name: instanceName }),
  })
  if (!res.ok) throw new ApiError('Não foi possível pedir a atualização dos grupos.')
}

export interface WhatsAppSendPayload {
  automation_id?: number | null
  report_client_id: number
  ad_account_ids?: number[] | null
  period_start: string
  period_end: string
  evolution_instance_name: string
  destination_type: WhatsAppReportDestinationType
  destination_id: string
  destination_name: string
  report_format: WhatsAppReportFormat
  include_ai_analysis: boolean
  compare_previous_period: boolean
  include_campaigns: boolean
  include_adsets: boolean
  is_test: boolean
}

export interface WhatsAppSendResult {
  status?: string
  message?: string
  [key: string]: unknown
}

/** Monta e envia (ou testa) um relatório na hora, via n8n — usado por "Enviar agora", "Testar
 * envio" e pela prévia (que só monta a mensagem sem realmente ter um botão de disparo aqui; a
 * prévia real acontece mandando um teste mesmo, não existe endpoint de "montar sem enviar" ainda). */
export async function sendWhatsAppReportNow(payload: WhatsAppSendPayload): Promise<WhatsAppSendResult> {
  const res = await fetch('/wa-webhook/whatsapp-report-send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeader() },
    body: JSON.stringify(payload),
  })
  if (res.status === 401) throw new ApiError('Sua sessão expirou. Entre de novo para enviar.')
  const text = await res.text()
  let result: WhatsAppSendResult = {}
  try {
    result = text ? JSON.parse(text) : {}
  } catch {
    // resposta que não é JSON conta como falha, logo abaixo
  }
  // só é sucesso quando o robô confirma o envio (ou diz que o período já tinha sido enviado)
  if (!res.ok || (result.status !== 'sent' && result.status !== 'already_sent')) {
    throw new ApiError(result.message || 'O WhatsApp não confirmou o envio.')
  }
  return result
}

/** Busca uma prévia (iframe) fresca do anúncio direto na Meta — o link antigo salvo no banco
 * expira rápido (às vezes horas), então não dá pra confiar num valor sincronizado 1x por dia.
 * Chamado sob demanda ao abrir o modal de prévia (src/components/CreativeCard.tsx). */
export async function getFreshAdPreview(metaAdId: string): Promise<{ ok: boolean; previewUrl?: string; error?: string }> {
  const res = await fetch('/wa-webhook/get-ad-preview', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ meta_ad_id: metaAdId }),
  })
  const text = await res.text()
  return text ? JSON.parse(text) : { ok: false, error: 'Resposta vazia' }
}

export function getGbpProfileHealth() {
  return request<GbpProfileHealthRow[]>('/v_gmb_profile_health?is_managed=eq.true&is_active=eq.true&order=location_name.asc')
}

export function getGbpReviewSummaries() {
  return request<GbpReviewSummaryRow[]>('/v_gmb_review_summary')
}

export function getGbpLocation(locationId: number) {
  return request<GbpLocation[]>(
    `/gmb_locations?id=eq.${locationId}&select=id,title,is_managed,place_id,latitude,longitude,primary_category,additional_categories,description,website_uri,regular_hours,primary_phone,locality,administrative_area,address_lines,maps_uri,last_synced_at`,
  ).then((rows) => rows[0])
}

export interface GbpPlaceSearchResult {
  placeId: string
  name: string | null
  address: string | null
  lat: number | null
  lng: number | null
  rating: number | null
  review_count: number | null
  category: string | null
  types: string[]
}

const GBP_PLACE_SEARCH_URL = 'https://nnwb.example.com/webhook/gbpPlaceSearch01/webhook/gbp-place-search'

// Busca ao vivo no Google Places (texto livre) — mais confiável que geocodificar o endereço quando o perfil
// não tem endereço de rua normal (Plus Code, área de atendimento, endereço incompleto etc.).
export async function searchGbpPlacesLive(query: string): Promise<GbpPlaceSearchResult[]> {
  const token = getToken()
  const res = await fetch(GBP_PLACE_SEARCH_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({ query }),
  })
  if (!res.ok) throw new ApiError(`${res.status} ao buscar no Google`)
  const body = (await res.json()) as { results?: GbpPlaceSearchResult[] }
  return body.results ?? []
}

export function getGbpReviews(locationId: number, limit = 200) {
  return request<GbpReviewRow[]>(
    `/gmb_reviews?gmb_location_id=eq.${locationId}&select=id,google_review_id,reviewer_display_name,star_rating,comment,comment_pt,review_create_time,reply_comment,reply_update_time&order=review_create_time.desc&limit=${limit}`,
  )
}

export function getGbpDailyMetrics(locationId: number, startIso: string, endIso: string) {
  return request<GbpDailyMetricRow[]>(
    `/gmb_daily_metrics?gmb_location_id=eq.${locationId}&date=gte.${startIso}&date=lte.${endIso}&order=date.asc`,
  )
}

export async function getGbpMetricsAvailablePeriod(locationId: number) {
  const rows = await request<{ min_date: string | null; max_date: string | null }[]>('/rpc/gbp_metrics_available_period', {
    method: 'POST',
    body: JSON.stringify({ p_location_id: locationId }),
  })
  return rows[0] ?? { min_date: null, max_date: null }
}

const GBP_METRICS_SYNC_URL = 'https://nnwb.example.com/webhook/gbp-metrics-sync'

export async function syncGbpMetrics(locationId: number): Promise<{ ok: boolean }> {
  const token = getToken()
  const res = await fetch(GBP_METRICS_SYNC_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({ gmbLocationId: locationId }),
  })
  if (!res.ok) throw new ApiError(`${res.status} ao atualizar métricas`)
  return res.json() as Promise<{ ok: boolean }>
}

export function getGbpMediaAll(locationId: number) {
  return request<{ media_format: string | null; create_time: string | null; is_customer: boolean | null; category: string | null; thumbnail_url: string | null; source_url: string | null }[]>(
    `/gmb_media?gmb_location_id=eq.${locationId}&select=media_format,create_time,is_customer,category,thumbnail_url,source_url&limit=5000`,
  )
}

export function getGbpSearchKeywords(locationId: number) {
  return request<GbpSearchKeywordRow[]>(
    `/gmb_search_keywords?gmb_location_id=eq.${locationId}&select=month,keyword,impressions,below_threshold&order=month.desc,impressions.desc.nullslast&limit=3000`,
  )
}

export function getGbpActions(locationId: number) {
  return request<GbpAction[]>(
    `/gbp_actions?gmb_location_id=eq.${locationId}&select=id,gmb_location_id,action_type,target,payload,status,error,created_at,executed_at&order=created_at.desc&limit=100`,
  )
}

export function createGbpAction(locationId: number, actionType: GbpActionType, target: string | null, payload: Record<string, unknown>) {
  return request<void>('/gbp_actions', {
    method: 'POST',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({ gmb_location_id: locationId, action_type: actionType, target, payload }),
  })
}

export function getGbpLocalPosts(locationId: number) {
  return request<GbpLocalPost[]>(
    `/gmb_local_posts?gmb_location_id=eq.${locationId}&select=id,google_post_name,topic_type,summary,state,media_url,cta_type,cta_url,create_time&order=create_time.desc.nullslast&limit=100`,
  )
}

export function saveGbpSnapshot(locationId: number) {
  return request<number>('/rpc/gbp_save_snapshot', {
    method: 'POST',
    body: JSON.stringify({ p_location_id: locationId }),
  })
}

export function getGbpSnapshots(locationId: number) {
  return request<GbpSnapshot[]>(
    `/gbp_analysis_snapshots?gmb_location_id=eq.${locationId}&select=id,profile_score,checks,reviews,metrics_30d,keywords_top,created_at&order=created_at.desc&limit=60`,
  )
}

export function getGbpAutoReplies() {
  return request<GbpAutoReply[]>(
    '/v_gbp_auto_replies?select=*&order=review_create_time.desc.nullslast&limit=300',
  )
}

export async function saveGbpAutoReply(args: { googleReviewId: string; locationId: number; reply: string; markPublished: boolean }) {
  await createGbpAction(args.locationId, 'review_reply', args.googleReviewId, { comment: args.reply })
  await request(`/gbp_review_auto?google_review_id=eq.${encodeURIComponent(args.googleReviewId)}`, {
    method: 'PATCH',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify(args.markPublished ? { ai_reply: args.reply, status: 'published' } : { ai_reply: args.reply }),
  })
}

export function getGbpAnalysisItems(locationId: number) {
  return request<GbpAnalysisItem[]>(`/v_gmb_analysis_items?gmb_location_id=eq.${locationId}&select=*&order=key.asc`)
}

export function getGbpPreAnalyses() {
  return request<GbpPreAnalysis[]>('/gbp_pre_analysis?select=*&order=id.desc&limit=200')
}

const GBP_SEGMENT_PHOTOS_URL = 'https://nnwb.example.com/webhook/gbpSegmentPhotos01/webhook/gbp-segment-photos'

export async function requestGbpSegmentPhotos(placeIds: string[]): Promise<void> {
  const token = getToken()
  await fetch(GBP_SEGMENT_PHOTOS_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({ placeIds }),
  })
}

const GBP_EXTERNAL_REPORT_URL = 'https://nnwb.example.com/webhook/gbpExternalReport01/webhook/gbp-external-report'

export async function createGbpExternalReport(input: { preAnalysisId: number; segmentPreAnalysisId: number | null }): Promise<{ locationId: number; jobId: number }> {
  const token = getToken()
  const res = await fetch(GBP_EXTERNAL_REPORT_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(input),
  })
  if (!res.ok) throw new ApiError(`${res.status} ao gerar o relatório`)
  return res.json() as Promise<{ locationId: number; jobId: number }>
}

// Pré-análise mais recente de um place_id, para o "Atualizar dados" de um perfil externo já aberto no GBP Check.
export async function getGbpPreAnalysisIdByPlaceId(placeId: string): Promise<number | null> {
  const rows = await request<{ id: number }[]>(`/gbp_pre_analysis?place_id=eq.${encodeURIComponent(placeId)}&select=id&order=id.desc&limit=1`)
  return rows[0]?.id ?? null
}

export interface GbpSnapshotSegment {
  keyword: string | null
  candidates: { placeId: string | null; name: string | null; rating: number | null; review_count: number | null }[]
}

export interface GbpSnapshotPayload {
  collectedAt?: string
  profile: { primaryCategory: string | null }
  publicInput?: import('@/lib/gbp/public-criteria').PublicInput
  businessInfo?: { logoUrl: string | null; coverUrl: string | null; claimed: boolean | null; distribution: Record<string, number> | null } | null
  recentReviews?: { rating: number | null; text: string | null; author: string | null; when: string | null }[]
  reviews: { total: number; average: number | null }
  segment?: GbpSnapshotSegment | null
}

export async function getGbpSnapshotPayload(snapshotId: number): Promise<GbpSnapshotPayload> {
  const rows = await request<{ payload: GbpSnapshotPayload }[]>(`/gbp_location_snapshots?id=eq.${snapshotId}&select=payload`)
  return rows[0].payload
}

export interface GbpPlaceRanking {
  keyword: string
  center_lat: number
  center_lng: number
  radius_km: number
  grid_size: number
  points: { lat: number; lng: number; rank: number | null; top?: { title: string | null; rank: number | null }[] }[]
}

export async function getGbpPlaceRanking(placeId: string): Promise<GbpPlaceRanking | null> {
  const rows = await request<{ keyword: string; center_lat: number; center_lng: number; radius_km: number; grid_size: number; result: { points?: GbpPlaceRanking['points'] } | null }[]>(
    `/gbp_ranking_jobs?target_place_id=eq.${encodeURIComponent(placeId)}&status=eq.done&select=keyword,center_lat,center_lng,radius_km,grid_size,result&order=requested_at.desc&limit=1`,
  )
  const r = rows[0]
  if (!r || !r.result?.points) return null
  return { keyword: r.keyword, center_lat: r.center_lat, center_lng: r.center_lng, radius_km: r.radius_km, grid_size: r.grid_size, points: r.result.points }
}
const GBP_CATEGORY_SCAN_URL = 'https://nnwb.example.com/webhook/gbpCategoryScan01/webhook/gbp-category-scan'

export async function requestGbpCategoryScan(input: { searchPreAnalysisId: number; centerLat: number; centerLng: number }): Promise<{ ok: boolean; scanned: number }> {
  const token = getToken()
  const res = await fetch(GBP_CATEGORY_SCAN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(input),
  })
  if (!res.ok) throw new ApiError(`${res.status} ao analisar categorias`)
  return res.json() as Promise<{ ok: boolean; scanned: number }>
}

export interface GbpCategoryScanRow {
  place_id: string
  title: string | null
  primary_category: string | null
  additional_categories: string[]
  found: boolean
  latitude: number | null
  longitude: number | null
}

export function getGbpCategoryScan(placeIds: string[]) {
  if (placeIds.length === 0) return Promise.resolve([] as GbpCategoryScanRow[])
  const list = placeIds.map((id) => `"${id}"`).join(',')
  return request<GbpCategoryScanRow[]>(`/gbp_category_scan?select=place_id,title,primary_category,additional_categories,found,latitude,longitude&place_id=in.(${encodeURIComponent(list)})`)
}

const GBP_REVIEW_START_URL = 'https://nnwb.example.com/webhook/gbpReviewStart01/webhook/gbp-review-start'
const GBP_REVIEW_COLLECT_URL = 'https://nnwb.example.com/webhook/gbpReviewCollect01/webhook/gbp-review-collect'

async function postPlace(url: string, placeId: string): Promise<{ status: string }> {
  const token = getToken()
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({ placeId }),
  })
  if (!res.ok) throw new ApiError(`${res.status} na análise de avaliações`)
  return res.json() as Promise<{ status: string }>
}

export function requestGbpReviewStart(placeId: string) {
  return postPlace(GBP_REVIEW_START_URL, placeId)
}

export function requestGbpReviewCollect(placeId: string) {
  return postPlace(GBP_REVIEW_COLLECT_URL, placeId)
}

export interface GbpReviewScanSample {
  id: string | null
  rating: number | null
  text: string | null
  date: string | null
  localGuide: boolean
  photos: number
  images?: string[]
  likes?: number | null
  authorPhoto?: string | null
  reply: boolean
  replyText: string | null
  reviewer: string | null
}

export interface GbpReviewScanRow {
  status: string
  total_reviews: number | null
  sample: GbpReviewScanSample[]
  fetched_at: string | null
}

export async function getGbpReviewScan(placeId: string): Promise<GbpReviewScanRow | null> {
  const rows = await request<GbpReviewScanRow[]>(`/gbp_review_scan?place_id=eq.${encodeURIComponent(placeId)}&select=status,total_reviews,sample,fetched_at`)
  return rows[0] ?? null
}

export interface GbpExternalReport {
  id: number
  title: string
  locality: string | null
  administrative_area: string | null
  health: { score: number; band: string; created_at: string } | null
}

export async function getGbpExternalReports(): Promise<GbpExternalReport[]> {
  const [locations, health] = await Promise.all([
    request<Omit<GbpExternalReport, 'health'>[]>('/gmb_locations?is_active=eq.true&is_managed=eq.false&google_location_id=like.ext:*&select=id,title,locality,administrative_area&order=title.asc'),
    request<{ gmb_location_id: number; score: number; band: string; created_at: string }[]>('/v_gbp_latest_health?select=gmb_location_id,score,band,created_at'),
  ])
  const byId = new Map(health.map((h) => [h.gmb_location_id, h]))
  return locations.map((l) => {
    const h = byId.get(l.id)
    return { ...l, health: h ? { score: h.score, band: h.band, created_at: h.created_at } : null }
  })
}

export function getGbpPlacePhotos(placeIds: string[]) {
  const list = placeIds.map((id) => `"${id}"`).join(',')
  return request<{ place_id: string; url: string }[]>(
    `/gbp_place_photos?select=place_id,url&place_id=in.(${encodeURIComponent(list)})`,
  )
}

export function createGbpPreAnalysis(query: string) {
  return request<void>('/gbp_pre_analysis', {
    method: 'POST',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({ query }),
  })
}

export function getGbpRankingJobs() {
  return request<GbpRankingJob[]>('/gbp_ranking_jobs?select=*&order=id.desc&limit=100')
}

export function createGbpRankingJob(job: Pick<GbpRankingJob, 'keyword' | 'center_lat' | 'center_lng' | 'radius_km' | 'grid_size' | 'target_place_id' | 'points_total'>) {
  return request<GbpRankingJob>('/gbp_ranking_jobs?select=*', {
    method: 'POST',
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify(job),
  }).then((rows) => (Array.isArray(rows) ? rows[0] : rows))
}

export function getGbpCompetitors() {
  return request<GbpCompetitor[]>('/gbp_competitors?select=*&order=saved_at.desc')
}

export interface GbpExternalProfile {
  place_id: string
  name: string
  address: string | null
  category: string | null
  business_query: string
  picked_at: string
}

export function getGbpExternalProfiles() {
  return request<GbpExternalProfile[]>('/gbp_external_profiles?select=*&order=picked_at.desc')
}

export function saveGbpExternalProfile(p: Omit<GbpExternalProfile, 'picked_at'>) {
  return request<void>('/gbp_external_profiles?on_conflict=place_id', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify(p),
  })
}

export function saveGbpCompetitor(c: Omit<GbpCompetitor, 'id' | 'saved_at' | 'saved_by' | 'gmb_location_id'>) {
  return request<void>('/gbp_competitors', {
    method: 'POST',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify(c),
  })
}

export function deleteGbpCompetitor(id: number) {
  return request<void>(`/gbp_competitors?id=eq.${id}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } })
}

export function getGbpProfileChanges(locationId: number) {
  return request<GbpProfileChange[]>(
    `/gbp_profile_changes?gmb_location_id=eq.${locationId}&acknowledged=eq.false&select=*&order=detected_at.desc&limit=50`,
  )
}

export async function acknowledgeGbpProfileChange(id: number) {
  await request(`/gbp_profile_changes?id=eq.${id}`, {
    method: 'PATCH',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({ acknowledged: true }),
  })
}

export function getGbpCheckLocations() {
  return request<GbpCheckLocation[]>(
    '/gmb_locations?is_active=eq.true&is_managed=eq.true&select=id,title,locality,administrative_area,primary_phone&order=title.asc',
  )
}

export function getGbpLatestHealthAll() {
  return request<{ gmb_location_id: number; score: number; band: string; created_at: string }[]>(
    '/v_gbp_latest_health?select=gmb_location_id,score,band,created_at',
  )
}

export function getGbpHealthHistory(locationId: number) {
  return request<GbpHealthCheck[]>(
    `/gbp_health_checks?gmb_location_id=eq.${locationId}&select=id,gmb_location_id,snapshot_id,score,band,rules_version,created_at&order=created_at.desc&limit=60`,
  )
}

export function getGbpHealthItems(healthCheckId: number) {
  return request<GbpHealthCheckItem[]>(
    `/gbp_health_check_items?health_check_id=eq.${healthCheckId}&select=id,health_check_id,criterion_key,status,current_value,recommended_value,message,action&order=id.asc`,
  )
}

export function getGbpCriteriaMeta() {
  return request<GbpCriterionMeta[]>('/gbp_criteria?active=eq.true&select=key,name,why,category,sort_order&order=sort_order.asc')
}

// "Embaçar itens incompletos" (doc 18/24, menu Ações): preferência salva por usuário, aplicada ao carregar a página.
export async function getBlurIncompleteItems(): Promise<boolean> {
  const session = getSession()
  if (!session) return false
  const rows = await request<{ blur_incomplete_items: boolean }[]>(`/user_preferences?employee_id=eq.${session.employee_id}&select=blur_incomplete_items`)
  return rows[0]?.blur_incomplete_items ?? false
}

export async function setBlurIncompleteItems(value: boolean): Promise<void> {
  const session = getSession()
  if (!session) return
  await request<void>('/user_preferences', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({ employee_id: session.employee_id, blur_incomplete_items: value, updated_at: new Date().toISOString() }),
  })
}

export function createGbpHealthJob(locationId: number, jobType: 'collect_and_evaluate' | 'recalculate', snapshotId?: number) {
  return request<void>('/gbp_health_check_jobs', {
    method: 'POST',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({ gmb_location_id: locationId, job_type: jobType, snapshot_id: snapshotId ?? null }),
  })
}

export function getGbpHealthJobsRecent(locationId: number) {
  return request<GbpHealthCheckJob[]>(
    `/gbp_health_check_jobs?gmb_location_id=eq.${locationId}&select=id,status,health_check_id,error&order=id.desc&limit=1`,
  )
}

export function getGbpMediaThumbs(locationId: number) {
  return request<{ category: string; thumbnail_url: string | null }[]>(
    `/gmb_media?gmb_location_id=eq.${locationId}&category=in.(COVER,LOGO,PROFILE)&select=category,thumbnail_url&order=create_time.desc.nullslast&limit=6`,
  )
}

export async function createGbpShareLink(locationId: number, days = 30) {
  const res = await request<{ token: string; expires_at: string }>('/rpc/gbp_create_share_link', {
    method: 'POST',
    body: JSON.stringify({ p_location_id: locationId, p_days: days }),
  })
  return res
}

// Sem token de sessão: o relatório é público e não deve depender de login.
export async function getGbpPublicReport(token: string): Promise<GbpPublicReport | null> {
  const res = await fetch(`${BASE}/rpc/gbp_public_report`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_token: token }),
  })
  if (!res.ok) return null
  const text = await res.text()
  return text && text !== 'null' ? (JSON.parse(text) as GbpPublicReport) : null
}

export function getGbpShareLinks(locationId: number) {
  return request<GbpShareLink[]>(
    `/gbp_share_links?gmb_location_id=eq.${locationId}&select=id,token,expires_at,revoked_at,created_at&order=created_at.desc&limit=20`,
  )
}

export async function revokeGbpShareLink(id: number) {
  await request(`/gbp_share_links?id=eq.${id}`, {
    method: 'PATCH',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({ revoked_at: new Date().toISOString() }),
  })
}

export function getGbpPortfolio() {
  return request<GbpPortfolioRow[]>('/v_gbp_portfolio?select=*&order=title.asc')
}

export function getGbpManualChecks(locationId: number) {
  return request<GbpManualCheckRow[]>(`/gbp_manual_checks?gmb_location_id=eq.${locationId}&select=gmb_location_id,item_key,answer,checked_at`)
}

export function saveGbpManualCheck(locationId: number, itemKey: string, answer: boolean) {
  return request<void>(`/gbp_manual_checks?on_conflict=gmb_location_id,item_key`, {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({ gmb_location_id: locationId, item_key: itemKey, answer, checked_at: new Date().toISOString() }),
  })
}

export function getGbpStarCounts(locationId: number) {
  return request<{ star_rating: number | null }[]>(`/gmb_reviews?gmb_location_id=eq.${locationId}&select=star_rating`)
}

export function getGbpReviewsFull(locationId: number, limit = 500) {
  return request<GbpReviewFull[]>(
    `/gmb_reviews?gmb_location_id=eq.${locationId}&select=id,google_review_id,reviewer_display_name,star_rating,comment,comment_pt,review_create_time,review_update_time,reply_comment,reply_update_time&order=review_create_time.desc&limit=${limit}`,
  )
}

export function getGbpReplyDrafts(locationId: number) {
  return request<GbpReplyDraft[]>(`/gbp_reply_drafts?gmb_location_id=eq.${locationId}&select=google_review_id,draft,tone,created_at`)
}

export function createGbpAiJob(locationId: number, jobType: AiJobType, payload: Record<string, unknown>) {
  return request<void>('/gbp_ai_jobs', {
    method: 'POST',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({ gmb_location_id: locationId, job_type: jobType, payload }),
  })
}

export function getGbpAiJobs(locationId: number, jobType?: AiJobType) {
  const type = jobType ? `&job_type=eq.${jobType}` : ''
  return request<GbpAiJob[]>(
    `/gbp_ai_jobs?gmb_location_id=eq.${locationId}${type}&select=id,gmb_location_id,job_type,payload,status,result,error,created_at,finished_at&order=id.desc&limit=30`,
  )
}

export function getGbpAiJob(id: number) {
  return request<GbpAiJob[]>(`/gbp_ai_jobs?id=eq.${id}&select=id,status,result,error,job_type,created_at,finished_at,gmb_location_id,payload`).then((r) => r[0])
}

export function deleteGbpReplyDraft(googleReviewId: string) {
  return request<void>(`/gbp_reply_drafts?google_review_id=eq.${encodeURIComponent(googleReviewId)}`, { method: 'DELETE' })
}

export function getGbpLocationSettings(locationId: number) {
  return request<GbpLocationSettings[]>(`/gbp_location_settings?gmb_location_id=eq.${locationId}&select=*`).then((r) => r[0] ?? null)
}

export function saveGbpLocationSettings(s: GbpLocationSettings) {
  return request<void>('/gbp_location_settings?on_conflict=gmb_location_id', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify(s),
  })
}

// "Usar para todas as localizações" (doc 25, §9): aplica idioma e tom de resposta a todos os locais de uma vez,
// sem sobrescrever as outras opções de cada um (upsert em lote, só com os dois campos).
export function applyGbpReplySettingsToAll(locationIds: number[], replyLanguage: string, replyTone: GbpLocationSettings['reply_tone']) {
  return request<void>('/gbp_location_settings?on_conflict=gmb_location_id', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify(locationIds.map((id) => ({ gmb_location_id: id, reply_language: replyLanguage, reply_tone: replyTone }))),
  })
}

export function getGbpScheduledPosts(locationId: number) {
  return request<GbpAction[]>(
    `/gbp_actions?gmb_location_id=eq.${locationId}&action_type=eq.local_post_create&status=in.(pending,running,error)&select=id,gmb_location_id,action_type,target,payload,status,error,created_at,executed_at&order=id.desc&limit=30`,
  )
}

// Posts do Instagram do(s) cliente(s) ligados a esta localização, disponíveis para reaproveitar
// como postagem do Google Meu Negócio (só fotos — o GMN não aceita vídeo em postagens locais).
// Postagens automáticas esperando aprovação (nascem em 'review' por um gatilho no banco).
export function getGbpPostsToReview() {
  return request<GbpPostReview[]>('/v_gbp_auto_posts_review?select=*&order=location_title.asc')
}

export function reviewGbpAutoPost(id: number, approve: boolean, summary: string | null) {
  return request<void>('/rpc/gbp_review_auto_post', {
    method: 'POST',
    body: JSON.stringify({ p_action_id: id, p_approve: approve, p_summary: summary }),
  })
}

// Quantas postagens cada cliente teve no Google Meu Negócio neste mês, vs a meta (usada pela
// postagem automática do Instagram) — visão consolidada de todos os clientes de uma vez.
/** Liga (ou troca) o Instagram de fora da BM que alimenta as postagens automáticas do local. */
export async function setGbpExternalInstagram(locationId: number, input: string) {
  try {
    await request('/rpc/gbp_set_external_instagram', { method: 'POST', body: JSON.stringify({ p_location_id: locationId, p_input: input }) })
  } catch (e) {
    const msg = e instanceof Error ? e.message : ''
    throw new ApiError(/Instagram inválido/.test(msg) ? 'Instagram inválido. Use o @ do perfil ou o link instagram.com/perfil.' : 'Não foi possível salvar. Tente de novo.')
  }
}

/** Remove o Instagram de fora: o local volta a usar o Instagram da BM. */
export function removeGbpExternalInstagram(locationId: number) {
  return request<void>(`/gbp_external_instagram?gmb_location_id=eq.${locationId}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } })
}

export function getGbpPostsThisMonth() {
  return request<GbpPostsMonthRow[]>(
    '/v_gbp_posts_month_by_location?select=*&order=client_name.asc',
  )
}

export function getGbpInstagramImportCandidates(locationId: number) {
  return request<GbpInstagramImportCandidate[]>('/rpc/gbp_instagram_import_candidates', {
    method: 'POST',
    body: JSON.stringify({ p_location_id: locationId }),
  })
}

export function getAgencyServices() {
  return request<AgencyService[]>('/agency_services?select=id,title,price,description,active&order=title.asc')
}

export function saveAgencyService(s: { title: string; price: number; description: string | null; active: boolean }) {
  return request<void>('/agency_services', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(s) })
}

export function setAgencyServiceActive(id: number, active: boolean) {
  return request<void>(`/agency_services?id=eq.${id}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ active }) })
}

export function getAgencyProposals() {
  return request<AgencyProposal[]>('/agency_proposals?select=*&order=created_at.desc&limit=100')
}

export function saveAgencyProposal(p: Omit<AgencyProposal, 'id' | 'created_at'>) {
  return request<void>('/agency_proposals', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(p) })
}

export function getGbpPostsSince(locationId: number, sinceIso: string) {
  return request<{ create_time: string | null }[]>(
    `/gmb_local_posts?gmb_location_id=eq.${locationId}&create_time=gte.${encodeURIComponent(sinceIso)}&select=create_time`,
  )
}

export function getGbpMediaCounts(locationId: number) {
  return request<{ category: string; media_format: string | null }[]>(`/gmb_media?gmb_location_id=eq.${locationId}&select=category,media_format`)
}

export interface GbpChecklistItemRow {
  gmb_location_id: number
  key: string
  name: string
  level: 'bom' | 'razoavel' | 'fraco' | 'nd'
  value: string | null
  recommendation: string | null
  score: number
}

export interface GbpChecklistLocationRow {
  id: number
  title: string
  primary_category: string | null
  additional_categories: unknown
}

export function getGbpChecklistItems() {
  return request<GbpChecklistItemRow[]>('/v_gmb_analysis_items?select=gmb_location_id,key,name,level,value,recommendation,score')
}

export function getGbpChecklistLocations() {
  return request<GbpChecklistLocationRow[]>(
    '/gmb_locations?is_active=eq.true&is_managed=eq.true&select=id,title,primary_category,additional_categories&order=title.asc',
  )
}

export interface GbpPostFull {
  create_time: string | null
  topic_type: string | null
  summary: string | null
  media_url: string | null
  cta_type: string | null
}

export function getGbpPostsFull(locationId: number) {
  return request<GbpPostFull[]>(
    `/gmb_local_posts?gmb_location_id=eq.${locationId}&select=create_time,topic_type,summary,media_url,cta_type&order=create_time.desc&limit=500`,
  )
}

export function getGbpPostsSinceAll(sinceIso: string) {
  return request<{ gmb_location_id: number }[]>(`/gmb_local_posts?create_time=gte.${encodeURIComponent(sinceIso)}&select=gmb_location_id`)
}

export interface GbpClientGeoRow {
  id: number
  title: string
  locality: string | null
  latitude: number | null
  longitude: number | null
  place_id: string | null
  primary_category: string | null
}

export function getGbpClientGeo() {
  return request<GbpClientGeoRow[]>('/gmb_locations?is_active=eq.true&is_managed=eq.true&select=id,title,locality,latitude,longitude,place_id,primary_category&order=title.asc')
}

// Proteção do perfil: liga o acompanhamento de alterações feitas no Google para este local.
export function saveGbpProfileProtection(locationId: number, enabled: boolean) {
  return request<void>('/gbp_location_settings?on_conflict=gmb_location_id', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({ gmb_location_id: locationId, profile_protection: enabled }),
  })
}

// Opções por local (reanálise automática, etc.). Salva só o campo informado.
export function saveGbpLocationSetting(
  locationId: number,
  field: 'auto_reindex' | 'profile_protection' | 'periodic_report' | 'included_in_management' | 'instagram_auto_post' | 'instagram_auto_post_target',
  value: boolean | number,
) {
  return request<void>('/gbp_location_settings?on_conflict=gmb_location_id', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({ gmb_location_id: locationId, [field]: value }),
  })
}

export interface GbpCategoryRow {
  gcid: string
  display_name: string
}

// Catálogo oficial de categorias do Google (sincronizado com a sincronização de locais).
export function getGbpCategoryCatalog(search: string) {
  const term = search.trim()
  const filter = term ? `&display_name=ilike.*${encodeURIComponent(term)}*` : ''
  return request<GbpCategoryRow[]>(`/gbp_category_catalog?select=gcid,display_name${filter}&order=display_name.asc&limit=60`)
}

export interface GbpTrendJob {
  id: number
  keywords: string[]
  location_name: string
  status: 'pending' | 'running' | 'done' | 'error'
  result: { keywords: string[]; averages: { keyword: string; average: number | null }[] } | null
  cost_usd: number
  error: string | null
  requested_at: string
}

export function getGbpTrendJobs() {
  return request<GbpTrendJob[]>('/gbp_trend_jobs?select=id,keywords,location_name,status,result,cost_usd,error,requested_at&order=id.desc&limit=20')
}

export function createGbpTrendJob(keywords: string[]) {
  return request<void>('/gbp_trend_jobs', {
    method: 'POST',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({ keywords, location_name: 'Brazil' }),
  })
}

export interface GbpInsightNote {
  id: number
  gmb_location_id: number
  period_start: string
  period_end: string
  note: string
  created_at: string
}

export function getGbpInsightNotes(locationId: number) {
  return request<GbpInsightNote[]>(`/gbp_insight_notes?gmb_location_id=eq.${locationId}&select=*&order=created_at.desc&limit=50`)
}

export function createGbpInsightNote(locationId: number, periodStart: string, periodEnd: string, note: string) {
  return request<void>('/gbp_insight_notes', {
    method: 'POST',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({ gmb_location_id: locationId, period_start: periodStart, period_end: periodEnd, note }),
  })
}

export function deleteGbpInsightNote(id: number) {
  return request<void>(`/gbp_insight_notes?id=eq.${id}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } })
}

// Apaga uma análise do GBP Check (itens primeiro, depois a análise).
export async function deleteGbpHealthCheck(healthCheckId: number) {
  await request<void>(`/gbp_health_check_items?health_check_id=eq.${healthCheckId}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } })
  return request<void>(`/gbp_health_checks?id=eq.${healthCheckId}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } })
}

export interface GbpImageJob {
  id: number
  prompt: string
  status: 'pending' | 'running' | 'done' | 'error'
  result_url: string | null
  error: string | null
  requested_at: string
}

// Artes geradas com IA. O teto mensal de gasto é aplicado pelo workflow do n8n.
export function getGbpImageJobs(locationId: number) {
  return request<GbpImageJob[]>(`/gbp_image_jobs?gmb_location_id=eq.${locationId}&select=id,prompt,status,result_url,error,requested_at&order=id.desc&limit=12`)
}

export function createGbpImageJob(locationId: number, prompt: string) {
  return request<void>('/gbp_image_jobs', {
    method: 'POST',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({ gmb_location_id: locationId, prompt }),
  })
}

// Registro de gastos com a OpenAI (todas as telas que usam IA).
export function getOpenAiUsage() {
  return request<import('@/lib/ai-usage').UsageRow[]>('/openai_usage?select=created_at,source,model,prompt_tokens,completion_tokens,images,cost_usd&order=created_at.desc&limit=5000')
}

export function getAiSpendSources(): Promise<import('@/lib/ai-usage').UsageSources> {
  const q = '&limit=5000'
  return Promise.all([
    getOpenAiUsage(),
    request<{ at: string; cost_usd: number }[]>(`/gbp_ranking_jobs?select=at:requested_at,cost_usd&cost_usd=gt.0${q}`),
    request<{ at: string; cost_usd: number }[]>(`/gbp_trend_jobs?select=at:requested_at,cost_usd&cost_usd=gt.0${q}`),
    request<{ at: string; cost_usd: number }[]>(`/gbp_image_jobs?select=at:requested_at,cost_usd&cost_usd=gt.0${q}`),
    request<{ at: string; cost_usd: number }[]>(`/gbp_place_photos?select=at:fetched_at,cost_usd${q}`),
    request<{ created_at: string }[]>(`/gbp_pre_analysis?select=created_at${q}`),
    request<{ created_at: string; source: string; cost_usd: number }[]>(`/paid_api_usage?select=created_at,source,cost_usd${q}`),
  ]).then(([openai, ranking, trends, images, photos, preAnalyses, live]) => ({
    openai,
    ranking,
    trends,
    images,
    photos,
    preAnalyses,
    live,
  }))
}

export interface LocalRankingAnalysisRow {
  id: number
  place_id: string
  place_name: string
  place_address: string | null
  center_lat: number
  center_lng: number
  keyword: string
  radius_m: number
  grid_size: number
  active_points: number
  provider: string
  status: string
  cost_units: number
  summary: unknown
  error: string | null
  created_at: string
  finished_at: string | null
  auto_monthly: boolean
  last_auto_run: string | null
  schedule_id: number | null
}

export function setLocalRankingAutoMonthly(id: number, autoMonthly: boolean) {
  return request<void>(`/ranking_analyses?id=eq.${id}`, {
    method: 'PATCH',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({ auto_monthly: autoMonthly }),
  })
}

export interface LocalRankingPointRow {
  id: number
  analysis_id: number
  ordem: number
  lat: number
  lng: number
  ativo: boolean
  personalizado: boolean
  target_position: number | null
}

export interface LocalRankingResultRow {
  id: number
  point_id: number
  posicao: number
  place_id: string
  nome: string
  endereco: string | null
  nota: number | null
  avaliacoes: number | null
  verificado: boolean
  lat: number
  lng: number
}

export interface LocalRankingCompetitorRow {
  analysis_id: number
  place_id: string
  nome: string
  endereco: string | null
  nota: number | null
  avaliacoes: number | null
  verificado: boolean
  pontos_encontrados: number
  arp: number | null
  atrp: number | null
  solv: number
  ranking_geral: number
  is_cliente: boolean
}

const RANKING_CHUNK = 500

export async function saveLocalRankingAnalysis(rows: AnalysisRows): Promise<number> {
  const [analysis] = await request<LocalRankingAnalysisRow[]>('/ranking_analyses?select=id', {
    method: 'POST',
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify(rows.analysis),
  })
  const analysisId = analysis.id

  const pointIdByOrdem = new Map<number, number>()
  const pointPayload = rows.points.map((p) => ({ ...p, analysis_id: analysisId }))
  for (let i = 0; i < pointPayload.length; i += RANKING_CHUNK) {
    const saved = await request<LocalRankingPointRow[]>('/ranking_points?select=id,ordem', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify(pointPayload.slice(i, i + RANKING_CHUNK)),
    })
    for (const p of saved) pointIdByOrdem.set(p.ordem, p.id)
  }

  const resultPayload = rows.results.map(({ ordem, ...r }) => ({ ...r, point_id: pointIdByOrdem.get(ordem) }))
  for (let i = 0; i < resultPayload.length; i += RANKING_CHUNK) {
    await request('/ranking_point_results', {
      method: 'POST',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify(resultPayload.slice(i, i + RANKING_CHUNK)),
    })
  }

  const competitorPayload = rows.competitors.map((c) => ({ ...c, analysis_id: analysisId }))
  if (competitorPayload.length > 0) {
    await request('/ranking_competitor_stats', {
      method: 'POST',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify(competitorPayload),
    })
  }
  return analysisId
}

export function getLocalRankingAnalyses() {
  return request<LocalRankingAnalysisRow[]>(
    '/ranking_analyses?select=id,place_name,place_address,keyword,radius_m,grid_size,active_points,provider,status,cost_units,summary,created_at,schedule_id&order=created_at.desc&limit=100',
  )
}

export async function getLocalRankingAnalysis(id: number) {
  const [analysis, points, results, competitors] = await Promise.all([
    request<LocalRankingAnalysisRow[]>(`/ranking_analyses?id=eq.${id}&select=*`),
    request<LocalRankingPointRow[]>(`/ranking_points?analysis_id=eq.${id}&select=*&order=ordem.asc&limit=1000`),
    request<LocalRankingResultRow[]>(
      `/ranking_point_results?select=*,point:ranking_points!inner(analysis_id,ordem)&point.analysis_id=eq.${id}&limit=10000`,
    ),
    request<LocalRankingCompetitorRow[]>(`/ranking_competitor_stats?analysis_id=eq.${id}&select=*&order=ranking_geral.asc`),
  ])
  return { analysis: analysis[0] ?? null, points, results, competitors }
}

export function deleteLocalRankingAnalysis(id: number) {
  return request<void>(`/ranking_analyses?id=eq.${id}`, { method: 'DELETE' })
}

export type RankingScheduleFrequency = 'once' | 'daily' | 'weekly' | 'biweekly' | 'monthly'

export interface RankingSchedulePoint {
  ordem: number
  lat: number
  lng: number
  ativo: boolean
  personalizado: boolean
}

export interface RankingScheduleRow {
  id: number
  source_analysis_id: number | null
  gmb_location_id: number | null
  place_id: string
  place_name: string
  place_address: string | null
  center_lat: number
  center_lng: number
  keyword: string
  radius_m: number
  grid_size: number
  points_json: RankingSchedulePoint[]
  frequency: RankingScheduleFrequency
  business_hours_only: boolean
  regular_hours: unknown
  timezone: string
  next_run: string
  last_run_at: string | null
  active: boolean
  created_at: string
}

export function createRankingSchedule(input: {
  source_analysis_id: number
  gmb_location_id: number | null
  place_id: string
  place_name: string
  place_address: string | null
  center_lat: number
  center_lng: number
  keyword: string
  radius_m: number
  grid_size: number
  points_json: RankingSchedulePoint[]
  frequency: RankingScheduleFrequency
  business_hours_only: boolean
  regular_hours: unknown
  next_run: string
}) {
  return request<void>('/ranking_schedules', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(input) })
}

export function getRankingSchedules() {
  return request<RankingScheduleRow[]>('/ranking_schedules?select=*&order=created_at.desc&limit=200')
}

export function setRankingScheduleActive(id: number, active: boolean) {
  return request<void>(`/ranking_schedules?id=eq.${id}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ active }) })
}

export function updateRankingSchedule(id: number, patch: { frequency?: RankingScheduleFrequency; next_run?: string; active?: boolean }) {
  return request<void>(`/ranking_schedules?id=eq.${id}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(patch) })
}

export function deleteRankingSchedule(id: number) {
  return request<void>(`/ranking_schedules?id=eq.${id}`, { method: 'DELETE' })
}

const GBP_REPUTATION_START_URL = 'https://nnwb.example.com/webhook/gbpReputationStart01/webhook/gbp-reputation-start'

export interface ReputationAnalysisRow {
  id: number
  gmb_location_id: number
  period_days: number | null
  status: 'pending' | 'processing' | 'done' | 'error' | string
  result: ReputationResult | null
  error: string | null
  review_count: number | null
  created_at: string
  finished_at: string | null
}

export interface ReputationResult {
  score: number
  status: string
  status_message: string
  strengths: string[]
  vulnerabilities: string[]
  sentiment: Record<'positive' | 'neutral' | 'negative', { summary: string; themes: { name: string; mentions: number; quotes: string[] }[]; emotions: string[] }>
  risks: { issue: string; risk: string; frequency: string; quotes: string[]; action: string }[]
  products_mentioned: { name: string; attributes: string[] }[]
  opportunities: { title: string; benefit: string }[]
  context_analysis: string
}

export type ReputationStartResponse =
  | { id: number; status: 'pending' }
  | { status: 'insufficient'; count: number; required: number }

export async function requestReputationStart(locationId: number, periodDays: number | null): Promise<ReputationStartResponse> {
  const token = getToken()
  const res = await fetch(GBP_REPUTATION_START_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({ locationId, periodDays }),
  })
  if (!res.ok) throw new ApiError(`${res.status} ao iniciar a análise de reputação`)
  return res.json() as Promise<ReputationStartResponse>
}

export function getReputationAnalyses(locationId: number) {
  return request<ReputationAnalysisRow[]>(`/reputation_analyses?gmb_location_id=eq.${locationId}&select=*&order=id.desc&limit=5`)
}

export interface GbpAdvancedPublicReport {
  locked: boolean
  showData?: boolean
  location: { title: string; locality: string | null; administrative_area: string | null; primary_category: string | null; address_lines: string | null }
  expiresAt: string
  agency: { agency_name: string | null; phone: string | null; website: string | null; email: string | null; address: string | null; logo_url: string | null } | null
  comments: { module: string; section: string; body: string; author: string | null; createdAt: string }[]
  health: { score: number; band: string; createdAt: string; items: { key: string; name: string; why: string | null; status: 0 | 50 | 100; message: string | null; action: string | null; current_value?: string | null; recommended_value?: string | null }[] } | null
  reviews: GbpReviewFull[]
  metrics: unknown[]
  media: { media_format: string | null; create_time: string | null; is_customer: boolean | null; category: string | null; thumbnail_url?: string | null }[]
  posts: GbpPostFull[]
  keywords: GbpSearchKeywordRow[]
  reputation: ReputationResult | null
}

/** `until` fecha o período (relatório mensal: do dia 1 ao último dia do mês). */
export async function getGbpAdvancedPublicReport(token: string, since: string, code: string | null, until: string | null = null): Promise<GbpAdvancedPublicReport | null> {
  const res = await fetch(`${BASE}/rpc/gbp_public_advanced_report`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_token: token, p_since: since, p_code: code, p_until: until }),
  })
  if (!res.ok) return null
  const text = await res.text()
  return text && text !== 'null' ? (JSON.parse(text) as GbpAdvancedPublicReport) : null
}

export async function downloadGbpAdvancedPdf(locationId: number, fileName: string) {
  const code = randomAccessCode()
  const share = await createReportShare(locationId, { days: 1, code, showData: true })
  const res = await fetch(`/gbp-pdf/pdf-avancado?token=${encodeURIComponent(share.token)}&code=${encodeURIComponent(code)}`)
  if (!res.ok) throw new ApiError(`${res.status} ao gerar o PDF`)
  const blob = await res.blob()
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = fileName
  a.click()
  URL.revokeObjectURL(a.href)
  await revokeReportShare(share.id)
}

export interface ReportSettings {
  agency_name: string | null
  phone: string | null
  website: string | null
  email: string | null
  address: string | null
  logo_url: string | null
  include_cover: boolean
}

export function getReportSettings() {
  return request<ReportSettings[]>('/report_settings?id=eq.1&select=agency_name,phone,website,email,address,logo_url,include_cover').then((rows) => rows[0])
}

export function saveReportSettings(patch: ReportSettings) {
  return request<void>('/report_settings?id=eq.1', { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(patch) })
}

// ---------------------------------------------------------------- Central de notificações (doc 25, §17)
export type NotificationType = 'action' | 'news' | 'maintenance'

export interface NotificationRow {
  id: number
  type: NotificationType
  title: string
  body: string | null
  gmb_location_id: number | null
  link: string | null
  read_at: string | null
  created_at: string
}

export function getNotifications(limit = 50) {
  return request<NotificationRow[]>(`/notifications?select=*&order=created_at.desc&limit=${limit}`)
}

export function markNotificationRead(id: number, read: boolean) {
  return request<void>(`/notifications?id=eq.${id}`, {
    method: 'PATCH',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({ read_at: read ? new Date().toISOString() : null }),
  })
}

export function markAllNotificationsRead(ids: number[]) {
  if (ids.length === 0) return Promise.resolve()
  return request<void>(`/notifications?id=in.(${ids.join(',')})`, {
    method: 'PATCH',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({ read_at: new Date().toISOString() }),
  })
}

export interface ReportComment {
  id: number
  gmb_location_id: number
  module: string
  section: string
  body: string
  author: string | null
  created_at: string
}

export function getReportComments(locationId: number) {
  return request<ReportComment[]>(`/report_comments?gmb_location_id=eq.${locationId}&select=*&order=created_at.asc`)
}

export function createReportComment(c: Pick<ReportComment, 'gmb_location_id' | 'module' | 'section' | 'body' | 'author'>) {
  return request<void>('/report_comments', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(c) })
}

export function deleteReportComment(id: number) {
  return request<void>(`/report_comments?id=eq.${id}`, { method: 'DELETE' })
}

export interface ReportShare {
  id: number
  gmb_location_id: number
  token: string
  access_code: string | null
  show_data: boolean
  expires_at: string
  revoked_at: string | null
  created_at: string
}

export function createReportShare(locationId: number, opts: { days: number; code: string | null; showData: boolean }) {
  return request<{ id: number; token: string; expires_at: string }>('/rpc/gbp_create_report_share', {
    method: 'POST',
    body: JSON.stringify({ p_location_id: locationId, p_days: opts.days, p_code: opts.code, p_show_data: opts.showData }),
  })
}

export function getReportShares(locationId: number) {
  return request<ReportShare[]>(`/report_shares?gmb_location_id=eq.${locationId}&select=*&order=created_at.desc&limit=20`)
}

export function revokeReportShare(id: number) {
  return request<void>(`/report_shares?id=eq.${id}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ revoked_at: new Date().toISOString() }) })
}

export function randomAccessCode(length = 8) {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const bytes = crypto.getRandomValues(new Uint8Array(length))
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('')
}

export interface ReportGroup {
  id: number
  name: string
  location_ids: number[]
  created_at: string
  updated_at: string
}

export function getReportGroups() {
  return request<ReportGroup[]>('/report_groups?select=*&order=name.asc')
}

export function saveReportGroup(group: { id?: number; name: string; location_ids: number[] }) {
  const body = JSON.stringify({ name: group.name, location_ids: group.location_ids, updated_at: new Date().toISOString() })
  if (group.id) return request<void>(`/report_groups?id=eq.${group.id}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body })
  return request<void>('/report_groups', { method: 'POST', headers: { Prefer: 'return=minimal' }, body })
}

export function deleteReportGroup(id: number) {
  return request<void>(`/report_groups?id=eq.${id}`, { method: 'DELETE' })
}

export function recordRankingSpend(units: number, usdPerUnit: number) {
  return request<void>('/paid_api_usage', {
    method: 'POST',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({ source: 'DataForSEO - Ranking local', units, cost_usd: Number((units * usdPerUnit).toFixed(4)), estimated: true }),
  })
}

// Consumo de ranking (doc 25, §16): custo real em USD, registrado por recordRankingSpend a cada análise.
export function getRankingPaidUsage(sinceIso: string) {
  return request<{ created_at: string; cost_usd: number }[]>(
    `/paid_api_usage?source=eq.${encodeURIComponent('DataForSEO - Ranking local')}&created_at=gte.${sinceIso}&select=created_at,cost_usd&order=created_at.desc&limit=5000`,
  )
}

export function getPreviousLocalRankingAnalysis(placeId: string, keyword: string, beforeId: number) {
  return request<{ id: number; created_at: string; summary: unknown }[]>(
    `/ranking_analyses?place_id=eq.${encodeURIComponent(placeId)}&keyword=eq.${encodeURIComponent(keyword)}&id=lt.${beforeId}&status=eq.completed&select=id,created_at,summary&order=id.desc&limit=1`,
  ).then((rows) => rows[0] ?? null)
}

export function getRankingPointsForAnalyses(ids: number[]) {
  if (ids.length === 0) return Promise.resolve([] as { analysis_id: number; lat: number; lng: number; ativo: boolean; target_position: number | null }[])
  return request<{ analysis_id: number; lat: number; lng: number; ativo: boolean; target_position: number | null }[]>(
    `/ranking_points?analysis_id=in.(${ids.join(',')})&select=analysis_id,lat,lng,ativo,target_position&limit=20000`,
  )
}

// Coleta compartilhada de concorrentes (doc 22), reaproveitada aqui para o "Mapa de Locais / Mapa de Calor" da Pré-análise (doc 24).
export interface CompetitorScanRow {
  id: number
  status: 'pending' | 'running' | 'done' | 'error'
  item_count: number | null
  error: string | null
  created_at: string
}

export function getLatestCompetitorScan(placeId: string) {
  return request<CompetitorScanRow[]>(
    `/competitor_scans?place_id=eq.${encodeURIComponent(placeId)}&order=created_at.desc&limit=1&select=id,status,item_count,error,created_at`,
  ).then((rows) => rows[0] ?? null)
}

export function getCompetitorScanStatus(id: number) {
  return request<CompetitorScanRow[]>(`/competitor_scans?id=eq.${id}&select=id,status,item_count,error,created_at`).then((rows) => rows[0] ?? null)
}

export interface CompetitorScanItemPin {
  place_id: string
  name: string | null
  latitude: number | null
  longitude: number | null
  is_target: boolean
}

export function getCompetitorScanItems(scanId: number) {
  return request<CompetitorScanItemPin[]>(`/competitor_scan_items?scan_id=eq.${scanId}&select=place_id,name,latitude,longitude,is_target&limit=200`)
}

export interface CompetitorScanItemFull {
  place_id: string
  cid: string | null
  name: string | null
  address: string | null
  latitude: number | null
  longitude: number | null
  primary_category: string | null
  additional_categories: string[]
  rating: number | null
  review_count: number | null
  website: string | null
  phone: string | null
  verified: boolean | null
  photo_count: number | null
  post_count: number | null
  attributes: RawCompetitorAttributes | null
  cover_image: string | null
  logo_image: string | null
  is_target: boolean
  distance_km: number | null
}

export async function getCompetitorScanDetail(scanId: number): Promise<{ scan: CompetitorScanRow; items: CompetitorScanItemFull[] }> {
  const [scan, items] = await Promise.all([
    getCompetitorScanStatus(scanId),
    request<CompetitorScanItemFull[]>(
      `/competitor_scan_items?scan_id=eq.${scanId}&select=place_id,cid,name,address,latitude,longitude,primary_category,additional_categories,rating,review_count,website,phone,verified,photo_count,post_count,attributes,cover_image,logo_image,is_target,distance_km&limit=200`,
    ),
  ])
  return { scan: scan!, items }
}

const GBP_COMPETITOR_SCAN_URL = 'https://nnwb.example.com/webhook/gbp-competitor-scan'

export async function requestCompetitorScan(input: {
  placeId: string
  centerLat: number
  centerLng: number
  primaryCategory: string | null
  targetName: string | null
  gmbLocationId?: number | null
  radiusKm?: number
  force?: boolean
}): Promise<{ id: number; cached: boolean }> {
  const token = getToken()
  const res = await fetch(GBP_COMPETITOR_SCAN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({
      placeId: input.placeId,
      centerLat: input.centerLat,
      centerLng: input.centerLng,
      primaryCategory: input.primaryCategory,
      targetName: input.targetName,
      gmbLocationId: input.gmbLocationId ?? null,
      radiusKm: input.radiusKm ?? 5,
      force: input.force ?? false,
    }),
  })
  if (!res.ok) throw new ApiError(`${res.status} ao analisar concorrentes`)
  return res.json() as Promise<{ id: number; cached: boolean }>
}

// ---------------------------------------------------------------- Busca de negócios (doc 25, §5-6: Explorar Negócios e Buscar Leads)
export interface BusinessExplorationRow {
  id: number
  keyword: string
  location_text: string | null
  status: 'pending' | 'running' | 'done' | 'error'
  item_count: number | null
  error: string | null
  created_at: string
}

export interface BusinessExplorationItemRow {
  place_id: string
  cid: string | null
  name: string | null
  address: string | null
  latitude: number | null
  longitude: number | null
  primary_category: string | null
  additional_categories: string[]
  rating: number | null
  review_count: number | null
  website: string | null
  phone: string | null
  verified: boolean | null
  photo_count: number | null
  post_count: number | null
  attributes: Record<string, Record<string, boolean | string>> | null
  cover_image: string | null
  logo_image: string | null
  is_ad: boolean
  raw: { work_time?: { work_hours?: { timetable?: Record<string, { open?: { hour: number; minute: number }; close?: { hour: number; minute: number } }[]> } } } | null
}

export function getBusinessExplorations() {
  return request<BusinessExplorationRow[]>('/business_explorations?select=id,keyword,location_text,status,item_count,error,created_at&order=created_at.desc&limit=50')
}

export function getBusinessExplorationStatus(id: number) {
  return request<BusinessExplorationRow[]>(`/business_explorations?id=eq.${id}&select=id,keyword,location_text,status,item_count,error,created_at`).then((rows) => rows[0] ?? null)
}

export function getBusinessExplorationItems(explorationId: number) {
  return request<BusinessExplorationItemRow[]>(
    `/business_exploration_items?exploration_id=eq.${explorationId}&select=place_id,cid,name,address,latitude,longitude,primary_category,additional_categories,rating,review_count,website,phone,verified,photo_count,post_count,attributes,cover_image,logo_image,is_ad,raw&limit=200`,
  )
}

export function deleteBusinessExploration(id: number) {
  return request<void>(`/business_explorations?id=eq.${id}`, { method: 'DELETE' })
}

const GBP_BUSINESS_SEARCH_URL = 'https://nnwb.example.com/webhook/gbp-business-search'

export async function requestBusinessSearch(input: { keyword: string; locationText: string; force?: boolean }): Promise<{ id: number; cached: boolean }> {
  const token = getToken()
  const res = await fetch(GBP_BUSINESS_SEARCH_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({ keyword: input.keyword, locationText: input.locationText, force: input.force ?? false }),
  })
  if (!res.ok) throw new ApiError(`${res.status} ao buscar negócios`)
  return res.json() as Promise<{ id: number; cached: boolean }>
}

// Favoritos e notas por place_id (doc 25, §6: Buscar Leads) — independentes da busca, valem pra qualquer exploração.
export interface BusinessLeadNoteRow {
  place_id: string
  favorite: boolean
  note: string | null
  updated_at: string
}

export function getBusinessLeadNotes(placeIds: string[]) {
  if (placeIds.length === 0) return Promise.resolve([] as BusinessLeadNoteRow[])
  const list = placeIds.map((id) => `"${id}"`).join(',')
  return request<BusinessLeadNoteRow[]>(`/business_lead_notes?place_id=in.(${encodeURIComponent(list)})&select=*`)
}

export function setBusinessLeadFavorite(placeId: string, favorite: boolean) {
  return request<void>('/business_lead_notes?on_conflict=place_id', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({ place_id: placeId, favorite, updated_at: new Date().toISOString() }),
  })
}

export function saveBusinessLeadNote(placeId: string, note: string) {
  return request<void>('/business_lead_notes?on_conflict=place_id', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({ place_id: placeId, note, updated_at: new Date().toISOString() }),
  })
}

// ---------------------------------------------------------------- Funil Sua Agência (leads × CRM × gasto)
export type FunnelLevel = 'campaign' | 'adset' | 'ad'

export interface FunnelReportRow {
  entity_id: number | null
  name: string
  campaign_name: string | null
  adset_name: string | null
  status: string | null
  spend: number
  impressions: number
  link_clicks: number
  video_plays: number // reproduções de 3s
  video_thruplay: number
  video_p100: number
  leads: number
  mql: number
  agendadas: number
  realizadas: number
  vendas: number
  faturamento: number
  mql_agendadas: number // leads MQL que agendaram reunião
}

export interface FunnelLeadRow {
  id: number
  created_at: string | null
  name: string | null
  source: 'form' | 'site'
  faturamento: string | null
  is_mql: boolean | null
  campaign_name: string | null
  adset_name: string | null
  ad_name: string | null
  crm_stage_label: string | null
  agendada: boolean
  realizada: boolean
  venda: boolean
  venda_valor: number | null
  utm_source: string | null
  utm_medium: string | null
  utm_campaign: string | null
  utm_content: string | null
  utm_term: string | null
  identity: string
  mql_manual: boolean
  has_crm: boolean
  manual_stage: string | null // 'Reunião agendada' | 'Reunião realizada' | 'Venda'
  manual_from_page: boolean
  manual_valor: number | null
  excluded: boolean
  venda_at: string | null
}

/** Exclui (true) ou restaura (false) um lead do funil. */
export function setFunnelExcluded(identity: string, excluded: boolean) {
  return request<void>('/rpc/funnel_set_excluded', {
    method: 'POST',
    body: JSON.stringify({ p_identity: identity, p_excluded: excluded }),
  })
}

export type FunnelManualStage = 'agendada' | 'realizada' | 'venda'

/** Marca a etapa à mão (só vale para lead sem negócio no CRM). stage null = remove. */
export function setFunnelStage(identity: string, stage: FunnelManualStage | null, valor: number | null) {
  return request<void>('/rpc/funnel_set_stage', {
    method: 'POST',
    body: JSON.stringify({ p_identity: identity, p_stage: stage, p_valor: valor }),
  })
}

/** Marca MQL à mão (null = volta para a regra automática). */
export function setFunnelMql(identity: string, isMql: boolean | null) {
  return request<void>('/rpc/funnel_set_mql', {
    method: 'POST',
    body: JSON.stringify({ p_identity: identity, p_is_mql: isMql }),
  })
}

export function getFunnelAgenciaReport(level: FunnelLevel, start: string, end: string) {
  return request<FunnelReportRow[]>('/rpc/funnel_agencia_report', {
    method: 'POST',
    body: JSON.stringify({ p_level: level, p_start: start, p_end: end }),
  })
}

export function getFunnelAgenciaLeads(start: string, end: string) {
  return request<FunnelLeadRow[]>('/rpc/funnel_agencia_leads', {
    method: 'POST',
    body: JSON.stringify({ p_start: start, p_end: end }),
  })
}

const GBP_PUBLIC_POSTS_URL = 'https://nnwb.example.com/webhook/gbpPublicPostsCollect01/webhook/gbp-public-posts'

export interface GbpPublicPost {
  date: string | null
  text: string | null
  images: string[]
  author: string | null
  cta: { title: string; url: string | null } | null
  type: string | null
}

export type GbpPublicPostsResponse =
  | { status: 'cached'; collectedAt: string; posts: GbpPublicPost[] }
  | { status: 'fresh'; posts: GbpPublicPost[] }
  | { status: 'pending'; taskId: string | null; message?: string }
  | { status: 'error' | 'unauthorized'; message?: string }

export async function requestGbpPublicPosts(input: { placeId: string; lat: number | null; lng: number | null; depth: 10 | 100; force?: boolean }): Promise<GbpPublicPostsResponse> {
  const token = getToken()
  const res = await fetch(GBP_PUBLIC_POSTS_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(input),
  })
  if (res.status === 401) return { status: 'unauthorized' }
  if (!res.ok) return { status: 'error', message: `${res.status}` }
  return res.json() as Promise<GbpPublicPostsResponse>
}

export async function getGbpLocationIdByPlaceId(placeId: string): Promise<number | null> {
  const rows = await request<{ id: number }[]>(`/gmb_locations?place_id=eq.${encodeURIComponent(placeId)}&select=id&limit=1`)
  return rows[0]?.id ?? null
}

export interface GbpReviewsPublicReport {
  locked: boolean
  hidden?: boolean
  location?: { title: string; locality: string | null; administrative_area: string | null; address_lines: string | null }
  agency?: { agency_name: string | null; phone: string | null; website: string | null; email: string | null; address: string | null; logo_url: string | null } | null
  mode?: 'client' | 'external'
  profileTotal?: number | null
  reviews?: { rating: number | null; text: string | null; date: string | null; reply: boolean; localGuide: boolean | null; images: string[] | null; likes: number | null; reviewer: string | null }[]
}

export async function getGbpReviewsPublicReport(token: string, code: string | null): Promise<GbpReviewsPublicReport | null> {
  const res = await fetch(`${BASE}/rpc/gbp_public_reviews_report`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_token: token, p_code: code }),
  })
  if (!res.ok) return null
  const text = await res.text()
  return text && text !== 'null' ? (JSON.parse(text) as GbpReviewsPublicReport) : null
}

export async function downloadGbpReviewsPdf(locationId: number, fileName: string) {
  const code = randomAccessCode()
  const share = await createReportShare(locationId, { days: 1, code, showData: true })
  const res = await fetch(`/gbp-pdf/pdf-avaliacoes?token=${encodeURIComponent(share.token)}&code=${encodeURIComponent(code)}`)
  if (!res.ok) throw new ApiError(`${res.status} ao gerar o PDF`)
  const blob = await res.blob()
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = fileName
  a.click()
  URL.revokeObjectURL(a.href)
  await revokeReportShare(share.id)
}

export interface GbpInsightsPublicReport {
  locked: boolean
  hidden?: boolean
  location?: { title: string; locality: string | null; administrative_area: string | null }
  agency?: { agency_name: string | null; phone: string | null; website: string | null; email: string | null; address: string | null; logo_url: string | null } | null
  period?: { min_date: string | null; max_date: string | null }
  range?: { from: string | null; to: string | null }
  rows?: GbpDailyMetricRow[]
  comments?: { period_start: string; period_end: string; note: string; created_at: string }[]
}

export async function getGbpInsightsPublicReport(token: string, code: string | null, from: string | null, to: string | null, comments: boolean): Promise<GbpInsightsPublicReport | null> {
  const res = await fetch(`${BASE}/rpc/gbp_public_insights_report`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_token: token, p_code: code, p_from: from, p_to: to, p_comments: comments }),
  })
  if (!res.ok) return null
  const text = await res.text()
  return text && text !== 'null' ? (JSON.parse(text) as GbpInsightsPublicReport) : null
}

export async function downloadGbpInsightsPdf(locationId: number, from: string, to: string, withComments: boolean, fileName: string) {
  const code = randomAccessCode()
  const share = await createReportShare(locationId, { days: 1, code, showData: true })
  const params = new URLSearchParams({ token: share.token, code, from, to })
  if (withComments) params.set('comments', '1')
  const res = await fetch(`/gbp-pdf/pdf-insights?${params.toString()}`)
  if (!res.ok) throw new ApiError(`${res.status} ao gerar o PDF`)
  const blob = await res.blob()
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = fileName
  a.click()
  URL.revokeObjectURL(a.href)
  await revokeReportShare(share.id)
}

