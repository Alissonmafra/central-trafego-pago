import type { AdSituation } from '@/lib/adSituation'
export type AccountStatus = 'red' | 'yellow' | 'green' | 'gray'

export interface AccountHealth {
  ad_account_id: number
  meta_account_id: string
  account_name: string
  currency: string | null
  is_active: boolean
  spend_7d: number
  results_7d: number
  cost_per_result_7d: number | null
  latest_date: string | null
  high_anomalies_3d: number
  /** Por que a conta está nesse status (regra em sql/account_status.sql). */
  status_reasons: string[]
  /** Resultados, gasto e custo só das campanhas de conversa/lead/venda, em 7 dias completos. */
  goal_results_7d: number | null
  goal_spend_7d: number | null
  goal_cost_7d: number | null
  medium_anomalies_3d: number
  status: AccountStatus
  latest_recommendation_date: string | null
  latest_recommendation: string | null
  latest_recommendation_items: string[] | null
  monthly_budget: number | null
  active_campaigns_count: number
  /** Ligados na Meta e dentro do prazo; "rodando" = veiculando agora (sql/ad_counts.sql). */
  campanhas_ativas: number
  campanhas_rodando: number
  conjuntos_ativos: number
  conjuntos_rodando: number
  anuncios_ativos: number
  anuncios_rodando: number
  is_delivering: boolean
  dominant_objective: string | null
  dominant_channel: 'whatsapp' | 'leads' | 'vendas' | null
  paused_budget_adsets_count: number
  /** Se a agência ainda gerencia essa conta — diferente de `is_active` (status da conta na Meta).
   * Contas removidas da gestão continuam vinculadas na BM, só saem da lista de clientes por padrão. */
  is_managed: boolean
  unmanaged_at: string | null
  /** Código bruto de `account_status` retornado pela Meta (1=ativa, 2=desabilitada,
   * 3=fatura em aberto, etc.) — só relevante quando `is_active` é false. */
  account_status: string | null
}

export interface PublicReportCreative {
  adId: number
  name: string
  campaignName: string | null
  objectType: string | null
  thumbnailUrl: string | null
  imageUrl: string | null
  videoId: string | null
  metaAdId: string
  previewUrl: string | null
  channel: 'whatsapp' | 'leads' | 'vendas' | null
  engagement: number
  spend: number
  results: number
  costPerResult: number | null
  reach: number | null
  impressions: number
  frequency: number | null
  cpm: number | null
  clicks: number
  ctr: number | null
  cpc: number | null
  hookRate: number | null
  holdRate: number | null
}

export interface PublicReportVideo {
  thruplay: number
  p25: number
  p50: number
  p75: number
  p95: number
  p100: number
}

export interface PublicReportEntityRow {
  key: number
  name: string
  secondary?: string | null
  spend: number
  impressions: number
  clicks: number
  results: number
  cost_per_result: number | null
  official?: { label: string; value: number; cost: number | null }[] | null
  ctr: number | null
  cpc: number | null
  cpm: number | null
  landingPageViews: number
  linkClicks: number | null
  uniqueLinkClicks: number | null
  effectiveStatus: string | null
  reach: number | null
  frequency: number | null
}

export interface PublicReportMetrics extends PeriodMetrics {
  landing_page_views: number
  cost_per_lpv: number | null
}

// Métricas segmentadas por objetivo real de campanha/conjunto — reaproveita a mesma classificação
// do módulo de Relatórios WhatsApp (tag manual da campanha tem prioridade; senão, olha
// destination_type/optimization_goal de cada conjunto individualmente, já que uma única campanha
// "Engajamento" pode ter conjuntos de mensagem e de lead escondidos dentro).
export type PublicReportChannel = 'leads' | 'whatsapp' | 'vendas' | 'engajamento' | 'outros'

export interface PublicReportChannelGroup {
  spend: number
  impressions: number
  clicks: number
  linkClicks: number
  results: number
  messagingConversations: number
  purchaseValue: number | null
  campaignCount: number
  cpm: number | null
  cpc: number | null
  ctr: number | null
  costPerResult: number | null
  costPerMessage: number | null
  roas: number | null
  avgTicket: number | null
}

export type PublicReportChannelGroups = Partial<Record<PublicReportChannel, PublicReportChannelGroup>>

export interface PublicReportAccount {
  account: AccountHealth
  metrics: PublicReportMetrics
  prevMetrics: PublicReportMetrics
  video: PublicReportVideo
  prevVideo: PublicReportVideo
  trend: { date: string; value: number }[]
  campaignRows: PublicReportEntityRow[]
  adsetRows: PublicReportEntityRow[]
  adRows: PublicReportEntityRow[]
  ads: PublicReportCreative[]
  channelGroups: PublicReportChannelGroups
  prevChannelGroups: PublicReportChannelGroups
}

export interface PublicReportInstagramAccount extends PublicReportInstagram {
  instagramAccountId: number
  username: string | null
}

export interface PublicReport {
  client: { id: number; name: string }
  period: { p_start: string; p_end: string }
  accounts: PublicReportAccount[]
  instagramAccounts: PublicReportInstagramAccount[]
  googleAccounts: PublicGoogleReportAccount[]
  ga4Properties: PublicGa4ReportProperty[]
  gmbLocations: PublicGmbReportLocation[]
}

export interface PublicGa4ReportMetrics {
  sessions: number
  active_users: number
  new_users: number
  engaged_sessions: number
  engagement_rate: number | null
  key_events: number
  total_revenue: number
  screen_page_views: number
  views_per_session: number | null
  event_count: number
}

export interface PublicGa4ReportChannelRow {
  channel: string
  sessions: number
  activeUsers: number
  engagedSessions: number
  keyEvents: number
  revenue: number
}

export interface PublicGa4ReportSourceMediumRow {
  source: string
  medium: string
  sessions: number
  engagedSessions: number
  engagementRate: number | null
  eventCount: number
  keyEvents: number
  activeUsers: number
  revenue: number
}

export interface PublicGa4ReportDeviceRow {
  device: string
  sessions: number
  activeUsers: number
}

export interface PublicGa4ReportLandingPageRow {
  page: string
  sessions: number
  screenPageViews: number
  keyEvents: number
  engagementRate: number | null
}

export interface PublicGa4ReportGeoRow {
  country?: string
  city?: string
  sessions: number
  activeUsers: number
}

export interface PublicGa4ReportDemographicsRow {
  ageBracket: string
  gender: string
  activeUsers: number
  sessions: number
}

export interface PublicGa4ReportProperty {
  account: { id: number; property_name: string; ga_account_name: string | null; currency_code: string | null; time_zone: string | null }
  metrics: PublicGa4ReportMetrics
  prevMetrics: PublicGa4ReportMetrics
  trend: { date: string; sessions: number; keyEvents: number }[]
  byChannel: PublicGa4ReportChannelRow[]
  bySourceMedium: PublicGa4ReportSourceMediumRow[]
  byDevice: PublicGa4ReportDeviceRow[]
  byLandingPage: PublicGa4ReportLandingPageRow[]
  byCountry: PublicGa4ReportGeoRow[]
  byCity: PublicGa4ReportGeoRow[]
  byDemographics: PublicGa4ReportDemographicsRow[]
}

export interface PublicGmbReportMetrics {
  total_views: number
  search_views: number
  maps_views: number
  desktop_views?: number
  mobile_views?: number
  total_actions: number
  website_clicks: number
  call_clicks: number
  direction_requests: number
  bookings: number
  conversations?: number
}

export interface PublicGmbReportLocation {
  location: { id: number; title: string; locality: string | null; administrative_area: string | null; primary_phone: string | null }
  metrics: PublicGmbReportMetrics
  prevMetrics: PublicGmbReportMetrics
  trend: { date: string; searchViews: number; mapsViews: number }[]
  currentRating: number | null
  currentTotalReviews: number
  reviewsThisPeriod: number
  negativeReviewsThisPeriod: number
  avgRatingThisPeriod: number | null
  latestNegativeReview: { reviewerName: string | null; starRating: number; comment: string | null; createTime: string } | null
}

export interface PublicGoogleReportMetrics {
  spend: number
  impressions: number
  clicks: number
  ctr: number | null
  cpc: number | null
  conversions: number
  conversions_value: number
  cost_per_conversion: number | null
}

export interface PublicGoogleReportRow {
  [key: string]: string | number | null
}

export interface PublicGoogleReportDiagnosis {
  campaign: string
  headline: string
  explanation: string
}

export interface PublicGoogleReportAccount {
  account: { id: number; name: string; customerId: string; currency: string | null; status: string | null }
  metrics: PublicGoogleReportMetrics
  prevMetrics: PublicGoogleReportMetrics
  trend: { date: string; spend: number; conversions: number }[]
  campaignRows: PublicGoogleReportRow[]
  adGroupRows: PublicGoogleReportRow[]
  keywordRows: PublicGoogleReportRow[]
  searchTermRows: PublicGoogleReportRow[]
  adRows: PublicGoogleReportRow[]
  deviceRows: PublicGoogleReportRow[]
  ageRows: PublicGoogleReportRow[]
  genderRows: PublicGoogleReportRow[]
  locationRows: PublicGoogleReportRow[]
  videoRows: PublicGoogleReportRow[]
  productRows: PublicGoogleReportRow[]
  diagnosis: PublicGoogleReportDiagnosis[]
}

export interface PublicReportInstagramMetrics {
  reach: number
  profile_views: number
  likes: number
  comments: number
  shares: number
  saves: number
  follower_count?: number | null
}

export interface PublicReportPost {
  id: string
  caption: string | null
  mediaType: string | null
  thumbnailUrl: string | null
  permalink: string | null
  postedAt: string
  views: number
  reach: number
  likes: number
  comments: number
  saved: number
  shares: number
  totalInteractions: number
}

export interface PublicReportStory {
  id: string
  snapshotDate: string
  mediaType: string | null
  mediaUrl: string | null
  postedAt: string | null
  views: number
  reach: number
  replies: number
  navigation: number
  profileVisits: number
  shares: number
  totalInteractions: number
}

export interface PublicReportInstagram {
  current: PublicReportInstagramMetrics
  previous: PublicReportInstagramMetrics
  demographics: { age: string; gender: string; value: number }[]
  posts: PublicReportPost[]
  stories: PublicReportStory[]
  bestDay: { dow: number; value: number }[]
  bestHour: { hour: number; value: number }[]
}

export interface FacebookPage {
  id: string
  name: string
}

export interface ReportClientAdAccountLink {
  id: number
  ad_account_id: number
  ad_accounts: { name: string } | null
}

export interface ReportClientGoogleAccountLink {
  id: number
  google_ads_account_id: number
  google_ads_accounts: { name: string } | null
}

export interface InstagramAccountOption {
  id: number
  username: string | null
}

export type SocialContentType = 'feed' | 'reels' | 'stories'
export type SocialContentStatus = 'publicado' | 'atrasado' | 'pendente'

export interface SocialActivityRow {
  source: 'post' | 'story'
  record_id: number
  instagram_account_id: number
  username: string | null
  content_type: SocialContentType
  posted_at: string
  permalink: string | null
  thumbnail_url: string | null
  posted_by_team: boolean | null
  total_interactions: number | null
}

export interface SocialContentPlanRow {
  id: number
  instagram_account_id: number
  username: string | null
  planned_date: string
  content_type: SocialContentType
  notes: string | null
  status: SocialContentStatus
  matched_permalink: string | null
  matched_thumbnail_url: string | null
  matched_posted_at: string | null
}

export interface ReportClientInstagramLink {
  id: number
  facebook_page_id: string
  facebook_page_name: string | null
  instagram_account_id: number | null
  instagram_accounts: { username: string | null } | null
}

export type SocialPostNetwork = 'instagram' | 'facebook'
export type SocialPostMediaType = 'image' | 'video'
export type SocialPostStatus = 'pending' | 'running' | 'done' | 'error' | 'delete_requested' | 'deleting' | 'deleted'

export interface SocialPostAction {
  id: number
  report_client_id: number
  client_name: string
  network: SocialPostNetwork
  content_type: SocialContentType
  caption: string | null
  media_url: string
  media_type: SocialPostMediaType
  status: SocialPostStatus
  meta_media_id: string | null
  permalink: string | null
  error: string | null
  employee_id: number | null
  employee_name: string | null
  created_at: string
  executed_at: string | null
  instagram_username: string | null
  facebook_page_name: string | null
  scheduled_at: string | null
  display_at: string
  delete_error: string | null
  deleted_at: string | null
  cover_url: string | null
  cover_error: string | null
}

export interface SocialPostCount {
  employee_id: number | null
  report_client_id: number
  network: SocialPostNetwork
  content_type: SocialContentType
  total: number
  total_done: number
  last_posted_at: string | null
}

export interface ReportClientGa4PropertyLink {
  id: number
  ga4_property_id: number
  ga4_properties: { property_name: string } | null
}

export interface ReportClientGmbLocationLink {
  id: number
  gmb_location_id: number
  gmb_locations: { title: string } | null
}

export interface ReportClient {
  id: number
  name: string
  report_token: string | null
  is_active: boolean
  report_client_ad_accounts: ReportClientAdAccountLink[]
  report_client_instagram: ReportClientInstagramLink[]
  report_client_google_accounts: ReportClientGoogleAccountLink[]
  report_client_ga4_properties: ReportClientGa4PropertyLink[]
  report_client_gmb_locations: ReportClientGmbLocationLink[]
}

// ============================================================
// Módulo "Relatórios WhatsApp" (Fase 1 — Meta Ads)
// ============================================================
export interface EvolutionInstance {
  instance_name: string
  connection_status: string | null // open | close | connecting
  owner_jid: string | null
  profile_name: string | null
  picture_url: string | null
  last_synced_at: string
}

export interface EvolutionGroup {
  id: number
  instance_name: string
  remote_group_id: string
  group_name: string
  participant_count: number | null
  picture_url: string | null
  last_synced_at: string
  is_available: boolean
}

export type WhatsAppReportFrequency = 'manual' | 'daily' | 'weekly'
export type WhatsAppReportDestinationType = 'individual' | 'group'
export type WhatsAppReportFormat = 'resumido' | 'completo'

export interface WhatsAppReportAutomation {
  id: number
  report_client_id: number
  platform: 'meta_ads' | 'google_ads' | 'ga4'
  ad_account_ids: number[]
  evolution_instance_name: string
  destination_type: WhatsAppReportDestinationType
  destination_id: string
  destination_name: string
  frequency: WhatsAppReportFrequency
  weekday: number | null
  send_time: string
  timezone: string
  report_format: WhatsAppReportFormat
  include_ai_analysis: boolean
  compare_previous_period: boolean
  include_campaigns: boolean
  include_adsets: boolean
  is_active: boolean
  last_run_at: string | null
  next_run_at: string | null
  created_at: string
  updated_at: string
  report_clients?: { name: string } | null
}

export type WhatsAppDeliveryStatus = 'pending' | 'sent' | 'failed' | 'cancelled'

export interface WhatsAppReportDelivery {
  id: number
  automation_id: number | null
  report_client_id: number
  period_start: string
  period_end: string
  destination_type: string
  destination_id: string
  destination_name: string | null
  is_test: boolean
  message_content: string | null
  status: WhatsAppDeliveryStatus
  attempt_count: number
  provider_message_id: string | null
  error_code: string | null
  error_message: string | null
  sent_at: string | null
  created_at: string
  report_clients?: { name: string } | null
}

export interface CampaignDailyRow {
  ad_account_id: number
  account_name: string
  campaign_id: number
  meta_campaign_id: string
  campaign_name: string
  date: string
  spend: number
  impressions: number
  clicks: number
  ctr: number | null
  cpc: number | null
  cpm: number | null
  reach: number | null
  frequency: number | null
  results: number | null
  cost_per_result: number | null
  objective: string | null
  campaign_status: string | null
  landing_page_views: number | null
  add_to_cart: number | null
  initiate_checkout: number | null
  optimization_goal: string | null
  destination_type: string | null
  link_clicks: number | null
  unique_link_clicks: number | null
  purchase_value: number | null
  messaging_conversations: number | null
  daily_budget: number | null
  lifetime_budget: number | null
  start_time: string | null
  stop_time: string | null
  engagement: number | null
  tag: CampaignTag
  video_plays: number | null
  video_thruplay: number | null
}

export interface PeriodMetrics {
  spend: number
  impressions: number
  clicks: number
  results: number
  ctr: number | null
  cpc: number | null
  cpm: number | null
  cost_per_result: number | null
  reach: number | null
  frequency: number | null
  active_campaigns: number
}

export interface AgeGenderRow {
  campaign_id: number
  campaign_name: string
  age: string
  gender: string
  spend: number
  impressions: number
  clicks: number
  results: number
  cost_per_result: number | null
  engagement: number
}

export interface AccountFollowerGrowthProfile {
  instagram_account_id: number
  username: string | null
  follower_start: number | null
  follower_end: number | null
  /** Pode ser negativo (perdeu mais seguidores do que ganhou no período) — nunca escondido. */
  follower_gain: number | null
}

/** Seguidores ganhos por perfil de Instagram vinculado à conta, no período — aproximação por
 * conta/perfil, não atribuível a uma campanha específica (ver account_follower_growth no banco). */
export interface AccountFollowerGrowth {
  profiles: AccountFollowerGrowthProfile[]
  total_follower_gain: number | null
  engagement_spend: number
  cost_per_follower: number | null
}

export interface PlatformPositionRow {
  campaign_id: number
  campaign_name: string
  publisher_platform: string
  platform_position: string
  spend: number
  impressions: number
  clicks: number
  results: number
  cost_per_result: number | null
  engagement: number
}

export interface AccountPeriodMetric {
  ad_account_id: number
  spend: number
  results: number
  cost_per_result: number | null
}

export interface AgencyPeriodMetrics {
  spend: number
  impressions: number
  clicks: number
  results: number
  cost_per_result: number | null
}

/** Alcance/cliques únicos agregados direto da Meta pro intervalo exato — nunca reconstruídos
 * somando linhas diárias (ver getCampaignReachCache em lib/api.ts). */
export interface MetaPeriodReachRow {
  entity_type: 'account' | 'campaign' | 'adset' | 'ad'
  entity_id: number
  date_start: string
  date_end: string
  reach: number | null
  unique_link_clicks: number | null
}

export type CampaignTag = 'captura_leads' | 'leads_whatsapp' | 'distribuicao_conteudo' | 'ecommerce' | null

export interface CampaignPeriodSummary {
  ad_account_id: number
  account_name: string
  currency: string | null
  campaign_id: number
  campaign_name: string
  tag: CampaignTag
  latest_date: string | null
  spend: number
  results: number
  impressions: number
  clicks: number
  cost_per_result: number | null
  /** Nome do resultado conforme o objetivo (Conversas iniciadas, Leads, Compras…). */
  result_label: string | null
  /** Outros tipos de resultado, quando a campanha tem conjuntos com objetivos diferentes. */
  other_results: { label: string; results: number; cost: number | null }[] | null
  /** 'meta' = campo oficial do Gerenciador; 'estimado' = cálculo próprio quando a Meta não devolve. */
  result_source: 'meta' | 'estimado'
  situacao: AdSituation | null
  conjuntos_ativos: number
  conjuntos_total: number
  anuncios_ativos: number
  /** Orçamento em reais: o da campanha (CBO) ou a soma dos conjuntos ligados. */
  daily_budget: number | null
  lifetime_budget: number | null
  budget_level: 'campanha' | 'conjuntos' | null
  budget_end: string | null
}

/** Conjunto de anúncios no período (só contas em gestão). Orçamentos em reais. */
export interface AdsetPeriodSummary {
  adset_id: number
  meta_adset_id: string
  adset_name: string
  campaign_id: number | null
  campaign_name: string | null
  tag: CampaignTag
  ad_account_id: number
  meta_account_id: string
  account_name: string
  currency: string | null
  situacao: AdSituation
  ultimo_gasto: string | null
  daily_budget: number | null
  lifetime_budget: number | null
  end_time: string | null
  spend: number
  results: number
  cost_per_result: number | null
  result_label: string | null
  other_results: { label: string; results: number; cost: number | null }[] | null
  result_source: 'meta' | 'estimado'
  impressions: number
  link_clicks: number
  ctr: number | null
  cpm: number | null
  anuncios_ativos: number
  anuncios_total: number
}

export interface CampaignSummary {
  ad_account_id: number
  account_name: string
  currency: string | null
  campaign_id: number
  campaign_name: string
  latest_date: string | null
  spend_7d: number | null
  results_7d: number | null
  impressions_7d: number | null
  clicks_7d: number | null
}

export interface AdsetDailyRow {
  ad_account_id: number
  account_name: string
  currency: string | null
  campaign_id: number | null
  campaign_name: string | null
  adset_id: number
  meta_adset_id: string
  adset_name: string
  status: string | null
  effective_status: string | null
  daily_budget: number | null
  lifetime_budget: number | null
  date: string
  spend: number
  impressions: number
  clicks: number
  ctr: number | null
  cpc: number | null
  reach: number | null
  frequency: number | null
  results: number | null
  cost_per_result: number | null
  landing_page_views: number | null
  add_to_cart: number | null
  initiate_checkout: number | null
  optimization_goal: string | null
  destination_type: string | null
  start_time: string | null
  end_time: string | null
  link_clicks: number | null
  unique_link_clicks: number | null
  purchase_value: number | null
  messaging_conversations: number | null
  engagement: number | null
  tag: CampaignTag
  video_plays: number | null
  video_thruplay: number | null
}

export interface AdDailyRow {
  ad_account_id: number
  account_name: string
  currency: string | null
  campaign_id: number | null
  campaign_name: string | null
  adset_id: number | null
  adset_name: string | null
  ad_id: number
  meta_ad_id: string
  ad_name: string
  status: string | null
  effective_status: string | null
  date: string
  spend: number
  impressions: number
  clicks: number
  ctr: number | null
  cpc: number | null
  reach: number | null
  frequency: number | null
  results: number | null
  cost_per_result: number | null
  landing_page_views: number | null
  add_to_cart: number | null
  initiate_checkout: number | null
  optimization_goal: string | null
  destination_type: string | null
  link_clicks: number | null
  unique_link_clicks: number | null
  purchase_value: number | null
  messaging_conversations: number | null
  engagement: number | null
  tag: CampaignTag
  video_plays: number | null
  video_thruplay: number | null
}

export interface CreativeDailyRow {
  ad_account_id: number
  account_name: string
  currency: string | null
  campaign_id: number | null
  campaign_name: string | null
  adset_id: number | null
  adset_name: string | null
  ad_id: number
  meta_ad_id: string
  ad_name: string
  status: string | null
  effective_status: string | null
  meta_creative_id: string | null
  object_type: string | null
  thumbnail_url: string | null
  image_url: string | null
  video_id: string | null
  date: string
  spend: number
  impressions: number
  clicks: number
  ctr: number | null
  cpc: number | null
  results: number | null
  cost_per_result: number | null
  video_plays: number | null
  video_p25: number | null
  video_p50: number | null
  video_p75: number | null
  video_p95: number | null
  video_p100: number | null
  video_thruplay: number | null
  avg_watch_time_s: number | null
  landing_page_views: number | null
  add_to_cart: number | null
  initiate_checkout: number | null
  preview_url: string | null
  channel: 'whatsapp' | 'leads' | 'vendas' | null
  engagement: number | null
}

export interface AccountFinancial {
  ad_account_id: number
  account_name: string
  currency: string | null
  monthly_budget: number | null
  spend_latest_day: number | null
  spend_7d: number | null
  spend_month: number | null
  latest_date: string | null
  balance_checked_at: string | null
  is_prepaid: boolean | null
  funding_type: number | null
  funding_display_string: string | null
  balance_amount: number | null
  avg_daily_spend_7d: number | null
  days_of_balance: number | null
  days_elapsed_month: number
  days_in_month: number
  active_campaigns_count: number
  is_delivering: boolean
}

export type AlertCategory = 'PERFORMANCE' | 'CRIATIVO' | 'ORCAMENTO' | 'SALDO' | 'RASTREAMENTO' | 'SEM_DADOS' | 'CONVERSAO' | 'GASTO' | 'PAGAMENTO'

export interface Employee {
  id: number
  name: string
  email: string
  is_admin: boolean
  is_active: boolean
  created_at: string
  last_login_at: string | null
}

export interface LoginResult {
  token: string
  name: string
  email: string
  is_admin: boolean
}

export interface CampaignAnalysisRow {
  campaign_id: number
  campaign_name: string
  objective: string | null
  optimization_goal: string | null
  destination_type: string | null
  status: string | null
  daily_budget: number | null
  lifetime_budget: number | null
  start_time: string | null
  stop_time: string | null
  spend: number
  impressions: number
  clicks: number
  link_clicks: number
  unique_link_clicks: number | null
  reach: number | null
  frequency: number | null
  results: number
  landing_page_views: number
  add_to_cart: number
  initiate_checkout: number
  purchase_value: number
  messaging_conversations: number
}

export type AdScheduleSituation = 'encerrado' | 'ate_24h' | 'ate_3d' | 'ate_7d' | 'no_prazo' | 'pausado' | 'campanha_pausada'

/** Conjunto ou campanha com orçamento total (data de início e de término). Valores em reais. */
export interface AdSchedule {
  plataforma: 'meta' | 'google'
  nivel: 'conjunto' | 'campanha'
  id: number
  meta_id: string
  ad_account_id: number
  conta: string
  meta_account_id: string
  currency: string | null
  campaign_id: number
  campanha: string
  nome: string
  start_time: string
  end_time: string
  orcamento: number | null
  restante: number | null
  gasto: number | null
  media_dia: number | null
  necessario_dia: number | null
  pct_gasto: number | null
  pct_tempo: number | null
  dias: number
  situacao: AdScheduleSituation
  tem_substituto: boolean
  schedule_synced_at: string | null
}

export interface AdsetScheduleStatus {
  adset_id: number
  adset_name: string
  campaign_id: number | null
  campaign_name: string | null
  status: string | null
  effective_status: string | null
  daily_budget: number | null
  lifetime_budget: number | null
  start_time: string | null
  end_time: string | null
  latest_insight_date: string | null
  spend_7d: number
  results_7d: number
}

export interface AgencyDailyTrend {
  date: string
  spend: number
  results: number
}

export interface ScaleUpOpportunity {
  ad_account_id: number
  account_name: string
  currency: string | null
  campaign_id: number
  campaign_name: string
  spend: number
  results: number
  cost_per_result: number
  account_avg_cost_per_result: number
  account_avg_spend: number
  improvement_pct: number
}

export interface AccountLastActivity {
  ad_account_id: number
  event_time: string
  translated_event_type: string | null
  actor_name: string | null
  object_name: string | null
  object_type: string | null
}

export interface AccountActivity {
  id: number
  ad_account_id: number
  event_time: string
  event_type: string | null
  translated_event_type: string | null
  actor_name: string | null
  object_name: string | null
  object_type: string | null
  application_name: string | null
}

// Diferente do Meta, o Google não expõe uma data futura de expiração pro refresh token (só quebra
// se for revogado manualmente, ficar ~6 meses sem uso, ou a senha da conta Google mudar — sem
// aviso prévio). Por isso não tem campo de "expira em" aqui: o workflow "Google Token Health
// Check" só consegue detectar a falha quando ela já aconteceu, tentando renovar todo dia.
export interface GoogleTokenStatus {
  service: string
  label: string
  last_checked_at: string | null
  last_success_at: string | null
  last_refresh_ok: boolean | null
  last_refresh_error: string | null
}

export interface MetaTokenStatus {
  id: number
  data_access_expires_at: string | null
  token_expires_at: string | null
  last_checked_at: string | null
  last_refreshed_at: string | null
  last_refresh_ok: boolean | null
  last_refresh_error: string | null
}

export interface GoogleAdsAccountHealth {
  google_ads_account_id: number
  customer_id: string
  account_name: string
  currency: string | null
  status: string | null
  is_active: boolean
  last_synced_at: string | null
  spend_7d: number
  clicks_7d: number
  conversions_7d: number
  spend_30d: number
  conversions_30d: number
  active_campaigns_count: number
  last_data_date: string | null
  latest_recommendation_date: string | null
  latest_recommendation: string | null
  // seção 75: formato estruturado (RESUMO EXECUTIVO fica em latest_recommendation acima).
  // string[] é o formato antigo (antes da Fase G) — mantido pra não quebrar registros já
  // gravados no banco antes da migração do prompt.
  latest_recommendation_items: GoogleAiRecommendationSections | string[] | null
  // Saldo real, de account_budget (approved_spending_limit_type='INFINITE' = sem limite/pós-pago,
  // não é "indisponível", é genuinely N/A). null quando a conta é pós-pago sem limite ou ainda não sincronizou.
  is_prepaid: boolean | null
  balance_amount: number | null
  days_of_balance: number | null
  /** Se a agência ainda gerencia essa conta — diferente de `is_active` (status na Google). Contas
   * removidas da gestão continuam vinculadas via MCC, só saem da lista por padrão. */
  is_managed: boolean
  unmanaged_at: string | null
  /** Regra em sql/google_status.sql (v_google_account_status). */
  health: AccountStatus
  status_reasons: string[] | null
  goal_cost_7d: number | null
  goal_cost_28d: number | null
  campanhas_ativas: number
  campanhas_rodando: number
  grupos_ativos: number
  grupos_rodando: number
  anuncios_ativos: number
  anuncios_rodando: number
  anuncios_reprovados: number
}

export interface GoogleAiRecommendationSections {
  melhores_resultados: string[]
  pontos_atencao: string[]
  oportunidades: string[]
  prioridades: string[]
}

export interface GoogleCampaignDailyRow {
  google_ads_account_id: number
  campaign_id: number
  google_campaign_id: string
  campaign_name: string
  status: string | null
  advertising_channel_type: string | null
  bidding_strategy_type: string | null
  budget_amount: number | null
  budget_type: string | null
  date: string
  spend: number
  impressions: number
  clicks: number
  ctr: number | null
  cpc: number | null
  cpm: number | null
  conversions: number | null
  conversions_value: number | null
  cost_per_conversion: number | null
  search_impression_share: number | null
  search_top_impression_share: number | null
  search_absolute_top_impression_share: number | null
  search_rank_lost_top_impression_share: number | null
  search_budget_lost_top_impression_share: number | null
  unique_users: number | null
  avg_impression_frequency: number | null
  active_view_cpm: number | null
  engagements: number | null
  engagement_rate: number | null
  average_cpe: number | null
  video_quartile_p25_rate: number | null
  video_quartile_p50_rate: number | null
  video_quartile_p75_rate: number | null
  video_quartile_p100_rate: number | null
  tag: GoogleCampaignTag
  content_impression_share: number | null
  content_rank_lost_impression_share: number | null
  content_budget_lost_impression_share: number | null
}

export type GoogleCampaignTag = 'search' | 'display' | 'distribuicao_conteudo' | 'ecommerce' | null

export interface GoogleCampaignPeriodSummary {
  google_ads_account_id: number
  account_name: string
  customer_id: string
  currency: string | null
  campaign_id: number
  campaign_name: string
  advertising_channel_type: string | null
  tag: GoogleCampaignTag
  latest_date: string | null
  spend: number
  impressions: number
  clicks: number
  conversions: number
  conversions_value: number
  cost_per_conversion: number | null
  is_managed: boolean
  result_label: string | null
  results: number
  cost_per_result: number | null
  conversion_breakdown: { label: string; results: number }[] | null
  situacao: AdSituation
  situacao_motivos: string[]
  ultima_veiculacao: string | null
  budget_amount: number | null
  total_budget: number | null
  end_time: string | null
  grupos_ativos: number
  grupos_total: number
  anuncios_ativos: number
}

export interface GoogleAdGroupPeriodSummary {
  ad_group_id: number
  ad_group_name: string
  campaign_id: number
  campaign_name: string
  advertising_channel_type: string | null
  tag: GoogleCampaignTag
  google_ads_account_id: number
  account_name: string
  currency: string | null
  situacao: AdSituation
  situacao_motivos: string[]
  ultima_veiculacao: string | null
  campaign_budget: number | null
  spend: number
  impressions: number
  clicks: number
  ctr: number | null
  cpc: number | null
  conversions: number
  cost_per_conversion: number | null
  result_label: string | null
  conversion_breakdown: { label: string; results: number }[] | null
  anuncios_ativos: number
  anuncios_total: number
  anuncios_reprovados: number
}

export interface GoogleVideoDailyRow {
  google_ads_account_id: number
  campaign_id: number
  campaign_name: string
  ad_group_id: number
  ad_group_name: string
  ad_id: number
  google_ad_id: string
  status: string | null
  video_asset_ref: string | null
  youtube_video_id: string | null
  video_title: string | null
  date: string
  spend: number
  impressions: number
  clicks: number
  conversions: number | null
  conversions_value: number | null
  engagements: number | null
  engagement_rate: number | null
  average_cpe: number | null
  video_quartile_p25_rate: number | null
  video_quartile_p50_rate: number | null
  video_quartile_p75_rate: number | null
  video_quartile_p100_rate: number | null
}

export interface GoogleShoppingProductDailyRow {
  google_ads_account_id: number
  campaign_id: number
  campaign_name: string
  product_id: number
  product_item_id: string
  product_title: string | null
  product_brand: string | null
  product_type: string | null
  date: string
  spend: number
  impressions: number
  clicks: number
  conversions: number | null
  conversions_value: number | null
}

export interface GoogleAssetGroupRow {
  google_ads_account_id: number
  campaign_id: number
  campaign_name: string
  asset_group_id: number
  google_asset_group_id: string
  asset_group_name: string | null
  status: string | null
}

export interface GoogleAssetGroupAssetRow {
  google_ads_account_id: number
  campaign_id: number
  campaign_name: string
  asset_group_id: number
  asset_group_name: string | null
  id: number
  asset_resource_name: string
  field_type: string | null
  asset_type: string | null
  text_content: string | null
  image_url: string | null
  youtube_video_id: string | null
}

export interface GoogleChangeEventRow {
  id: number
  google_ads_account_id: number
  account_name: string
  change_date_time: string
  change_resource_type: string | null
  client_type: string | null
  user_email: string | null
  resource_change_operation: string | null
  changed_fields: string | null
  campaign_name: string | null
  ad_group_name: string | null
  old_resource: Record<string, unknown> | null
  new_resource: Record<string, unknown> | null
}

export interface GoogleAdsAccountFinancial {
  google_ads_account_id: number
  account_name: string
  customer_id: string
  currency: string | null
  monthly_budget: number | null
  spend_latest_day: number | null
  spend_7d: number | null
  spend_month: number | null
  latest_date: string | null
  balance_checked_at: string | null
  is_prepaid: boolean | null
  payments_account_name: string | null
  payments_profile_name: string | null
  balance_amount: number | null
  avg_daily_spend_7d: number | null
  days_of_balance: number | null
  days_elapsed_month: number
  days_in_month: number
  active_campaigns_count: number
  is_delivering: boolean
}

export interface GoogleAdGroupDailyRow {
  google_ads_account_id: number
  campaign_id: number
  campaign_name: string
  advertising_channel_type: string | null
  ad_group_id: number
  google_ad_group_id: string
  ad_group_name: string
  status: string | null
  date: string
  spend: number
  impressions: number
  clicks: number
  ctr: number | null
  cpc: number | null
  conversions: number | null
  conversions_value: number | null
  cost_per_conversion: number | null
  tag: GoogleCampaignTag
}

export interface GoogleKeywordDailyRow {
  google_ads_account_id: number
  campaign_id: number
  campaign_name: string
  ad_group_id: number
  ad_group_name: string
  keyword_id: number
  keyword_text: string
  match_type: string | null
  status: string | null
  quality_score: number | null
  creative_quality_score: string | null
  post_click_quality_score: string | null
  search_predicted_ctr: string | null
  date: string
  spend: number
  impressions: number
  clicks: number
  ctr: number | null
  cpc: number | null
  conversions: number | null
  conversions_value: number | null
  cost_per_conversion: number | null
}

export interface GoogleSearchTermDailyRow {
  google_ads_account_id: number
  campaign_id: number
  campaign_name: string
  ad_group_id: number
  ad_group_name: string
  date: string
  search_term: string
  matched_keyword_text: string | null
  matched_keyword_match_type: string | null
  status: string | null
  spend: number
  impressions: number
  clicks: number
  conversions: number | null
  conversions_value: number | null
}

export interface GoogleAdDailyRow {
  google_ads_account_id: number
  campaign_id: number
  campaign_name: string
  ad_group_id: number
  ad_group_name: string
  ad_id: number
  google_ad_id: string
  ad_type: string | null
  status: string | null
  ad_strength: string | null
  headlines: { text: string }[] | null
  descriptions: { text: string }[] | null
  final_urls: string[] | null
  path1: string | null
  path2: string | null
  date: string
  spend: number
  impressions: number
  clicks: number
  ctr: number | null
  cpc: number | null
  conversions: number | null
  conversions_value: number | null
  cost_per_conversion: number | null
  tag: GoogleCampaignTag
}

export interface GoogleDeviceDailyRow {
  google_ads_account_id: number
  campaign_id: number
  campaign_name: string
  date: string
  device: string
  spend: number
  impressions: number
  clicks: number
  conversions: number | null
  conversions_value: number | null
}

export interface GoogleAgeDailyRow {
  google_ads_account_id: number
  campaign_id: number
  campaign_name: string
  date: string
  age_range: string
  spend: number
  impressions: number
  clicks: number
  conversions: number | null
  conversions_value: number | null
}

export interface GoogleGenderDailyRow {
  google_ads_account_id: number
  campaign_id: number
  campaign_name: string
  date: string
  gender: string
  spend: number
  impressions: number
  clicks: number
  conversions: number | null
  conversions_value: number | null
}

export interface GoogleIncomeDailyRow {
  google_ads_account_id: number
  campaign_id: number
  campaign_name: string
  date: string
  income_range: string
  spend: number
  impressions: number
  clicks: number
  conversions: number | null
  conversions_value: number | null
}

export interface GoogleGeoDailyRow {
  google_ads_account_id: number
  campaign_id: number
  campaign_name: string
  date: string
  location_type: string | null
  country_criterion_id: string | null
  geo_target_region_id: string | null
  geo_target_city_id: string | null
  city_name: string | null
  region_name: string | null
  spend: number
  impressions: number
  clicks: number
  conversions: number | null
  conversions_value: number | null
}

export interface GoogleAudienceDailyRow {
  google_ads_account_id: number
  campaign_id: number
  campaign_name: string
  date: string
  criterion_id: string
  audience_type: string | null
  audience_ref: string | null
  targeting_mode: string | null
  audience_name: string | null
  spend: number
  impressions: number
  clicks: number
  conversions: number | null
  conversions_value: number | null
  // Observação (bidOnly=true) vs Segmentação (bidOnly=false) real, de
  // campaign.targeting_setting.target_restrictions — só existe pra Search/Shopping
  // nesta conta; Performance Max/Demand Gen/Video não expõem esse campo (null).
  campaign_observation_mode: 'observacao' | 'segmentacao' | null
}

export interface AnomalyRow {
  id: number
  date: string
  ad_account_id: number
  account_name: string
  campaign_id: number | null
  campaign_name: string | null
  type: string
  severity: 'low' | 'medium' | 'high'
  metric: string | null
  delta_pct: number | null
  description: string
  category: AlertCategory | null
  resolved: boolean
  resolved_at: string | null
}

export interface Ga4AccountHealth {
  ga4_property_id: number
  property_id: string
  property_name: string
  ga_account_name: string | null
  currency_code: string | null
  time_zone: string | null
  is_active: boolean
  last_synced_at: string | null
  sessions_7d: number
  users_7d: number
  key_events_7d: number
  revenue_7d: number
  last_data_date: string | null
  latest_recommendation_date: string | null
  latest_recommendation: string | null
  latest_recommendation_items: GoogleAiRecommendationSections | null
  /** Se a agência ainda gerencia essa propriedade — diferente de `is_active` (status técnico).
   * Propriedades removidas da gestão continuam conectadas, só saem da lista por padrão. */
  is_managed: boolean
  unmanaged_at: string | null
}

export interface GmbLocationHealth {
  gmb_location_id: number
  location_name: string
  locality: string | null
  administrative_area: string | null
  primary_phone: string | null
  is_active: boolean
  is_managed: boolean
  unmanaged_at: string | null
  last_synced_at: string | null
  views_7d: number
  last_data_date: string | null
  current_rating: number | null
  total_reviews: number
}

export interface Ga4ChannelDailyRow {
  ga4_property_id: number
  property_name: string
  date: string
  channel_group: string
  sessions: number
  active_users: number
  new_users: number
  engaged_sessions: number
  engagement_rate: number | null
  avg_session_duration: number | null
  key_events: number
  total_revenue: number
  screen_page_views: number
}

export interface Ga4SessionAcquisitionDailyRow {
  ga4_property_id: number
  property_name: string
  date: string
  channel_group: string
  session_source: string
  session_medium: string
  session_campaign: string
  sessions: number
  active_users: number
  new_users: number
  engaged_sessions: number
  user_engagement_duration: number
  event_count: number
  key_events: number
  total_revenue: number
  screen_page_views: number
}

export interface Ga4FirstUserAcquisitionDailyRow {
  ga4_property_id: number
  property_name: string
  date: string
  first_user_channel_group: string
  first_user_source: string
  first_user_medium: string
  first_user_campaign: string
  new_users: number
  active_users: number
  key_events: number
}

export interface Ga4UtmDailyRow {
  ga4_property_id: number
  property_name: string
  date: string
  utm_campaign: string
  utm_source: string
  utm_medium: string
  utm_term: string
  utm_content: string
  sessions: number
  active_users: number
  new_users: number
  engaged_sessions: number
  key_events: number
  total_revenue: number
}

export interface Ga4KeyEventRow {
  ga4_property_id: number
  property_name: string
  event_name: string
  is_custom: boolean
  counting_method: string | null
  business_role: Ga4EventBusinessRole
}

export type Ga4EventBusinessRole = 'lead' | 'purchase' | null

export interface Ga4EventDailyRow {
  ga4_property_id: number
  property_name: string
  date: string
  event_name: string
  channel_group: string
  event_count: number
  total_users: number
}

export interface Ga4GeoDailyRow {
  ga4_property_id: number
  property_name: string
  date: string
  country: string
  region: string
  city: string
  sessions: number
  active_users: number
  engaged_sessions: number
  key_events: number
  total_revenue: number
}

export interface Ga4DemographicsDailyRow {
  ga4_property_id: number
  property_name: string
  date: string
  age_bracket: string
  gender: string
  active_users: number
  sessions: number
  engaged_sessions: number
  key_events: number
  total_revenue: number
}

export interface Ga4TechnologyDailyRow {
  ga4_property_id: number
  property_name: string
  date: string
  device_category: string
  browser: string
  operating_system: string
  sessions: number
  active_users: number
  engaged_sessions: number
  key_events: number
  total_revenue: number
}

export interface Ga4EcommerceDailyRow {
  ga4_property_id: number
  property_name: string
  date: string
  channel_group: string
  item_view_events: number
  add_to_carts: number
  checkouts: number
  purchases: number
  purchase_revenue: number
}

export interface Ga4ProductDailyRow {
  ga4_property_id: number
  property_name: string
  date: string
  item_id: string
  item_name: string
  items_viewed: number
  items_added_to_cart: number
  items_purchased: number
  item_revenue: number
}

export interface Ga4LandingPageDailyRow {
  ga4_property_id: number
  property_name: string
  date: string
  landing_page: string
  channel_group: string
  sessions: number
  active_users: number
  new_users: number
  engaged_sessions: number
  user_engagement_duration: number
  event_count: number
  key_events: number
  total_revenue: number
  screen_page_views: number
}

export interface GbpProfileCheck {
  key: string
  label: string
  ok: boolean
  tip: string
}

export interface GbpProfileHealthRow {
  gmb_location_id: number
  location_name: string
  is_active: boolean
  is_managed: boolean
  last_synced_at: string | null
  checks: GbpProfileCheck[]
  profile_score: number
}

export interface GbpReviewSummaryRow {
  gmb_location_id: number
  total_reviews: number
  avg_rating: number | null
  reviews_30d: number
  avg_rating_30d: number | null
  replied: number
  unanswered: number
  unanswered_negative: number
  response_rate: number | null
  five_star: number
  low_star: number
}

export interface GbpReviewRow {
  id: number
  comment_pt?: string | null
  google_review_id: string
  reviewer_display_name: string | null
  star_rating: number | null
  comment: string | null
  review_create_time: string
  reply_comment: string | null
  reply_update_time: string | null
}

export interface GbpDailyMetricRow {
  date: string
  impressions_desktop_maps: number
  impressions_desktop_search: number
  impressions_mobile_maps: number
  impressions_mobile_search: number
  conversations: number
  direction_requests: number
  call_clicks: number
  website_clicks: number
  bookings: number
  food_orders: number
  food_menu_clicks: number
}

export interface GbpSearchKeywordRow {
  month: string
  keyword: string
  impressions: number | null
  below_threshold: boolean
}

export interface GbpLocation {
  is_managed?: boolean
  place_id?: string | null
  latitude?: number | null
  longitude?: number | null
  id: number
  title: string
  primary_category: string | null
  additional_categories: string[] | null
  description: string | null
  website_uri: string | null
  regular_hours: unknown
  primary_phone: string | null
  locality: string | null
  administrative_area: string | null
  address_lines: string | null
  maps_uri: string | null
  last_synced_at: string | null
}

export type GbpActionType = 'review_reply' | 'review_reply_delete' | 'local_post_create' | 'local_post_delete' | 'profile_update'
export type GbpActionStatus = 'pending' | 'running' | 'done' | 'error' | 'review' | 'rejected'

export interface GbpAction {
  id: number
  gmb_location_id: number
  action_type: GbpActionType
  target: string | null
  payload: Record<string, unknown>
  status: GbpActionStatus
  error: string | null
  created_at: string
  executed_at: string | null
}

export interface GbpLocalPost {
  id: number
  google_post_name: string
  topic_type: string | null
  summary: string | null
  state: string | null
  media_url: string | null
  cta_type: string | null
  cta_url: string | null
  create_time: string | null
}

export interface GbpSnapshot {
  id: number
  profile_score: number | null
  checks: GbpProfileCheck[]
  reviews: {
    total_reviews: number
    avg_rating: number | null
    unanswered: number
    response_rate: number | null
    reviews_30d: number
  }
  metrics_30d: { views: number; calls: number; directions: number; website: number; conversations: number }
  keywords_top: { keyword: string; impressions: number | null }[] | null
  created_at: string
}

export interface GbpAutoReply {
  google_review_id: string
  gmb_location_id: number
  location_name: string
  star_rating: number | null
  reviewer_name: string | null
  comment: string | null
  review_create_time: string | null
  status: 'new' | 'published' | 'failed' | 'skipped'
  sentiment: string | null
  ai_reply: string | null
  alert_sent: boolean
  action_id: number | null
  action_status: GbpActionStatus | null
  action_error: string | null
  action_executed_at: string | null
  created_at: string
}

export type GbpItemLevel = 'bom' | 'razoavel' | 'fraco' | 'nd'

export interface GbpAnalysisItem {
  gmb_location_id: number
  key: string
  name: string
  description: string
  level: GbpItemLevel
  value: string
  thresholds: string
  recommendation: string
  score: number | null
}

export interface GbpPreAnalysisResult {
  lat?: number | null
  lng?: number | null
  name: string | null
  address: string | null
  rating: number | null
  review_count: number | null
  category: string | null
  description: string | null
  website: string | null
  phone: string | null
  hours_days: number
  photo_count: number
  business_status: string | null
  maps_url: string | null
  recent_reviews: { rating: number | null; text: string | null; author: string | null; when: string | null }[]
  // Outros locais encontrados pela busca. Linhas antigas não têm esse campo.
  candidates?: GbpPreAnalysisCandidate[]
}

export interface GbpPreAnalysisCandidate {
  placeId: string
  types?: string[]
  name: string | null
  address: string | null
  rating: number | null
  review_count: number | null
  category: string | null
}

export interface GbpPreAnalysis {
  id: number
  query: string
  status: 'pending' | 'running' | 'done' | 'error'
  place_id: string | null
  result: GbpPreAnalysisResult | null
  error: string | null
  created_at: string
  finished_at: string | null
}

// Pedido de ranking em grade. O workflow do n8n preenche status, custo e result.
export interface GbpRankingJob {
  id: number
  keyword: string
  center_lat: number
  center_lng: number
  radius_km: number
  grid_size: number
  target_place_id: string
  status: 'pending' | 'running' | 'done' | 'error'
  points_total: number
  points_done: number
  cost_usd: number
  result: { size?: number; points?: unknown[]; competitors?: unknown[] } | null
  error: string | null
  requested_at: string
  finished_at: string | null
}

// Concorrente salvo para comparação posterior. gmb_location_id fica vazio quando não está ligado a um cliente.
export interface GbpCompetitor {
  id: number
  gmb_location_id: number | null
  place_id: string
  name: string | null
  address: string | null
  rating: number | null
  review_count: number | null
  category: string | null
  saved_at: string
  saved_by: number | null
}

export interface GbpProfileChange {
  id: number
  gmb_location_id: number
  field: string
  old_value: string | null
  new_value: string | null
  source: 'nossa_gestao' | 'externa'
  acknowledged: boolean
  detected_at: string
}

export interface GbpCheckLocation {
  id: number
  title: string
  locality: string | null
  administrative_area: string | null
  primary_phone: string | null
}

export interface GbpHealthCheck {
  id: number
  gmb_location_id: number
  snapshot_id: number
  score: number
  band: 'weak' | 'fair' | 'good'
  rules_version: number
  created_at: string
}

export interface GbpHealthCheckItem {
  id: number
  health_check_id: number
  criterion_key: string
  status: 0 | 50 | 100
  current_value: string | null
  recommended_value: string | null
  message: string | null
  action: string | null
}

export interface GbpCriterionMeta {
  key: string
  name: string
  why: string
  category: string
  sort_order: number
}

export interface GbpHealthCheckJob {
  id: number
  status: 'pending' | 'running' | 'done' | 'error'
  health_check_id: number | null
  error: string | null
}

export interface GbpPublicReport {
  location: {
    title: string
    locality: string | null
    administrativeArea: string | null
    category: string | null
    description: string | null
    website: string | null
    phone: string | null
    mapsUrl: string | null
  }
  reviews: { average: number | null; total: number; responseRate: number | null }
  expiresAt: string
  check: {
    score: number
    band: 'weak' | 'fair' | 'good'
    createdAt: string
    items: { key: string; name: string; why: string; status: 0 | 50 | 100; current: string | null; recommended: string | null; message: string | null; action: string | null }[]
  } | null
  history: { score: number; createdAt: string }[]
}

export interface GbpShareLink {
  id: number
  token: string
  expires_at: string
  revoked_at: string | null
  created_at: string
}

export interface GbpPortfolioRow {
  gmb_location_id: number
  title: string
  locality: string | null
  administrative_area: string | null
  primary_category: string | null
  is_managed: boolean
  score: number | null
  band: 'weak' | 'fair' | 'good' | null
  checked_at: string | null
  previous_score: number | null
  delta: number | null
  avg_rating: number | null
  total_reviews: number | null
  unanswered: number | null
  days_since_post: number | null
  pending_changes: number
}

export const MANUAL_CHECK_ITEMS = [
  { key: 'virtual_tour', label: 'Tour virtual', why: 'Tours mostram o espaço antes de o cliente chegar e aumentam a confiança.' },
  { key: 'photos_360', label: 'Fotos 360°', why: 'Imagens em 360° deixam o ambiente mais real para quem está pesquisando.' },
  { key: 'chat_enabled', label: 'Mensagens (chat) ativadas', why: 'Permite que o cliente tire dúvidas direto pelo perfil.' },
  { key: 'primary_category_ok', label: 'Categoria principal adequada', why: 'A categoria principal define em quais buscas o negócio aparece.' },
  { key: 'additional_categories_ok', label: 'Categorias adicionais configuradas', why: 'Categorias extras ampliam os tipos de busca atendidos.' },
  { key: 'booking_link', label: 'Link de agendamento ou reserva', why: 'Um link direto reduz o caminho até a conversão.' },
  { key: 'attributes_filled', label: 'Atributos do negócio preenchidos', why: 'Atributos (ex.: acessibilidade, formas de pagamento) são usados em filtros de busca.' },
  { key: 'pin_position_ok', label: 'Posição do pin correta no mapa', why: 'Um pin fora do lugar leva o cliente ao endereço errado.' },
] as const

export interface GbpManualCheckRow {
  gmb_location_id: number
  item_key: string
  answer: boolean
  checked_at: string
}

export type AiJobType = 'review_reply' | 'post_text' | 'post_improve' | 'post_ideas' | 'description' | 'post_plan' | 'review_insights' | 'review_charts_explain' | 'insights_charts_explain' | 'post_recommendations' | 'instagram_caption_seo'

/** Postagem automática (Instagram -> Google) esperando aprovação. */
export interface GbpPostReview {
  id: number
  created_at: string
  gmb_location_id: number
  location_title: string
  locality: string | null
  client_name: string | null
  summary: string | null
  image_url: string | null
  instagram_caption: string | null
  instagram_permalink: string | null
  instagram_posted_at: string | null
  instagram_username: string | null
  origem: 'instagram' | 'ia'
}

export interface GbpPostsMonthRow {
  report_client_id: number
  client_name: string
  client_is_active: boolean
  gmb_location_id: number
  location_title: string
  auto_post_enabled: boolean
  target: number
  posts_this_month: number
  auto_posts_this_month: number
  last_post_at: string | null
  /** Instagram(s) da BM ligados ao cliente (fonte padrão das postagens automáticas). */
  bm_instagram: string | null
  /** Instagram de fora da BM (@), lido pela Business Discovery; quando existe, vale no lugar do da BM. */
  external_instagram: string | null
  external_last_fetch_at: string | null
  external_ok: boolean | null
  external_error: string | null
  external_recent_posts: number | null
}

export interface GbpInstagramImportCandidate {
  instagram_post_id: number
  username: string | null
  caption: string | null
  thumbnail_url: string | null
  media_url: string | null
  permalink: string | null
  posted_at: string | null
}

export interface GbpAiJob {
  id: number
  gmb_location_id: number
  job_type: AiJobType
  payload: Record<string, unknown>
  status: 'pending' | 'running' | 'done' | 'error'
  result: Record<string, unknown> | null
  error: string | null
  created_at: string
  finished_at: string | null
}

export interface GbpReviewFull extends GbpReviewRow {
  review_update_time: string | null
}

export interface GbpReplyDraft {
  google_review_id: string
  draft: string
  tone: string | null
  created_at: string
}

export interface GbpLocationSettings {
  gmb_location_id: number
  profile_protection?: boolean
  reply_language: string
  reply_tone: 'automatico' | 'amigavel' | 'serio' | 'persuasivo'
  post_tone: 'automatico' | 'amigavel' | 'serio' | 'persuasivo'
  use_emojis: boolean
  use_hashtags: boolean
  post_length: 'curto' | 'medio' | 'longo'
  auto_reindex: boolean
  periodic_report: boolean
  included_in_management: boolean
  instagram_auto_post?: boolean
  instagram_auto_post_target?: number
}

export interface AgencyService {
  id: number
  title: string
  price: number
  description: string | null
  active: boolean
}

export interface AgencyProposal {
  id: number
  client_name: string
  valid_until: string
  items: { serviceId: number; title: string; unitPrice: number; quantity: number; itemDiscountPct: number }[]
  discount_type: 'none' | 'total' | 'item'
  discount_value: number
  bonus: string | null
  installments: number
  subtotal: number
  total: number
  gbp_check_location_id: number | null
  created_at: string
}
