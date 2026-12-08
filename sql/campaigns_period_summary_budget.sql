-- Campanhas: resumo do período agora traz o orçamento (diário e/ou total) e se ele é da campanha ou dos conjuntos.
BEGIN;
DROP FUNCTION IF EXISTS campaigns_period_summary(date, date);
CREATE OR REPLACE FUNCTION public.campaigns_period_summary(p_start date, p_end date)
 RETURNS TABLE(ad_account_id bigint, account_name text, currency text, campaign_id bigint, campaign_name text, tag text, latest_date date, spend numeric, results numeric, impressions bigint, clicks bigint, cost_per_result numeric, result_label text, other_results jsonb, result_source text, situacao text, conjuntos_ativos bigint, conjuntos_total bigint, anuncios_ativos bigint, daily_budget numeric, lifetime_budget numeric, budget_level text, budget_end timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  WITH base AS (
    SELECT a.id AS acc, a.name AS acc_name, a.currency, c.id AS cid, c.name AS cname, c.tag, c.objective,
      max(i.date) AS latest, coalesce(sum(i.spend), 0) AS sp, coalesce(sum(i.results), 0) AS r_old,
      coalesce(sum(i.messaging_conversations), 0) AS msgs, coalesce(sum(i.impressions), 0) AS imp, coalesce(sum(i.clicks), 0) AS clk
    FROM campaigns c
    JOIN ad_accounts a ON a.id = c.ad_account_id
    JOIN campaign_insights_daily i ON i.campaign_id = c.id AND i.date BETWEEN p_start AND p_end
    GROUP BY a.id, a.name, a.currency, c.id HAVING coalesce(sum(i.spend), 0) > 0
  ), lab AS (
    SELECT r.campaign_id AS cid, meta_result_label(r.indicator, b.objective) AS label, sum(r.results) AS res, sum(r.spend) AS sp
    FROM campaign_results_daily r JOIN base b ON b.cid = r.campaign_id
    WHERE r.date BETWEEN p_start AND p_end 
    GROUP BY 1, 2 HAVING sum(r.spend) > 0 -- resultado pode chegar em dia sem gasto (atribuição)
  ), rk AS (
    SELECT l.*, row_number() OVER (PARTITION BY cid ORDER BY sp DESC, res DESC) AS n, count(*) OVER (PARTITION BY cid) AS qt FROM lab l
  ), oth AS (
    SELECT cid, jsonb_agg(jsonb_build_object('label', label, 'results', res, 'cost', CASE WHEN res > 0 THEN round(sp / res, 2) END) ORDER BY n) AS o
    FROM rk WHERE n > 1 GROUP BY cid
  ), goal AS (
    SELECT s.campaign_id AS cid, bool_or(s.optimization_goal = 'CONVERSATIONS') AS conv,
      bool_or(s.optimization_goal IN ('LEAD_GENERATION', 'QUALITY_LEAD')) AS lead
    FROM adsets s GROUP BY 1
  )
  SELECT b.acc, b.acc_name, b.currency, b.cid, b.cname, b.tag, b.latest, b.sp, v.res, b.imp::bigint, b.clk::bigint,
    CASE WHEN v.res > 0 THEN round(v.cost_sp / v.res, 2) END, v.label, o.o, CASE WHEN m.cid IS NOT NULL THEN 'meta' ELSE 'estimado' END, vs.situacao, coalesce(qc.ativos, 0), coalesce(qc.total, 0), coalesce(qa.ativos, 0),
    bu.daily, bu.lifetime, bu.level, bu.end_at
  FROM base b
  LEFT JOIN v_campaign_situation vs ON vs.campaign_id = b.cid
  LEFT JOIN (SELECT campaign_id, count(*) FILTER (WHERE situacao IN ('rodando', 'sem_gasto', 'com_problema', 'em_analise', 'conta_bloqueada')) AS ativos, count(*) FILTER (WHERE situacao <> 'arquivado') AS total FROM v_adset_situation GROUP BY 1) qc ON qc.campaign_id = b.cid
  LEFT JOIN (SELECT campaign_id, count(*) FILTER (WHERE ativo) AS ativos FROM v_ad_live GROUP BY 1) qa ON qa.campaign_id = b.cid
  LEFT JOIN rk m ON m.cid = b.cid AND m.n = 1
  LEFT JOIN oth o ON o.cid = b.cid
  LEFT JOIN goal g ON g.cid = b.cid
  -- Orçamento (a Meta manda em centavos): o da campanha (CBO) ou a soma dos conjuntos ligados.
  CROSS JOIN LATERAL (
    SELECT CASE WHEN cc.cbo THEN nullif(cc.daily_budget, 0) / 100 ELSE ss.daily END AS daily,
           CASE WHEN cc.cbo THEN nullif(cc.lifetime_budget, 0) / 100 ELSE ss.lifetime END AS lifetime,
           CASE WHEN cc.cbo THEN 'campanha' WHEN ss.daily IS NOT NULL OR ss.lifetime IS NOT NULL THEN 'conjuntos' END AS level,
           coalesce(cc.stop_time, ss.end_at) AS end_at
    FROM (SELECT c2.daily_budget, c2.lifetime_budget, c2.stop_time,
                 coalesce(c2.daily_budget, 0) > 0 OR coalesce(c2.lifetime_budget, 0) > 0 AS cbo
          FROM campaigns c2 WHERE c2.id = b.cid) cc
    CROSS JOIN (SELECT nullif(sum(coalesce(s.daily_budget, 0)), 0) / 100 AS daily,
                       nullif(sum(coalesce(s.lifetime_budget, 0)), 0) / 100 AS lifetime,
                       max(s.end_time) AS end_at
                FROM adsets s WHERE s.campaign_id = b.cid AND s.status = 'ACTIVE') ss
  ) bu
  CROSS JOIN LATERAL (
    SELECT CASE WHEN m.cid IS NOT NULL THEN m.res WHEN g.conv THEN b.msgs ELSE b.r_old END AS res,
      CASE WHEN m.qt > 1 THEN m.sp ELSE b.sp END AS cost_sp,
      CASE WHEN m.cid IS NOT NULL THEN m.label WHEN g.conv THEN 'Conversas iniciadas'
           WHEN g.lead OR b.objective IN ('OUTCOME_LEADS', 'LEAD_GENERATION') THEN 'Leads'
           WHEN b.objective IN ('OUTCOME_SALES', 'CONVERSIONS') THEN 'Compras' ELSE 'Resultados' END AS label
  ) v;
$function$;
REVOKE ALL ON FUNCTION campaigns_period_summary(date, date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION campaigns_period_summary(date, date) TO meta_ads_bi_app, meta_ads_bi_writer, meta_ads_bi_reader;
COMMIT;
