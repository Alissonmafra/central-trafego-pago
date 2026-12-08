-- Resultado oficial da Meta por campanha/dia (campo `results` do Gerenciador), preenchido pelo
-- workflow n8n "Meta Ads Results Sync" (metaResultsSync1). O indicador diz qual é o resultado
-- conforme o objetivo da campanha (conversas, leads, compras, visitas ao perfil...).
CREATE TABLE IF NOT EXISTS campaign_results_daily (
  campaign_id bigint NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  date date NOT NULL,
  indicator text NOT NULL,
  results numeric NOT NULL DEFAULT 0,
  spend numeric NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (campaign_id, date, indicator)
);
CREATE INDEX IF NOT EXISTS idx_campaign_results_daily_date ON campaign_results_daily (date);
GRANT SELECT ON campaign_results_daily TO meta_ads_bi_reader, meta_ads_bi_writer, meta_ads_bi_app;
-- o usuário do n8n grava
GRANT INSERT, UPDATE, DELETE ON campaign_results_daily TO meta_ads_bi_app, meta_ads_bi_writer;

-- Nome do resultado em português
CREATE OR REPLACE FUNCTION meta_result_label(p_indicator text, p_objective text) RETURNS text
LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE
    WHEN p_indicator IS NULL THEN NULL
    WHEN p_indicator LIKE '%messaging_conversation_started%' THEN 'Conversas iniciadas'
    WHEN p_indicator LIKE '%messaging_first_reply%' THEN 'Novos contatos por mensagem'
    WHEN p_indicator LIKE '%fb_pixel_custom.%' THEN
      CASE WHEN split_part(p_indicator, 'fb_pixel_custom.', 2) ILIKE '%whats%' THEN 'Cliques no WhatsApp'
           WHEN p_objective IN ('OUTCOME_LEADS', 'LEAD_GENERATION') THEN 'Leads (' || split_part(p_indicator, 'fb_pixel_custom.', 2) || ')'
           ELSE 'Evento ' || split_part(p_indicator, 'fb_pixel_custom.', 2) END
    WHEN p_indicator LIKE '%purchase%' THEN 'Compras'
    WHEN p_indicator LIKE '%complete_registration%' THEN 'Cadastros'
    WHEN p_indicator ~ '(^|[:._])lead' THEN 'Leads'
    WHEN p_indicator LIKE '%subscribe%' THEN 'Inscrições'
    WHEN p_indicator LIKE '%contact%' THEN 'Contatos'
    WHEN p_indicator LIKE '%add_to_cart%' THEN 'Adições ao carrinho'
    WHEN p_indicator LIKE '%initiate%checkout%' THEN 'Checkouts iniciados'
    WHEN p_indicator LIKE '%profile_visit%' OR p_indicator LIKE '%visit_instagram_profile%' THEN 'Visitas ao perfil'
    WHEN p_indicator LIKE '%follow%' THEN 'Seguidores'
    WHEN p_indicator LIKE '%landing_page_view%' THEN 'Visualizações da página'
    WHEN p_indicator LIKE '%link_click%' THEN 'Cliques no link'
    WHEN p_indicator LIKE '%thruplay%' OR p_indicator LIKE '%video_view%' THEN 'Visualizações de vídeo'
    WHEN p_indicator LIKE '%post_engagement%' OR p_indicator LIKE '%post_interaction%' THEN 'Engajamentos'
    WHEN p_indicator LIKE '%like%' THEN 'Curtidas na página'
    WHEN p_indicator LIKE '%reach%' THEN 'Alcance'
    WHEN p_indicator LIKE '%impressions%' THEN 'Impressões'
    WHEN p_indicator LIKE '%call%' THEN 'Ligações'
    WHEN p_indicator LIKE '%fb_pixel_custom' THEN 'Conversões personalizadas'
    ELSE replace(regexp_replace(p_indicator, '^.*[:.]', ''), '_', ' ')
  END;
$$;

-- Tela Campanhas: resultado e custo pelo objetivo da campanha (igual ao Gerenciador).
-- Sem dado oficial da Meta (ex.: conta sem permissão, formulário nativo) cai no cálculo antigo.
BEGIN;
DROP FUNCTION IF EXISTS campaigns_period_summary(date, date);
CREATE FUNCTION campaigns_period_summary(p_start date, p_end date)
RETURNS TABLE(ad_account_id bigint, account_name text, currency text, campaign_id bigint, campaign_name text, tag text,
  latest_date date, spend numeric, results numeric, impressions bigint, clicks bigint, cost_per_result numeric,
  result_label text, other_results jsonb, result_source text, situacao text, conjuntos_ativos bigint, conjuntos_total bigint, anuncios_ativos bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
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
    CASE WHEN v.res > 0 THEN round(v.cost_sp / v.res, 2) END, v.label, o.o, CASE WHEN m.cid IS NOT NULL THEN 'meta' ELSE 'estimado' END, vs.situacao, coalesce(qc.ativos, 0), coalesce(qc.total, 0), coalesce(qa.ativos, 0)
  FROM base b
  LEFT JOIN v_campaign_situation vs ON vs.campaign_id = b.cid
  LEFT JOIN (SELECT campaign_id, count(*) FILTER (WHERE situacao IN ('rodando', 'sem_gasto', 'com_problema', 'em_analise', 'conta_bloqueada')) AS ativos, count(*) FILTER (WHERE situacao <> 'arquivado') AS total FROM v_adset_situation GROUP BY 1) qc ON qc.campaign_id = b.cid
  LEFT JOIN (SELECT campaign_id, count(*) FILTER (WHERE ativo) AS ativos FROM v_ad_live GROUP BY 1) qa ON qa.campaign_id = b.cid
  LEFT JOIN rk m ON m.cid = b.cid AND m.n = 1
  LEFT JOIN oth o ON o.cid = b.cid
  LEFT JOIN goal g ON g.cid = b.cid
  CROSS JOIN LATERAL (
    SELECT CASE WHEN m.cid IS NOT NULL THEN m.res WHEN g.conv THEN b.msgs ELSE b.r_old END AS res,
      CASE WHEN m.qt > 1 THEN m.sp ELSE b.sp END AS cost_sp,
      CASE WHEN m.cid IS NOT NULL THEN m.label WHEN g.conv THEN 'Conversas iniciadas'
           WHEN g.lead OR b.objective IN ('OUTCOME_LEADS', 'LEAD_GENERATION') THEN 'Leads'
           WHEN b.objective IN ('OUTCOME_SALES', 'CONVERSIONS') THEN 'Compras' ELSE 'Resultados' END AS label
  ) v;
$$;
ALTER FUNCTION campaigns_period_summary(date, date) OWNER TO meta_ads_bi_app;
REVOKE ALL ON FUNCTION campaigns_period_summary(date, date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION campaigns_period_summary(date, date) TO meta_ads_bi_reader, meta_ads_bi_writer;
COMMIT;
