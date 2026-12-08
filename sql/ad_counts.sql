-- Quantidade de campanhas, conjuntos e anúncios ativos.
--   ativo   = ligado na Meta e dentro do prazo (campanha, conjunto e anúncio ligados)
--   rodando = ativo e veiculando agora
BEGIN;
ALTER TABLE ads ADD COLUMN IF NOT EXISTS live_synced_at timestamptz;
CREATE OR REPLACE VIEW v_ad_live AS
WITH run AS (SELECT max(live_synced_at) AS ult FROM ads),
conta AS (SELECT ad_account_id, bool_or(live_synced_at IS NOT NULL) AS tem FROM ads GROUP BY 1)
SELECT d.id AS ad_id, d.adset_id, d.campaign_id, d.ad_account_id,
  -- a Meta só devolve os anúncios ligados: quem não voltou na última rodada foi desligado.
  -- conta sem permissão nunca volta: usa o último status conhecido
  (v.situacao IN ('rodando', 'sem_gasto', 'com_problema', 'em_analise', 'conta_bloqueada') AND d.status = 'ACTIVE'
    AND (NOT ct.tem OR d.live_synced_at >= run.ult - interval '30 minutes')) AS ativo,
  (v.situacao = 'rodando' AND d.status = 'ACTIVE' AND d.effective_status = 'ACTIVE'
    AND (NOT ct.tem OR d.live_synced_at >= run.ult - interval '30 minutes')) AS rodando
FROM ads d JOIN v_adset_situation v ON v.adset_id = d.adset_id JOIN conta ct ON ct.ad_account_id = d.ad_account_id CROSS JOIN run;

CREATE OR REPLACE VIEW v_account_counts AS
WITH s AS (
  SELECT ad_account_id, campaign_id, adset_id, situacao IN ('rodando', 'sem_gasto', 'com_problema', 'em_analise', 'conta_bloqueada') AS ativo, situacao = 'rodando' AS rodando FROM v_adset_situation
), c AS (
  SELECT ad_account_id, count(*) FILTER (WHERE ativo) AS conjuntos_ativos, count(*) FILTER (WHERE rodando) AS conjuntos_rodando,
    count(DISTINCT campaign_id) FILTER (WHERE ativo) AS campanhas_ativas, count(DISTINCT campaign_id) FILTER (WHERE rodando) AS campanhas_rodando FROM s GROUP BY 1
), a AS (SELECT ad_account_id, count(*) FILTER (WHERE ativo) AS anuncios_ativos, count(*) FILTER (WHERE rodando) AS anuncios_rodando FROM v_ad_live GROUP BY 1)
SELECT x.id AS ad_account_id, coalesce(c.campanhas_ativas, 0) AS campanhas_ativas, coalesce(c.campanhas_rodando, 0) AS campanhas_rodando, coalesce(c.conjuntos_ativos, 0) AS conjuntos_ativos,
  coalesce(c.conjuntos_rodando, 0) AS conjuntos_rodando, coalesce(a.anuncios_ativos, 0) AS anuncios_ativos, coalesce(a.anuncios_rodando, 0) AS anuncios_rodando
FROM ad_accounts x LEFT JOIN c ON c.ad_account_id = x.id LEFT JOIN a ON a.ad_account_id = x.id;

REVOKE ALL ON v_ad_live, v_account_counts FROM PUBLIC;
GRANT SELECT ON v_ad_live, v_account_counts TO meta_ads_bi_reader, meta_ads_bi_writer, meta_ads_bi_app;
COMMIT;

-- contas com as contagens (v_account_status continua em sql/account_status.sql)
CREATE OR REPLACE VIEW v_account_health AS
 WITH spend7 AS (
         SELECT a_1.id AS ad_account_id,
            COALESCE(sum(i.spend), 0::numeric) AS spend_7d,
            COALESCE(sum(i.results), 0::numeric) AS results_7d,
            max(i.date) AS latest_date
           FROM ad_accounts a_1
             LEFT JOIN campaigns c ON c.ad_account_id = a_1.id
             LEFT JOIN campaign_insights_daily i ON i.campaign_id = c.id AND i.date >= (CURRENT_DATE - '7 days'::interval)
          GROUP BY a_1.id
        ), anom3 AS (
         SELECT anomalies.ad_account_id,
            count(*) FILTER (WHERE anomalies.severity = 'high'::text) AS high_count,
            count(*) FILTER (WHERE anomalies.severity = 'medium'::text) AS medium_count
           FROM anomalies
          WHERE anomalies.date >= (CURRENT_DATE - '3 days'::interval) AND NOT anomalies.resolved
          GROUP BY anomalies.ad_account_id
        ), latest_reco AS (
         SELECT DISTINCT ON (ai_recommendations.ad_account_id) ai_recommendations.ad_account_id,
            ai_recommendations.date,
            ai_recommendations.summary,
            ai_recommendations.recommendations
           FROM ai_recommendations
          ORDER BY ai_recommendations.ad_account_id, ai_recommendations.date DESC
        ), active_campaigns AS (
         SELECT campaigns.ad_account_id,
            count(*) AS active_campaigns_count
           FROM campaigns
          WHERE campaigns.status = 'ACTIVE'::text
          GROUP BY campaigns.ad_account_id
        ), obj_counts AS (
         SELECT campaigns.ad_account_id,
            campaigns.objective,
            count(*) AS c
           FROM campaigns
          WHERE campaigns.objective IS NOT NULL
          GROUP BY campaigns.ad_account_id, campaigns.objective
        ), dominant_obj AS (
         SELECT DISTINCT ON (obj_counts.ad_account_id) obj_counts.ad_account_id,
            obj_counts.objective
           FROM obj_counts
          ORDER BY obj_counts.ad_account_id, obj_counts.c DESC, obj_counts.objective
        ), channel_class AS (
         SELECT s_1.ad_account_id,
            s_1.id AS adset_id,
                CASE
                    WHEN s_1.destination_type ~~ '%WHATSAPP%'::text THEN 'whatsapp'::text
                    WHEN s_1.optimization_goal = 'LEAD_GENERATION'::text OR (c.objective = ANY (ARRAY['OUTCOME_LEADS'::text, 'LEAD_GENERATION'::text])) THEN 'leads'::text
                    WHEN c.objective = 'OUTCOME_SALES'::text OR (s_1.optimization_goal = ANY (ARRAY['OFFSITE_CONVERSIONS'::text, 'VALUE'::text])) THEN 'vendas'::text
                    ELSE NULL::text
                END AS channel
           FROM adsets s_1
             LEFT JOIN campaigns c ON c.id = s_1.campaign_id
        ), adset_recent_spend AS (
         SELECT adset_insights_daily.adset_id,
            sum(adset_insights_daily.spend) AS spend
           FROM adset_insights_daily
          WHERE adset_insights_daily.date >= (CURRENT_DATE - 90)
          GROUP BY adset_insights_daily.adset_id
        ), channel_counts AS (
         SELECT channel_class.ad_account_id,
            channel_class.channel,
            COALESCE(sum(ars.spend), 0::numeric) AS weighted_spend,
            count(*) AS c
           FROM channel_class
             LEFT JOIN adset_recent_spend ars ON ars.adset_id = channel_class.adset_id
          WHERE channel_class.channel IS NOT NULL
          GROUP BY channel_class.ad_account_id, channel_class.channel
        ), dominant_channel AS (
         SELECT DISTINCT ON (channel_counts.ad_account_id) channel_counts.ad_account_id,
            channel_counts.channel
           FROM channel_counts
          ORDER BY channel_counts.ad_account_id, channel_counts.weighted_spend DESC, channel_counts.c DESC, channel_counts.channel
        ), paused_budget_adsets AS (
         SELECT adsets.ad_account_id,
            count(*) AS paused_budget_adsets_count
           FROM adsets
          WHERE adsets.status = 'PAUSED'::text AND adsets.lifetime_budget IS NOT NULL
          GROUP BY adsets.ad_account_id
        )
 SELECT a.id AS ad_account_id,
    a.name AS account_name,
    a.currency,
    a.is_active,
    s.spend_7d,
    s.results_7d,
        CASE
            WHEN s.results_7d > 0::numeric THEN round(s.spend_7d / s.results_7d, 2)
            ELSE NULL::numeric
        END AS cost_per_result_7d,
    s.latest_date,
    COALESCE(an.high_count, 0::bigint) AS high_anomalies_3d,
    COALESCE(an.medium_count, 0::bigint) AS medium_anomalies_3d,
    st.status,
    lr.date AS latest_recommendation_date,
    lr.summary AS latest_recommendation,
    lr.recommendations AS latest_recommendation_items,
    a.monthly_budget,
    a.meta_account_id,
    COALESCE(ac.active_campaigns_count, 0::bigint) AS active_campaigns_count,
    COALESCE(ac.active_campaigns_count, 0::bigint) > 0 AND COALESCE(s.spend_7d, 0::numeric) > 0::numeric AS is_delivering,
    dob.objective AS dominant_objective,
    dch.channel AS dominant_channel,
    COALESCE(pba.paused_budget_adsets_count, 0::bigint) AS paused_budget_adsets_count,
    a.is_managed,
    a.unmanaged_at,
    a.account_status,
    st.reasons AS status_reasons,
    st.goal_results_7d,
    st.goal_spend_7d,
    st.goal_cost_7d,
    ct.campanhas_ativas,
    ct.campanhas_rodando,
    ct.conjuntos_ativos,
    ct.conjuntos_rodando,
    ct.anuncios_ativos,
    ct.anuncios_rodando
   FROM ad_accounts a
     LEFT JOIN spend7 s ON s.ad_account_id = a.id
     LEFT JOIN anom3 an ON an.ad_account_id = a.id
     LEFT JOIN latest_reco lr ON lr.ad_account_id = a.id
     LEFT JOIN active_campaigns ac ON ac.ad_account_id = a.id
     LEFT JOIN dominant_obj dob ON dob.ad_account_id = a.id
     LEFT JOIN dominant_channel dch ON dch.ad_account_id = a.id
     LEFT JOIN paused_budget_adsets pba ON pba.ad_account_id = a.id
     LEFT JOIN v_account_status st ON st.ad_account_id = a.id
     LEFT JOIN v_account_counts ct ON ct.ad_account_id = a.id;
