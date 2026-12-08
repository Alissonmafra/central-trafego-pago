-- Tela Conjuntos: todos os conjuntos das contas em gestão, com situação real e resultado oficial.
BEGIN;
-- Situação real de veiculação (o "Ativo" da Meta não basta: data vencida, conta bloqueada, campanha pausada...)
CREATE OR REPLACE VIEW v_adset_situation AS
WITH m AS (SELECT ad_account_id, max(schedule_synced_at) AS ult FROM adsets GROUP BY 1),
g AS (SELECT adset_id, max(date) FILTER (WHERE spend > 0) AS ultimo_gasto FROM adset_insights_daily WHERE date >= current_date - 60 GROUP BY 1)
SELECT s.id AS adset_id, s.campaign_id, s.ad_account_id, g.ultimo_gasto,
  CASE
    -- a conta foi atualizada e este conjunto não voltou: arquivado ou excluído na Meta
    WHEN m.ult IS NOT NULL AND (s.schedule_synced_at IS NULL OR s.schedule_synced_at < m.ult - interval '3 hours') THEN 'arquivado'
    WHEN NOT a.is_active AND s.status = 'ACTIVE' AND c.status = 'ACTIVE' THEN 'conta_bloqueada'
    WHEN s.status IS DISTINCT FROM 'ACTIVE' THEN 'pausado'
    WHEN c.status IS DISTINCT FROM 'ACTIVE' THEN 'campanha_pausada'
    WHEN s.end_time <= now() THEN 'encerrado'
    WHEN s.start_time > now() THEN 'programado'
    WHEN s.effective_status IN ('WITH_ISSUES', 'DISAPPROVED') THEN 'com_problema'
    WHEN s.effective_status IN ('IN_PROCESS', 'PENDING_REVIEW', 'PENDING_BILLING_INFO') THEN 'em_analise'
    WHEN coalesce(g.ultimo_gasto, '2000-01-01') < (now() AT TIME ZONE 'America/Sao_Paulo')::date - 1 AND coalesce(s.start_time, '2000-01-01') < now() - interval '2 days' THEN 'sem_gasto'
    ELSE 'rodando' END AS situacao
FROM adsets s JOIN ad_accounts a ON a.id = s.ad_account_id LEFT JOIN campaigns c ON c.id = s.campaign_id LEFT JOIN m ON m.ad_account_id = s.ad_account_id LEFT JOIN g ON g.adset_id = s.id;
REVOKE ALL ON v_adset_situation FROM PUBLIC;
GRANT SELECT ON v_adset_situation TO meta_ads_bi_reader, meta_ads_bi_writer, meta_ads_bi_app;

DROP FUNCTION IF EXISTS adsets_period_summary(date, date);
CREATE FUNCTION adsets_period_summary(p_start date, p_end date)
RETURNS TABLE(adset_id bigint, meta_adset_id text, adset_name text, campaign_id bigint, campaign_name text, tag text, ad_account_id bigint, meta_account_id text, account_name text, currency text,
  situacao text, ultimo_gasto date, daily_budget numeric, lifetime_budget numeric, end_time timestamptz,
  spend numeric, results numeric, cost_per_result numeric, result_label text, other_results jsonb, result_source text,
  impressions bigint, link_clicks bigint, ctr numeric, cpm numeric, anuncios_ativos bigint, anuncios_total bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH ins AS (
    SELECT i.adset_id, sum(i.spend) AS sp, sum(i.results) AS r, sum(i.impressions) AS imp, sum(i.link_clicks) AS lc
    FROM adset_insights_daily i WHERE i.date BETWEEN p_start AND p_end GROUP BY 1
  ), lab AS (
    SELECT r.adset_id, meta_result_label(r.indicator, c.objective) AS label, sum(r.results) AS v, sum(r.spend) AS s
    FROM adset_results_daily r JOIN adsets d ON d.id = r.adset_id LEFT JOIN campaigns c ON c.id = d.campaign_id
    WHERE r.date BETWEEN p_start AND p_end GROUP BY 1, 2 HAVING sum(r.spend) > 0
  ), rk AS (SELECT l.*, row_number() OVER (PARTITION BY adset_id ORDER BY s DESC, v DESC) AS n, count(*) OVER (PARTITION BY adset_id) AS qt FROM lab l),
  oth AS (SELECT adset_id, jsonb_agg(jsonb_build_object('label', label, 'results', v, 'cost', CASE WHEN v > 0 THEN round(s / v, 2) END) ORDER BY n) AS o FROM rk WHERE n > 1 GROUP BY 1)
  SELECT s.id, s.meta_adset_id, s.name, c.id, c.name, c.tag, a.id, a.meta_account_id, a.name, a.currency, v.situacao, v.ultimo_gasto,
    nullif(s.daily_budget, 0) / 100, nullif(s.lifetime_budget, 0) / 100, s.end_time,
    coalesce(i.sp, 0), coalesce(m.v, i.r, 0),
    CASE WHEN coalesce(m.v, i.r) > 0 THEN round(CASE WHEN m.qt > 1 THEN m.s ELSE i.sp END / coalesce(m.v, i.r), 2) END,
    m.label, o.o, CASE WHEN m.adset_id IS NOT NULL THEN 'meta' ELSE 'estimado' END,
    coalesce(i.imp, 0)::bigint, coalesce(i.lc, 0)::bigint,
    CASE WHEN i.imp > 0 THEN round(100.0 * i.lc / i.imp, 2) END, CASE WHEN i.imp > 0 THEN round(1000 * i.sp / i.imp, 2) END, coalesce(q.ativos, 0), coalesce(q.total, 0)
  FROM adsets s
  JOIN ad_accounts a ON a.id = s.ad_account_id AND a.is_managed
  JOIN v_adset_situation v ON v.adset_id = s.id
  LEFT JOIN campaigns c ON c.id = s.campaign_id
  LEFT JOIN ins i ON i.adset_id = s.id
  LEFT JOIN rk m ON m.adset_id = s.id AND m.n = 1
  LEFT JOIN oth o ON o.adset_id = s.id
  LEFT JOIN (SELECT l.adset_id, count(*) FILTER (WHERE l.ativo) AS ativos, count(*) AS total FROM v_ad_live l GROUP BY 1) q ON q.adset_id = s.id
  -- arquivado sem gasto no período não interessa
  WHERE v.situacao <> 'arquivado' OR i.sp > 0;
$$;
ALTER FUNCTION adsets_period_summary(date, date) OWNER TO meta_ads_bi_app;
REVOKE ALL ON FUNCTION adsets_period_summary(date, date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION adsets_period_summary(date, date) TO meta_ads_bi_reader, meta_ads_bi_writer;

-- Situação da campanha, pela situação dos conjuntos dela
CREATE OR REPLACE VIEW v_campaign_situation AS
SELECT c.id AS campaign_id, c.ad_account_id,
  CASE
    WHEN c.status IS DISTINCT FROM 'ACTIVE' THEN 'pausado'
    WHEN NOT a.is_active THEN 'conta_bloqueada'
    WHEN bool_or(v.situacao = 'rodando') THEN 'rodando'
    WHEN bool_or(v.situacao = 'com_problema') THEN 'com_problema'
    WHEN bool_or(v.situacao = 'em_analise') THEN 'em_analise'
    WHEN bool_or(v.situacao = 'sem_gasto') THEN 'sem_gasto'
    WHEN bool_or(v.situacao = 'programado') THEN 'programado'
    WHEN bool_or(v.situacao = 'encerrado') THEN 'encerrado'
    ELSE 'sem_conjunto' END AS situacao
FROM campaigns c JOIN ad_accounts a ON a.id = c.ad_account_id LEFT JOIN v_adset_situation v ON v.campaign_id = c.id GROUP BY c.id, a.is_active;
REVOKE ALL ON v_campaign_situation FROM PUBLIC;
GRANT SELECT ON v_campaign_situation TO meta_ads_bi_reader, meta_ads_bi_writer, meta_ads_bi_app;
COMMIT;
