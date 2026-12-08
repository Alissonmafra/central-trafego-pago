-- Resultado oficial da Meta também em conjunto e anúncio, e aplicado às tabelas diárias que
-- alimentam Visão geral, detalhe do cliente, relatórios, comparativos e WhatsApp.
--   results (contas/somatórios) = só conversas, leads, compras e conversões
--   official (linhas de campanha/conjunto/anúncio) = o resultado do objetivo, com nome
BEGIN;
CREATE TABLE IF NOT EXISTS adset_results_daily (
  adset_id bigint NOT NULL REFERENCES adsets(id) ON DELETE CASCADE, date date NOT NULL, indicator text NOT NULL,
  results numeric NOT NULL DEFAULT 0, spend numeric NOT NULL DEFAULT 0, updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (adset_id, date, indicator));
CREATE TABLE IF NOT EXISTS ad_results_daily (
  ad_id bigint NOT NULL REFERENCES ads(id) ON DELETE CASCADE, date date NOT NULL, indicator text NOT NULL,
  results numeric NOT NULL DEFAULT 0, spend numeric NOT NULL DEFAULT 0, updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (ad_id, date, indicator));
GRANT SELECT ON adset_results_daily, ad_results_daily TO meta_ads_bi_reader, meta_ads_bi_writer, meta_ads_bi_app;
GRANT INSERT, UPDATE, DELETE ON adset_results_daily, ad_results_daily TO meta_ads_bi_app, meta_ads_bi_writer;

CREATE OR REPLACE FUNCTION meta_result_is_conversion(p text) RETURNS boolean LANGUAGE sql IMMUTABLE AS $$
  SELECT p ~ 'messaging|lead|purchase|fb_pixel_custom|registration|contact|checkout|cart|subscribe' $$;

-- WhatsApp vem antes de "leads": campanha de Leads com destino WhatsApp conta conversas
CREATE OR REPLACE FUNCTION campaign_result_channel(p_campaign_id bigint) RETURNS text LANGUAGE sql STABLE AS $$
  SELECT channel FROM (
    SELECT CASE
        WHEN s.optimization_goal = 'CONVERSATIONS' THEN 'whatsapp'
        WHEN s.optimization_goal = 'LEAD_GENERATION' OR c.objective IN ('OUTCOME_LEADS','LEAD_GENERATION') THEN 'leads'
        WHEN c.objective = 'OUTCOME_SALES' OR s.optimization_goal IN ('OFFSITE_CONVERSIONS','VALUE') THEN 'vendas'
        WHEN s.destination_type LIKE '%WHATSAPP%' THEN 'whatsapp' ELSE NULL END AS channel, count(*) AS c
    FROM adsets s JOIN campaigns c ON c.id = s.campaign_id WHERE s.campaign_id = p_campaign_id GROUP BY 1) x
  WHERE channel IS NOT NULL ORDER BY c DESC, channel LIMIT 1 $$;

-- Total de conversões oficiais da linha; NULL = a Meta não informou (mantém o cálculo antigo)
CREATE OR REPLACE FUNCTION official_day(p_level text, p_id bigint, p_date date) RETURNS numeric LANGUAGE plpgsql STABLE SET search_path = public AS $$
DECLARE n int; v numeric;
BEGIN
  IF p_level = 'campaign' THEN
    SELECT count(*), coalesce(sum(results) FILTER (WHERE meta_result_is_conversion(indicator)), 0) INTO n, v FROM campaign_results_daily WHERE campaign_id = p_id AND date = p_date;
  ELSIF p_level = 'adset' THEN
    SELECT count(*), coalesce(sum(results) FILTER (WHERE meta_result_is_conversion(indicator)), 0) INTO n, v FROM adset_results_daily WHERE adset_id = p_id AND date = p_date;
  ELSE
    SELECT count(*), coalesce(sum(results) FILTER (WHERE meta_result_is_conversion(indicator)), 0) INTO n, v FROM ad_results_daily WHERE ad_id = p_id AND date = p_date;
  END IF;
  IF n > 0 THEN RETURN v; END IF;
  -- dia já fechado, sem linha oficial, numa campanha/conjunto/anúncio que a Meta informa nos outros dias: 0 resultado
  IF p_date < current_date AND (
     (p_level = 'campaign' AND EXISTS (SELECT 1 FROM campaign_results_daily WHERE campaign_id = p_id AND date BETWEEN p_date - 30 AND p_date + 30))
  OR (p_level = 'adset' AND EXISTS (SELECT 1 FROM adset_results_daily WHERE adset_id = p_id AND date BETWEEN p_date - 30 AND p_date + 30))
  OR (p_level = 'ad' AND EXISTS (SELECT 1 FROM ad_results_daily WHERE ad_id = p_id AND date BETWEEN p_date - 30 AND p_date + 30))) THEN RETURN 0; END IF;
  RETURN NULL;
END $$;

-- As sincronizações regravam a linha a cada hora; o gatilho mantém o número oficial
CREATE OR REPLACE FUNCTION trg_official_results() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE v numeric;
BEGIN
  v := official_day(TG_ARGV[0], CASE TG_ARGV[0] WHEN 'campaign' THEN (to_jsonb(NEW)->>'campaign_id')::bigint WHEN 'adset' THEN (to_jsonb(NEW)->>'adset_id')::bigint ELSE (to_jsonb(NEW)->>'ad_id')::bigint END, NEW.date);
  IF v IS NOT NULL THEN
    NEW.results := v;
    NEW.cost_per_result := CASE WHEN v > 0 THEN round(NEW.spend / v, 4) END;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS official_results ON campaign_insights_daily;
CREATE TRIGGER official_results BEFORE INSERT OR UPDATE ON campaign_insights_daily FOR EACH ROW EXECUTE FUNCTION trg_official_results('campaign');
DROP TRIGGER IF EXISTS official_results ON adset_insights_daily;
CREATE TRIGGER official_results BEFORE INSERT OR UPDATE ON adset_insights_daily FOR EACH ROW EXECUTE FUNCTION trg_official_results('adset');
DROP TRIGGER IF EXISTS official_results ON ad_insights_daily;
CREATE TRIGGER official_results BEFORE INSERT OR UPDATE ON ad_insights_daily FOR EACH ROW EXECUTE FUNCTION trg_official_results('ad');

-- Chamado no fim da sincronização: leva o número oficial para as linhas já gravadas
CREATE OR REPLACE FUNCTION apply_meta_results(p_days int) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE a int; b int; c int;
BEGIN
  UPDATE campaign_insights_daily i SET results = o.v FROM (SELECT campaign_id, date, coalesce(sum(results) FILTER (WHERE meta_result_is_conversion(indicator)), 0) AS v FROM campaign_results_daily WHERE date >= current_date - p_days GROUP BY 1, 2) o
    WHERE i.campaign_id = o.campaign_id AND i.date = o.date AND i.results IS DISTINCT FROM o.v; GET DIAGNOSTICS a = ROW_COUNT;
  UPDATE adset_insights_daily i SET results = o.v FROM (SELECT adset_id, date, coalesce(sum(results) FILTER (WHERE meta_result_is_conversion(indicator)), 0) AS v FROM adset_results_daily WHERE date >= current_date - p_days GROUP BY 1, 2) o
    WHERE i.adset_id = o.adset_id AND i.date = o.date AND i.results IS DISTINCT FROM o.v; GET DIAGNOSTICS b = ROW_COUNT;
  UPDATE ad_insights_daily i SET results = o.v FROM (SELECT ad_id, date, coalesce(sum(results) FILTER (WHERE meta_result_is_conversion(indicator)), 0) AS v FROM ad_results_daily WHERE date >= current_date - p_days GROUP BY 1, 2) o
    WHERE i.ad_id = o.ad_id AND i.date = o.date AND i.results IS DISTINCT FROM o.v; GET DIAGNOSTICS c = ROW_COUNT;
  UPDATE campaign_insights_daily i SET results = 0 WHERE i.date BETWEEN current_date - p_days AND current_date - 1 AND coalesce(i.results, 0) <> 0
    AND NOT EXISTS (SELECT 1 FROM campaign_results_daily o WHERE o.campaign_id = i.campaign_id AND o.date = i.date)
    AND EXISTS (SELECT 1 FROM campaign_results_daily o WHERE o.campaign_id = i.campaign_id AND o.date BETWEEN i.date - 30 AND i.date + 30);
  UPDATE adset_insights_daily i SET results = 0 WHERE i.date BETWEEN current_date - p_days AND current_date - 1 AND coalesce(i.results, 0) <> 0
    AND NOT EXISTS (SELECT 1 FROM adset_results_daily o WHERE o.adset_id = i.adset_id AND o.date = i.date)
    AND EXISTS (SELECT 1 FROM adset_results_daily o WHERE o.adset_id = i.adset_id AND o.date BETWEEN i.date - 30 AND i.date + 30);
  UPDATE ad_insights_daily i SET results = 0 WHERE i.date BETWEEN current_date - p_days AND current_date - 1 AND coalesce(i.results, 0) <> 0
    AND NOT EXISTS (SELECT 1 FROM ad_results_daily o WHERE o.ad_id = i.ad_id AND o.date = i.date)
    AND EXISTS (SELECT 1 FROM ad_results_daily o WHERE o.ad_id = i.ad_id AND o.date BETWEEN i.date - 30 AND i.date + 30);
  RETURN format('campanhas %s, conjuntos %s, anúncios %s', a, b, c);
END $$;
REVOKE ALL ON FUNCTION apply_meta_results(int) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION apply_meta_results(int) TO meta_ads_bi_app, meta_ads_bi_writer;

-- Resultado do objetivo no período, para as linhas das tabelas e relatórios: {label, value, cost, others}
CREATE OR REPLACE FUNCTION official_result(p_level text, p_id bigint, p_start date, p_end date) RETURNS jsonb LANGUAGE sql STABLE SET search_path = public AS $$
  WITH raw AS (
    SELECT r.indicator, r.results, r.spend, c.objective FROM campaign_results_daily r JOIN campaigns c ON c.id = r.campaign_id WHERE p_level = 'campaign' AND r.campaign_id = p_id AND r.date BETWEEN p_start AND p_end
    UNION ALL SELECT r.indicator, r.results, r.spend, c.objective FROM adset_results_daily r JOIN adsets s ON s.id = r.adset_id LEFT JOIN campaigns c ON c.id = s.campaign_id WHERE p_level = 'adset' AND r.adset_id = p_id AND r.date BETWEEN p_start AND p_end
    UNION ALL SELECT r.indicator, r.results, r.spend, c.objective FROM ad_results_daily r JOIN ads d ON d.id = r.ad_id LEFT JOIN campaigns c ON c.id = d.campaign_id WHERE p_level = 'ad' AND r.ad_id = p_id AND r.date BETWEEN p_start AND p_end
  ), lab AS (SELECT meta_result_label(indicator, objective) AS label, sum(results) AS v, sum(spend) AS s FROM raw GROUP BY 1 HAVING sum(spend) > 0)
  SELECT jsonb_agg(jsonb_build_object('label', label, 'value', v, 'cost', CASE WHEN v > 0 THEN round(s / v, 2) END) ORDER BY s DESC, v DESC) FROM lab $$;
GRANT EXECUTE ON FUNCTION official_result(text, bigint, date, date) TO meta_ads_bi_reader, meta_ads_bi_writer, meta_ads_bi_app;
REVOKE EXECUTE ON FUNCTION official_result(text, bigint, date, date), official_day(text, bigint, date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION official_day(text, bigint, date) TO meta_ads_bi_reader, meta_ads_bi_writer, meta_ads_bi_app;

-- Uma chamada por tela: resultado do objetivo de todas as campanhas/conjuntos/anúncios da conta
CREATE OR REPLACE FUNCTION account_official_results(p_account_id bigint, p_level text, p_start date, p_end date) RETURNS TABLE(entity_id bigint, official jsonb)
LANGUAGE sql STABLE SET search_path = public AS $$
  WITH raw AS (
    SELECT r.campaign_id AS eid, r.indicator, r.results, r.spend, c.objective FROM campaign_results_daily r JOIN campaigns c ON c.id = r.campaign_id WHERE p_level = 'campaign' AND c.ad_account_id = p_account_id AND r.date BETWEEN p_start AND p_end
    UNION ALL SELECT r.adset_id, r.indicator, r.results, r.spend, c.objective FROM adset_results_daily r JOIN adsets s ON s.id = r.adset_id LEFT JOIN campaigns c ON c.id = s.campaign_id WHERE p_level = 'adset' AND s.ad_account_id = p_account_id AND r.date BETWEEN p_start AND p_end
    UNION ALL SELECT r.ad_id, r.indicator, r.results, r.spend, c.objective FROM ad_results_daily r JOIN ads d ON d.id = r.ad_id LEFT JOIN campaigns c ON c.id = d.campaign_id WHERE p_level = 'ad' AND d.ad_account_id = p_account_id AND r.date BETWEEN p_start AND p_end
  ), lab AS (SELECT eid, meta_result_label(indicator, objective) AS label, sum(results) AS v, sum(spend) AS s FROM raw GROUP BY 1, 2 HAVING sum(spend) > 0)
  SELECT eid, jsonb_agg(jsonb_build_object('label', label, 'value', v, 'cost', CASE WHEN v > 0 THEN round(s / v, 2) END) ORDER BY s DESC, v DESC) FROM lab GROUP BY 1 $$;
REVOKE EXECUTE ON FUNCTION account_official_results(bigint, text, date, date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION account_official_results(bigint, text, date, date) TO meta_ads_bi_reader, meta_ads_bi_writer, meta_ads_bi_app;
COMMIT;
