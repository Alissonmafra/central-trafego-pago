-- relatório do cliente: resultado do objetivo em campanhas, conjuntos e anúncios
CREATE OR REPLACE FUNCTION public.report_account_block(p_ad_account_id bigint, p_start date, p_end date)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
AS $function$
  WITH acc AS (
    SELECT h.* FROM v_account_health h WHERE h.ad_account_id = p_ad_account_id
  ),
  prev_period AS (
    SELECT (p_start - (p_end - p_start + 1))::date AS p_start, (p_start - 1)::date AS p_end
  ),
  metrics_base AS (
    SELECT m.* FROM account_period_metrics(p_ad_account_id, p_start, p_end) m
  ),
  lpv AS (
    SELECT COALESCE(SUM(i.landing_page_views),0) AS landing_page_views
    FROM campaigns c
    JOIN campaign_insights_daily i ON i.campaign_id = c.id AND i.date BETWEEN p_start AND p_end
    WHERE c.ad_account_id = p_ad_account_id
  ),
  metrics AS (
    SELECT mb.*, lpv.landing_page_views,
      CASE WHEN lpv.landing_page_views > 0 THEN ROUND((mb.spend / lpv.landing_page_views)::numeric,2) ELSE NULL END AS cost_per_lpv
    FROM metrics_base mb CROSS JOIN lpv
  ),
  prev_metrics_base AS (
    SELECT m.* FROM account_period_metrics(p_ad_account_id, (SELECT p_start FROM prev_period), (SELECT p_end FROM prev_period)) m
  ),
  prev_lpv AS (
    SELECT COALESCE(SUM(i.landing_page_views),0) AS landing_page_views
    FROM campaigns c CROSS JOIN prev_period
    JOIN campaign_insights_daily i ON i.campaign_id = c.id AND i.date BETWEEN prev_period.p_start AND prev_period.p_end
    WHERE c.ad_account_id = p_ad_account_id
  ),
  prev_metrics AS (
    SELECT mb.*, plv.landing_page_views,
      CASE WHEN plv.landing_page_views > 0 THEN ROUND((mb.spend / plv.landing_page_views)::numeric,2) ELSE NULL END AS cost_per_lpv
    FROM prev_metrics_base mb CROSS JOIN prev_lpv plv
  ),
  video_agg AS (
    SELECT
      COALESCE(SUM(v.video_thruplay),0) AS thruplay,
      COALESCE(SUM(v.video_p25),0) AS p25,
      COALESCE(SUM(v.video_p50),0) AS p50,
      COALESCE(SUM(v.video_p75),0) AS p75,
      COALESCE(SUM(v.video_p95),0) AS p95,
      COALESCE(SUM(v.video_p100),0) AS p100
    FROM ads d
    JOIN ad_video_insights_daily v ON v.ad_id = d.id AND v.date BETWEEN p_start AND p_end
    WHERE d.ad_account_id = p_ad_account_id
  ),
  prev_video_agg AS (
    SELECT
      COALESCE(SUM(v.video_thruplay),0) AS thruplay,
      COALESCE(SUM(v.video_p25),0) AS p25,
      COALESCE(SUM(v.video_p50),0) AS p50,
      COALESCE(SUM(v.video_p75),0) AS p75,
      COALESCE(SUM(v.video_p95),0) AS p95,
      COALESCE(SUM(v.video_p100),0) AS p100
    FROM ads d CROSS JOIN prev_period
    JOIN ad_video_insights_daily v ON v.ad_id = d.id AND v.date BETWEEN prev_period.p_start AND prev_period.p_end
    WHERE d.ad_account_id = p_ad_account_id
  ),
  trend AS (
    SELECT jsonb_agg(jsonb_build_object('date', t.date, 'value', t.spend) ORDER BY t.date) AS points
    FROM (
      SELECT i.date, SUM(i.spend) AS spend
      FROM campaigns c
      JOIN campaign_insights_daily i ON i.campaign_id = c.id AND i.date BETWEEN p_start AND p_end
      WHERE c.ad_account_id = p_ad_account_id
      GROUP BY i.date
    ) t
  ),
  all_campaigns AS (
    SELECT jsonb_agg(jsonb_build_object(
      'key', tc.id, 'name', tc.name, 'spend', tc.spend, 'results', tc.results, 'cost_per_result', tc.cost_per_result, 'official', official_result('campaign', tc.id, p_start, p_end),
      'impressions', tc.impressions, 'clicks', tc.clicks, 'ctr', tc.ctr, 'cpc', tc.cpc, 'cpm', tc.cpm,
      'landingPageViews', tc.landing_page_views, 'linkClicks', tc.link_clicks, 'uniqueLinkClicks', tc.unique_link_clicks,
      'reach', tc.reach, 'frequency', tc.frequency,
      'effectiveStatus', tc.status
    ) ORDER BY tc.spend DESC) AS list
    FROM (
      SELECT c.id, c.name, c.status,
        SUM(i.spend) AS spend, SUM(i.results) AS results, SUM(i.clicks) AS clicks, SUM(i.impressions) AS impressions,
        SUM(i.landing_page_views) AS landing_page_views, SUM(i.link_clicks) AS link_clicks,
        COALESCE(rc.unique_link_clicks, SUM(i.unique_link_clicks)) AS unique_link_clicks,
        rc.reach,
        CASE WHEN rc.reach > 0 THEN ROUND((SUM(i.impressions)::numeric / rc.reach), 2) ELSE NULL END AS frequency,
        CASE WHEN SUM(i.results) > 0 THEN ROUND((SUM(i.spend) / SUM(i.results))::numeric,2) ELSE NULL END AS cost_per_result,
        CASE WHEN SUM(i.impressions) > 0 THEN ROUND((SUM(i.link_clicks)::numeric / SUM(i.impressions) * 100),2) ELSE NULL END AS ctr,
        CASE WHEN SUM(i.link_clicks) > 0 THEN ROUND((SUM(i.spend) / SUM(i.link_clicks))::numeric,2) ELSE NULL END AS cpc,
        CASE WHEN SUM(i.impressions) > 0 THEN ROUND((SUM(i.spend) / SUM(i.impressions) * 1000)::numeric,2) ELSE NULL END AS cpm
      FROM campaigns c
      JOIN campaign_insights_daily i ON i.campaign_id = c.id AND i.date BETWEEN p_start AND p_end
      LEFT JOIN meta_period_reach_cache rc ON rc.entity_type = 'campaign' AND rc.entity_id = c.id
        AND rc.date_start = p_start AND rc.date_end = p_end
      WHERE c.ad_account_id = p_ad_account_id
      GROUP BY c.id, c.name, c.status, rc.unique_link_clicks, rc.reach
      HAVING SUM(i.spend) > 0
    ) tc
  ),
  all_adsets AS (
    SELECT jsonb_agg(jsonb_build_object(
      'key', ts.id, 'name', ts.name, 'secondary', ts.campaign_name, 'spend', ts.spend, 'results', ts.results, 'cost_per_result', ts.cost_per_result, 'official', official_result('adset', ts.id, p_start, p_end),
      'impressions', ts.impressions, 'clicks', ts.clicks, 'ctr', ts.ctr, 'cpc', ts.cpc, 'cpm', ts.cpm,
      'landingPageViews', ts.landing_page_views, 'linkClicks', ts.link_clicks, 'uniqueLinkClicks', ts.unique_link_clicks,
      'reach', ts.reach, 'frequency', ts.frequency,
      'effectiveStatus', ts.effective_status
    ) ORDER BY ts.spend DESC) AS list
    FROM (
      SELECT s.id, s.name, c.name AS campaign_name, s.effective_status,
        SUM(i.spend) AS spend, SUM(i.results) AS results, SUM(i.clicks) AS clicks, SUM(i.impressions) AS impressions,
        SUM(i.landing_page_views) AS landing_page_views, SUM(i.link_clicks) AS link_clicks, SUM(i.unique_link_clicks) AS unique_link_clicks,
        rca.reach AS reach,
        CASE WHEN rca.reach > 0 THEN ROUND((SUM(i.impressions)::numeric / rca.reach), 2) ELSE NULL END AS frequency,
        CASE WHEN SUM(i.results) > 0 THEN ROUND((SUM(i.spend) / SUM(i.results))::numeric,2) ELSE NULL END AS cost_per_result,
        CASE WHEN SUM(i.impressions) > 0 THEN ROUND((SUM(i.link_clicks)::numeric / SUM(i.impressions) * 100),2) ELSE NULL END AS ctr,
        CASE WHEN SUM(i.link_clicks) > 0 THEN ROUND((SUM(i.spend) / SUM(i.link_clicks))::numeric,2) ELSE NULL END AS cpc,
        CASE WHEN SUM(i.impressions) > 0 THEN ROUND((SUM(i.spend) / SUM(i.impressions) * 1000)::numeric,2) ELSE NULL END AS cpm
      FROM adsets s
      LEFT JOIN campaigns c ON c.id = s.campaign_id
      JOIN adset_insights_daily i ON i.adset_id = s.id AND i.date BETWEEN p_start AND p_end
      LEFT JOIN meta_period_reach_cache rca ON rca.entity_type = 'adset' AND rca.entity_id = s.id AND rca.date_start = p_start AND rca.date_end = p_end
      WHERE s.ad_account_id = p_ad_account_id
      GROUP BY s.id, s.name, c.name, s.effective_status, rca.reach
      HAVING SUM(i.spend) > 0
    ) ts
  ),
  all_ads AS (
    SELECT jsonb_agg(jsonb_build_object(
      'key', ta.id, 'name', ta.name, 'secondary', ta.adset_name, 'spend', ta.spend, 'results', ta.results, 'cost_per_result', ta.cost_per_result, 'official', official_result('ad', ta.id, p_start, p_end),
      'impressions', ta.impressions, 'clicks', ta.clicks, 'ctr', ta.ctr, 'cpc', ta.cpc,
      'landingPageViews', ta.landing_page_views, 'linkClicks', ta.link_clicks, 'uniqueLinkClicks', ta.unique_link_clicks,
      'reach', ta.reach, 'frequency', ta.frequency,
      'effectiveStatus', ta.effective_status
    ) ORDER BY ta.spend DESC) AS list
    FROM (
      SELECT d.id, d.name, s.name AS adset_name, d.effective_status,
        SUM(i.spend) AS spend, SUM(i.results) AS results, SUM(i.clicks) AS clicks, SUM(i.impressions) AS impressions,
        SUM(i.landing_page_views) AS landing_page_views, SUM(i.link_clicks) AS link_clicks, SUM(i.unique_link_clicks) AS unique_link_clicks,
        rca.reach AS reach,
        CASE WHEN rca.reach > 0 THEN ROUND((SUM(i.impressions)::numeric / rca.reach), 2) ELSE NULL END AS frequency,
        CASE WHEN SUM(i.results) > 0 THEN ROUND((SUM(i.spend) / SUM(i.results))::numeric,2) ELSE NULL END AS cost_per_result,
        CASE WHEN SUM(i.impressions) > 0 THEN ROUND((SUM(i.link_clicks)::numeric / SUM(i.impressions) * 100),2) ELSE NULL END AS ctr,
        CASE WHEN SUM(i.link_clicks) > 0 THEN ROUND((SUM(i.spend) / SUM(i.link_clicks))::numeric,2) ELSE NULL END AS cpc,
        CASE WHEN SUM(i.impressions) > 0 THEN ROUND((SUM(i.spend) / SUM(i.impressions) * 1000)::numeric,2) ELSE NULL END AS cpm
      FROM ads d
      LEFT JOIN adsets s ON s.id = d.adset_id
      JOIN ad_insights_daily i ON i.ad_id = d.id AND i.date BETWEEN p_start AND p_end
      LEFT JOIN meta_period_reach_cache rca ON rca.entity_type = 'ad' AND rca.entity_id = d.id AND rca.date_start = p_start AND rca.date_end = p_end
      WHERE d.ad_account_id = p_ad_account_id
      GROUP BY d.id, d.name, s.name, d.effective_status, rca.reach
      HAVING SUM(i.spend) > 0
    ) ta
  ),
  top_ads AS (
    SELECT jsonb_agg(jsonb_build_object(
      'adId', ta.ad_id, 'name', ta.name, 'campaignName', ta.campaign_name, 'objectType', ta.object_type,
      'thumbnailUrl', ta.thumbnail_url, 'imageUrl', ta.image_url, 'videoId', ta.video_id, 'metaAdId', ta.meta_ad_id,
      'previewUrl', ta.preview_url, 'channel', ta.channel, 'engagement', ta.engagement,
      'spend', ta.spend, 'results', ta.results, 'costPerResult', ta.cost_per_result,
      'reach', ta.reach, 'impressions', ta.impressions, 'frequency', ta.frequency, 'cpm', ta.cpm,
      'clicks', ta.clicks, 'ctr', ta.ctr, 'cpc', ta.cpc, 'hookRate', ta.hook_rate, 'holdRate', ta.hold_rate
    ) ORDER BY ta.spend DESC) AS list
    FROM (
      SELECT
        d.id AS ad_id, d.name, c.name AS campaign_name, cr.object_type, cr.thumbnail_url, cr.image_url,
        cr.video_id, d.meta_ad_id, cr.preview_url,
        CASE
          WHEN s.destination_type LIKE '%WHATSAPP%' THEN 'whatsapp'
          WHEN s.optimization_goal = 'LEAD_GENERATION' OR c.objective IN ('OUTCOME_LEADS','LEAD_GENERATION') THEN 'leads'
          WHEN c.objective = 'OUTCOME_SALES' OR s.optimization_goal IN ('OFFSITE_CONVERSIONS','VALUE') THEN 'vendas'
          ELSE NULL
        END AS channel,
        SUM(jsonb_action_type_sum(i.raw->'actions', ARRAY['post_engagement'])) AS engagement,
        SUM(i.spend) AS spend, SUM(i.results) AS results, SUM(i.clicks) AS clicks,
        rca.reach AS reach, SUM(i.impressions) AS impressions,
        CASE WHEN SUM(i.results) > 0 THEN ROUND((SUM(i.spend) / SUM(i.results))::numeric,2) ELSE NULL END AS cost_per_result,
        CASE WHEN rca.reach > 0 THEN ROUND((SUM(i.impressions)::numeric / rca.reach),2) ELSE NULL END AS frequency,
        CASE WHEN SUM(i.impressions) > 0 THEN ROUND((SUM(i.spend) / SUM(i.impressions) * 1000)::numeric,2) ELSE NULL END AS cpm,
        CASE WHEN SUM(i.impressions) > 0 THEN ROUND((SUM(i.link_clicks)::numeric / SUM(i.impressions) * 100),2) ELSE NULL END AS ctr,
        CASE WHEN SUM(i.link_clicks) > 0 THEN ROUND((SUM(i.spend) / SUM(i.link_clicks))::numeric,2) ELSE NULL END AS cpc,
        CASE WHEN SUM(i.impressions) > 0 THEN ROUND((SUM(v.video_plays)::numeric / SUM(i.impressions) * 100),2) ELSE NULL END AS hook_rate,
        CASE WHEN SUM(v.video_plays) > 0 THEN ROUND((SUM(v.video_thruplay)::numeric / SUM(v.video_plays) * 100),2) ELSE NULL END AS hold_rate
      FROM ads d
      JOIN ad_insights_daily i ON i.ad_id = d.id AND i.date BETWEEN p_start AND p_end
      LEFT JOIN ad_video_insights_daily v ON v.ad_id = d.id AND v.date = i.date
      LEFT JOIN creatives cr ON cr.ad_id = d.id
      LEFT JOIN adsets s ON s.id = d.adset_id
      LEFT JOIN campaigns c ON c.id = d.campaign_id
      LEFT JOIN meta_period_reach_cache rca ON rca.entity_type = 'ad' AND rca.entity_id = d.id AND rca.date_start = p_start AND rca.date_end = p_end
      WHERE d.ad_account_id = p_ad_account_id
      GROUP BY d.id, d.name, c.name, cr.object_type, cr.thumbnail_url, cr.image_url, cr.video_id, d.meta_ad_id, cr.preview_url,
        s.destination_type, s.optimization_goal, c.objective, rca.reach
      HAVING SUM(i.spend) > 0
      ORDER BY SUM(i.spend) DESC
      LIMIT 5
    ) ta
  )
  SELECT CASE WHEN NOT EXISTS (SELECT 1 FROM acc) THEN NULL ELSE
    jsonb_build_object(
      'account', (SELECT to_jsonb(acc) FROM acc),
      'metrics', (SELECT to_jsonb(metrics) FROM metrics),
      'prevMetrics', (SELECT to_jsonb(prev_metrics) FROM prev_metrics),
      'video', (SELECT to_jsonb(video_agg) FROM video_agg),
      'prevVideo', (SELECT to_jsonb(prev_video_agg) FROM prev_video_agg),
      'trend', COALESCE((SELECT points FROM trend), '[]'::jsonb),
      'campaignRows', COALESCE((SELECT list FROM all_campaigns), '[]'::jsonb),
      'adsetRows', COALESCE((SELECT list FROM all_adsets), '[]'::jsonb),
      'adRows', COALESCE((SELECT list FROM all_ads), '[]'::jsonb),
      'ads', COALESCE((SELECT list FROM top_ads), '[]'::jsonb),
      -- Novo (2026-09-23): métricas segmentadas por objetivo de verdade (Leads/Mensagens/Vendas/
      -- Engajamento), em vez de forçar tudo debaixo de um "canal dominante" só — pedido do
      -- Admin depois de ver o relatório do Cliente Exemplo B (ClienteB) misturando campanha de
      -- engajamento/branding, mensagem e lead num único bloco genérico.
      'channelGroups', report_account_channel_groups(p_ad_account_id, p_start, p_end),
      'prevChannelGroups', report_account_channel_groups(p_ad_account_id, (SELECT p_start FROM prev_period), (SELECT p_end FROM prev_period))
    )
  END;
$function$;
