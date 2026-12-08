-- Google Ads: situação real de entrega, resultado por tipo de conversão, status da conta e contagens.
-- Espelha o que existe para Meta Ads (account_status.sql, adsets_period_summary.sql, ad_counts.sql, ad_schedules.sql).
-- Alimentado de hora em hora pelo fluxo n8n/google_live_sync.json.
BEGIN;
ALTER TABLE google_ads_accounts ADD COLUMN IF NOT EXISTS live_synced_at timestamptz, ADD COLUMN IF NOT EXISTS live_status text, ADD COLUMN IF NOT EXISTS live_error text;
ALTER TABLE google_campaigns ADD COLUMN IF NOT EXISTS primary_status text, ADD COLUMN IF NOT EXISTS primary_reasons text[], ADD COLUMN IF NOT EXISTS start_time timestamptz,
  ADD COLUMN IF NOT EXISTS end_time timestamptz, ADD COLUMN IF NOT EXISTS total_budget numeric, ADD COLUMN IF NOT EXISTS live_synced_at timestamptz;
ALTER TABLE google_ad_groups ADD COLUMN IF NOT EXISTS primary_status text, ADD COLUMN IF NOT EXISTS primary_reasons text[], ADD COLUMN IF NOT EXISTS live_synced_at timestamptz;
ALTER TABLE google_ads ADD COLUMN IF NOT EXISTS primary_status text, ADD COLUMN IF NOT EXISTS primary_reasons text[], ADD COLUMN IF NOT EXISTS approval_status text, ADD COLUMN IF NOT EXISTS live_synced_at timestamptz;
CREATE TABLE IF NOT EXISTS google_campaign_conversions_daily (
  campaign_id bigint NOT NULL REFERENCES google_campaigns(id) ON DELETE CASCADE, date date NOT NULL, action_name text NOT NULL, category text,
  conversions numeric NOT NULL, conversions_value numeric, updated_at timestamptz DEFAULT now(), PRIMARY KEY (campaign_id, date, action_name));
CREATE TABLE IF NOT EXISTS google_ad_group_conversions_daily (
  ad_group_id bigint NOT NULL REFERENCES google_ad_groups(id) ON DELETE CASCADE, date date NOT NULL, action_name text NOT NULL, category text,
  conversions numeric NOT NULL, conversions_value numeric, updated_at timestamptz DEFAULT now(), PRIMARY KEY (ad_group_id, date, action_name));
REVOKE ALL ON google_campaign_conversions_daily, google_ad_group_conversions_daily FROM PUBLIC;
GRANT SELECT ON google_campaign_conversions_daily, google_ad_group_conversions_daily TO meta_ads_bi_reader, meta_ads_bi_writer;
GRANT SELECT, INSERT, UPDATE, DELETE ON google_campaign_conversions_daily, google_ad_group_conversions_daily TO meta_ads_bi_app;

-- ---------------------------------------------------------------- sincronização
CREATE OR REPLACE FUNCTION google_conversions_save(p_account bigint, p_level text, p jsonb, p_from date, p_to date) RETURNS int
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n int := 0;
BEGIN
  IF p IS NULL OR p ? 'error' OR p ? 'nextPageToken' THEN RETURN -1; END IF; -- resposta incompleta: mantém o que já tem
  IF p_level = 'campaign' THEN
    DELETE FROM google_campaign_conversions_daily d USING google_campaigns c WHERE c.id = d.campaign_id AND c.google_ads_account_id = p_account AND d.date BETWEEN p_from AND p_to;
    INSERT INTO google_campaign_conversions_daily (campaign_id, date, action_name, category, conversions, conversions_value)
    SELECT c.id, (r->'segments'->>'date')::date, coalesce(r->'segments'->>'conversionActionName', '?'), max(r->'segments'->>'conversionActionCategory'),
      sum((r->'metrics'->>'conversions')::numeric), sum((r->'metrics'->>'conversionsValue')::numeric)
    FROM jsonb_array_elements(coalesce(p->'results', '[]')) r JOIN google_campaigns c ON c.google_ads_account_id = p_account AND c.google_campaign_id = r->'campaign'->>'id'
    GROUP BY 1, 2, 3 HAVING sum((r->'metrics'->>'conversions')::numeric) <> 0;
  ELSE
    DELETE FROM google_ad_group_conversions_daily d USING google_ad_groups g, google_campaigns c WHERE g.id = d.ad_group_id AND c.id = g.google_campaign_id AND c.google_ads_account_id = p_account AND d.date BETWEEN p_from AND p_to;
    INSERT INTO google_ad_group_conversions_daily (ad_group_id, date, action_name, category, conversions, conversions_value)
    SELECT g.id, (r->'segments'->>'date')::date, coalesce(r->'segments'->>'conversionActionName', '?'), max(r->'segments'->>'conversionActionCategory'),
      sum((r->'metrics'->>'conversions')::numeric), sum((r->'metrics'->>'conversionsValue')::numeric)
    FROM jsonb_array_elements(coalesce(p->'results', '[]')) r JOIN google_campaigns c ON c.google_ads_account_id = p_account AND c.google_campaign_id = r->'campaign'->>'id'
    JOIN google_ad_groups g ON g.google_campaign_id = c.id AND g.google_ad_group_id = r->'adGroup'->>'id'
    GROUP BY 1, 2, 3 HAVING sum((r->'metrics'->>'conversions')::numeric) <> 0;
  END IF;
  GET DIAGNOSTICS n = ROW_COUNT;
  -- conversão chega com atraso no dia do clique: o total do dia acompanha a soma das ações
  IF p_level = 'campaign' THEN
    INSERT INTO google_campaign_insights_daily (campaign_id, date, spend, impressions, clicks, conversions, conversions_value)
    SELECT d.campaign_id, d.date, 0, 0, 0, round(sum(d.conversions), 2), round(sum(d.conversions_value), 2) FROM google_campaign_conversions_daily d JOIN google_campaigns c ON c.id = d.campaign_id
    WHERE c.google_ads_account_id = p_account AND d.date BETWEEN p_from AND p_to GROUP BY 1, 2
    ON CONFLICT (campaign_id, date) DO UPDATE SET conversions = EXCLUDED.conversions, conversions_value = EXCLUDED.conversions_value,
      cost_per_conversion = CASE WHEN EXCLUDED.conversions > 0 THEN google_campaign_insights_daily.spend / EXCLUDED.conversions END
      WHERE abs(coalesce(google_campaign_insights_daily.conversions, 0) - EXCLUDED.conversions) > 0.01;
  ELSE
    INSERT INTO google_ad_group_insights_daily (ad_group_id, date, spend, impressions, clicks, conversions, conversions_value)
    SELECT d.ad_group_id, d.date, 0, 0, 0, round(sum(d.conversions), 2), round(sum(d.conversions_value), 2) FROM google_ad_group_conversions_daily d JOIN google_ad_groups g ON g.id = d.ad_group_id JOIN google_campaigns c ON c.id = g.google_campaign_id
    WHERE c.google_ads_account_id = p_account AND d.date BETWEEN p_from AND p_to GROUP BY 1, 2
    ON CONFLICT (ad_group_id, date) DO UPDATE SET conversions = EXCLUDED.conversions, conversions_value = EXCLUDED.conversions_value,
      cost_per_conversion = CASE WHEN EXCLUDED.conversions > 0 THEN google_ad_group_insights_daily.spend / EXCLUDED.conversions END
      WHERE abs(coalesce(google_ad_group_insights_daily.conversions, 0) - EXCLUDED.conversions) > 0.01;
  END IF;
  RETURN n;
END $$;

CREATE OR REPLACE FUNCTION google_live_sync(p_account bigint, p_camp jsonb, p_groups jsonb, p_ads jsonb, p_conv jsonb, p_conv_g jsonb, p_from date, p_to date) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE tz text; nc int := 0; ng int := 0; na int := 0; err text; code text;
BEGIN
  SELECT coalesce(time_zone, 'America/Sao_Paulo') INTO tz FROM google_ads_accounts WHERE id = p_account;
  IF p_camp IS NULL OR p_camp ? 'error' THEN
    err := coalesce(p_camp #>> '{error,message}', 'sem resposta');
    SELECT string_agg(v #>> '{}', ',') INTO code FROM jsonb_path_query(coalesce(p_camp, '{}'), '$.error.details[*].errors[*].errorCode.*') v;
    UPDATE google_ads_accounts SET live_error = left(coalesce(code || ': ', '') || err, 300),
      -- só marca a conta como parada quando o Google diz isso; falha de rede não conta
      live_status = CASE WHEN code ~ 'CUSTOMER_NOT_ENABLED' THEN 'SUSPENDED' ELSE live_status END WHERE id = p_account;
    RETURN jsonb_build_object('erro', err);
  END IF;
  UPDATE google_ads_accounts SET live_error = NULL, live_synced_at = now(), live_status = coalesce(p_camp #>> '{results,0,customer,status}', live_status) WHERE id = p_account;

  INSERT INTO google_campaigns (google_ads_account_id, google_campaign_id, name, status, advertising_channel_type, bidding_strategy_type, budget_amount, budget_type,
    primary_status, primary_reasons, start_time, end_time, total_budget, live_synced_at)
  SELECT p_account, r->'campaign'->>'id', r->'campaign'->>'name', r->'campaign'->>'status', r->'campaign'->>'advertisingChannelType', r->'campaign'->>'biddingStrategyType',
    (r #>> '{campaignBudget,amountMicros}')::numeric / 1000000, r #>> '{campaignBudget,type}', r->'campaign'->>'primaryStatus',
    ARRAY(SELECT jsonb_array_elements_text(coalesce(r->'campaign'->'primaryStatusReasons', '[]'))),
    (r->'campaign'->>'startDateTime')::timestamp AT TIME ZONE tz,
    CASE WHEN (r->'campaign'->>'endDateTime') < '2037' THEN (r->'campaign'->>'endDateTime')::timestamp AT TIME ZONE tz END,
    nullif((r #>> '{campaignBudget,totalAmountMicros}')::numeric, 0) / 1000000, now()
  FROM jsonb_array_elements(coalesce(p_camp->'results', '[]')) r
  ON CONFLICT (google_ads_account_id, google_campaign_id) DO UPDATE SET name = EXCLUDED.name, status = EXCLUDED.status, advertising_channel_type = EXCLUDED.advertising_channel_type,
    bidding_strategy_type = EXCLUDED.bidding_strategy_type, budget_amount = EXCLUDED.budget_amount, budget_type = EXCLUDED.budget_type, primary_status = EXCLUDED.primary_status,
    primary_reasons = EXCLUDED.primary_reasons, start_time = EXCLUDED.start_time, end_time = EXCLUDED.end_time, total_budget = EXCLUDED.total_budget, live_synced_at = now(), updated_at = now();
  GET DIAGNOSTICS nc = ROW_COUNT;

  IF p_groups IS NOT NULL AND NOT p_groups ? 'error' THEN
    INSERT INTO google_ad_groups (google_campaign_id, google_ad_group_id, name, status, primary_status, primary_reasons, live_synced_at)
    SELECT c.id, r->'adGroup'->>'id', r->'adGroup'->>'name', r->'adGroup'->>'status', r->'adGroup'->>'primaryStatus',
      ARRAY(SELECT jsonb_array_elements_text(coalesce(r->'adGroup'->'primaryStatusReasons', '[]'))), now()
    FROM jsonb_array_elements(coalesce(p_groups->'results', '[]')) r JOIN google_campaigns c ON c.google_ads_account_id = p_account AND c.google_campaign_id = r->'campaign'->>'id'
    ON CONFLICT (google_campaign_id, google_ad_group_id) DO UPDATE SET name = EXCLUDED.name, status = EXCLUDED.status, primary_status = EXCLUDED.primary_status,
      primary_reasons = EXCLUDED.primary_reasons, live_synced_at = now(), updated_at = now();
    GET DIAGNOSTICS ng = ROW_COUNT;
    IF NOT p_groups ? 'nextPageToken' THEN -- não voltou: foi removido no Google
      UPDATE google_ad_groups g SET status = 'REMOVED', updated_at = now() FROM google_campaigns c
      WHERE c.id = g.google_campaign_id AND c.google_ads_account_id = p_account AND g.status <> 'REMOVED' AND g.live_synced_at IS DISTINCT FROM now();
    END IF;
  END IF;

  IF p_ads IS NOT NULL AND NOT p_ads ? 'error' THEN
    INSERT INTO google_ads (google_ad_group_id, google_ad_id, ad_type, status, primary_status, primary_reasons, approval_status, live_synced_at)
    SELECT g.id, r #>> '{adGroupAd,ad,id}', r #>> '{adGroupAd,ad,type}', r #>> '{adGroupAd,status}', r #>> '{adGroupAd,primaryStatus}',
      ARRAY(SELECT jsonb_array_elements_text(coalesce(r #> '{adGroupAd,primaryStatusReasons}', '[]'))), r #>> '{adGroupAd,policySummary,approvalStatus}', now()
    FROM jsonb_array_elements(coalesce(p_ads->'results', '[]')) r JOIN google_campaigns c ON c.google_ads_account_id = p_account AND c.google_campaign_id = r->'campaign'->>'id'
    JOIN google_ad_groups g ON g.google_campaign_id = c.id AND g.google_ad_group_id = r->'adGroup'->>'id'
    ON CONFLICT (google_ad_group_id, google_ad_id) DO UPDATE SET status = EXCLUDED.status, primary_status = EXCLUDED.primary_status, primary_reasons = EXCLUDED.primary_reasons,
      approval_status = EXCLUDED.approval_status, live_synced_at = now(), updated_at = now();
    GET DIAGNOSTICS na = ROW_COUNT;
    IF NOT p_ads ? 'nextPageToken' THEN
      UPDATE google_ads d SET status = 'REMOVED', updated_at = now() FROM google_ad_groups g, google_campaigns c
      WHERE g.id = d.google_ad_group_id AND c.id = g.google_campaign_id AND c.google_ads_account_id = p_account AND d.status <> 'REMOVED' AND d.live_synced_at IS DISTINCT FROM now();
    END IF;
  END IF;

  RETURN jsonb_build_object('conta', p_account, 'campanhas', nc, 'grupos', ng, 'anuncios', na,
    'conv_campanha', google_conversions_save(p_account, 'campaign', p_conv, p_from, p_to), 'conv_grupo', google_conversions_save(p_account, 'group', p_conv_g, p_from, p_to));
END $$;
REVOKE ALL ON FUNCTION google_conversions_save(bigint, text, jsonb, date, date), google_live_sync(bigint, jsonb, jsonb, jsonb, jsonb, jsonb, date, date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION google_conversions_save(bigint, text, jsonb, date, date), google_live_sync(bigint, jsonb, jsonb, jsonb, jsonb, jsonb, date, date) TO meta_ads_bi_app;

-- ---------------------------------------------------------------- textos
CREATE OR REPLACE FUNCTION google_conversion_label(p_category text, p_name text) RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE
    WHEN p_name ~* 'whats|wpp' THEN 'WhatsApp'
    WHEN p_name ~* 'conversation started|conversa' AND p_name !~* 'convers[aã]o|conversion' THEN 'Conversas por mensagem'
    WHEN p_category = 'PHONE_CALL_LEAD' OR p_name ~* '\mcalls?\M|liga[cç]|telefone' THEN 'Ligações'
    WHEN p_category = 'SUBMIT_LEAD_FORM' THEN 'Formulários'
    WHEN p_category IN ('LEAD', 'IMPORTED_LEAD', 'QUALIFIED_LEAD', 'CONVERTED_LEAD') THEN 'Leads'
    WHEN p_category = 'PURCHASE' THEN 'Compras'
    WHEN p_category = 'ADD_TO_CART' THEN 'Carrinhos'
    WHEN p_category = 'BEGIN_CHECKOUT' THEN 'Inícios de compra'
    WHEN p_category = 'SIGNUP' THEN 'Cadastros'
    WHEN p_category = 'BOOK_APPOINTMENT' THEN 'Agendamentos'
    WHEN p_category = 'REQUEST_QUOTE' THEN 'Pedidos de orçamento'
    WHEN p_category = 'GET_DIRECTIONS' THEN 'Rotas'
    WHEN p_category = 'PAGE_VIEW' THEN 'Visitas à página'
    WHEN p_category = 'ENGAGEMENT' THEN 'Engajamentos'
    WHEN p_category = 'CONTACT' THEN 'Contatos'
    ELSE 'Outras conversões' END $$;

-- motivo que o próprio Google dá para limitar ou impedir a entrega (o que não tem tradução fica de fora)
CREATE OR REPLACE FUNCTION google_reason_labels(p text[]) RETURNS text[] LANGUAGE sql IMMUTABLE AS $$
  SELECT coalesce(array_agg(DISTINCT l), '{}') FROM (SELECT CASE r
    WHEN 'BUDGET_CONSTRAINED' THEN 'Limitada pelo orçamento'
    WHEN 'BUDGET_MISCONFIGURED' THEN 'Orçamento mal configurado'
    WHEN 'SEARCH_VOLUME_LIMITED' THEN 'Pouco volume de busca'
    WHEN 'HAS_ADS_LIMITED_BY_POLICY' THEN 'Anúncio limitado por política'
    WHEN 'MOST_ADS_UNDER_REVIEW' THEN 'Anúncios em análise'
    WHEN 'HAS_ADS_DISAPPROVED' THEN 'Tem anúncio reprovado'
    WHEN 'HAS_ASSET_GROUPS_DISAPPROVED' THEN 'Tem grupo de recursos reprovado'
    WHEN 'HAS_ASSET_GROUPS_LIMITED_BY_POLICY' THEN 'Grupo de recursos limitado por política'
    WHEN 'BIDDING_STRATEGY_LEARNING' THEN 'Lances em aprendizado'
    WHEN 'BIDDING_STRATEGY_LIMITED' THEN 'Limitada pela estratégia de lances'
    WHEN 'BIDDING_STRATEGY_CONSTRAINED' THEN 'Limitada pela meta de lances'
    WHEN 'BIDDING_STRATEGY_MISCONFIGURED' THEN 'Lances mal configurados'
    WHEN 'NO_KEYWORDS' THEN 'Sem palavras-chave'
    WHEN 'KEYWORDS_PAUSED' THEN 'Palavras-chave pausadas'
    WHEN 'HAS_ALL_KEYWORDS_PAUSED' THEN 'Palavras-chave pausadas'
    WHEN 'NO_AD_GROUPS' THEN 'Sem grupo de anúncios'
    WHEN 'AD_GROUPS_PAUSED' THEN 'Grupos de anúncios pausados'
    WHEN 'NO_AD_GROUP_ADS' THEN 'Sem anúncio'
    WHEN 'NO_ADS' THEN 'Sem anúncio'
    WHEN 'AD_GROUP_ADS_PAUSED' THEN 'Anúncios pausados'
    WHEN 'HAS_ALL_ADS_PAUSED' THEN 'Anúncios pausados'
    WHEN 'AD_GROUP_AD_APPROVED_LABELED' THEN 'Anúncio limitado por política'
    WHEN 'AD_GROUP_AD_DISAPPROVED' THEN 'Anúncio reprovado'
    WHEN 'AD_GROUP_AD_POOR_QUALITY' THEN 'Qualidade baixa do anúncio'
    WHEN 'NO_ASSET_GROUPS' THEN 'Sem grupo de recursos'
    WHEN 'ASSET_GROUPS_PAUSED' THEN 'Grupos de recursos pausados'
    WHEN 'MISSING_LEAD_FORM_EXTENSION' THEN 'Falta o formulário de lead'
    WHEN 'MISSING_CALL_EXTENSION' THEN 'Falta o recurso de ligação'
    WHEN 'LEAD_FORM_EXTENSION_DISAPPROVED' THEN 'Formulário de lead reprovado'
    WHEN 'CALL_EXTENSION_DISAPPROVED' THEN 'Recurso de ligação reprovado'
    WHEN 'NO_MOBILE_APPLICATION_AD_GROUP_CRITERIA' THEN NULL
    END AS l FROM unnest(p) r) x WHERE l IS NOT NULL $$;

-- ---------------------------------------------------------------- situação real
CREATE OR REPLACE VIEW v_google_ad_group_situation AS
WITH p AS (SELECT (now() AT TIME ZONE 'America/Sao_Paulo')::date AS hoje),
g AS (SELECT ad_group_id, max(date) FILTER (WHERE impressions > 0) AS ultima FROM google_ad_group_insights_daily WHERE date >= current_date - 60 GROUP BY 1)
SELECT s.id AS ad_group_id, c.id AS campaign_id, a.id AS google_ads_account_id, g.ultima AS ultima_veiculacao,
  CASE
    WHEN s.status = 'REMOVED' OR c.status = 'REMOVED' THEN 'arquivado'
    WHEN s.status = 'ENABLED' AND c.status = 'ENABLED' AND coalesce(a.live_status, a.status) <> 'ENABLED' THEN 'conta_bloqueada'
    WHEN s.status IS DISTINCT FROM 'ENABLED' THEN 'pausado'
    WHEN c.status IS DISTINCT FROM 'ENABLED' THEN 'campanha_pausada'
    WHEN c.end_time <= now() OR c.primary_status = 'ENDED' THEN 'encerrado'
    WHEN c.start_time > now() THEN 'programado'
    WHEN s.primary_status IN ('NOT_ELIGIBLE', 'MISCONFIGURED') OR c.primary_status IN ('NOT_ELIGIBLE', 'MISCONFIGURED') THEN 'com_problema'
    WHEN s.primary_status = 'PENDING' THEN 'em_analise'
    WHEN coalesce(g.ultima, '2000-01-01') < p.hoje - 2 AND coalesce(c.start_time, '2000-01-01') < now() - interval '2 days' AND s.created_at < now() - interval '2 days' THEN 'sem_gasto'
    ELSE 'rodando' END AS situacao
FROM google_ad_groups s JOIN google_campaigns c ON c.id = s.google_campaign_id JOIN google_ads_accounts a ON a.id = c.google_ads_account_id CROSS JOIN p LEFT JOIN g ON g.ad_group_id = s.id;

CREATE OR REPLACE VIEW v_google_campaign_situation AS
WITH p AS (SELECT (now() AT TIME ZONE 'America/Sao_Paulo')::date AS hoje),
i AS (SELECT campaign_id, max(date) FILTER (WHERE impressions > 0) AS ultima FROM google_campaign_insights_daily WHERE date >= current_date - 60 GROUP BY 1),
s AS (SELECT campaign_id, count(*) FILTER (WHERE situacao NOT IN ('arquivado', 'pausado')) AS ligados FROM v_google_ad_group_situation GROUP BY 1)
SELECT c.id AS campaign_id, c.google_ads_account_id, i.ultima AS ultima_veiculacao,
  CASE
    WHEN c.status = 'REMOVED' THEN 'arquivado'
    WHEN c.status IS DISTINCT FROM 'ENABLED' THEN 'pausado'
    WHEN coalesce(a.live_status, a.status) <> 'ENABLED' THEN 'conta_bloqueada'
    WHEN c.end_time <= now() OR c.primary_status = 'ENDED' THEN 'encerrado'
    WHEN c.start_time > now() THEN 'programado'
    WHEN c.advertising_channel_type IN ('SEARCH', 'DISPLAY', 'SHOPPING', 'VIDEO', 'DEMAND_GEN') AND coalesce(s.ligados, 0) = 0 THEN 'sem_conjunto'
    WHEN c.primary_status IN ('NOT_ELIGIBLE', 'MISCONFIGURED') THEN 'com_problema'
    WHEN c.primary_status = 'PENDING' THEN 'em_analise'
    WHEN coalesce(i.ultima, '2000-01-01') < p.hoje - 2 AND coalesce(c.start_time, '2000-01-01') < now() - interval '2 days' THEN 'sem_gasto'
    ELSE 'rodando' END AS situacao
FROM google_campaigns c JOIN google_ads_accounts a ON a.id = c.google_ads_account_id CROSS JOIN p LEFT JOIN i ON i.campaign_id = c.id LEFT JOIN s ON s.campaign_id = c.id;

CREATE OR REPLACE VIEW v_google_ad_live AS
SELECT d.id AS ad_id, v.ad_group_id, v.campaign_id, v.google_ads_account_id, d.status <> 'REMOVED' AS existe,
  (v.situacao IN ('rodando', 'sem_gasto', 'com_problema', 'em_analise', 'conta_bloqueada') AND d.status = 'ENABLED') AS ativo,
  (v.situacao = 'rodando' AND d.status = 'ENABLED' AND coalesce(d.primary_status, 'ELIGIBLE') IN ('ELIGIBLE', 'LIMITED', 'LEARNING')) AS rodando,
  (d.status = 'ENABLED' AND d.approval_status = 'DISAPPROVED' AND v.situacao IN ('rodando', 'sem_gasto', 'com_problema')) AS reprovado
FROM google_ads d JOIN v_google_ad_group_situation v ON v.ad_group_id = d.google_ad_group_id;

CREATE OR REPLACE VIEW v_google_account_counts AS
WITH c AS (SELECT google_ads_account_id, count(*) FILTER (WHERE situacao IN ('rodando', 'sem_gasto', 'com_problema', 'em_analise', 'conta_bloqueada')) AS ca, count(*) FILTER (WHERE situacao = 'rodando') AS cr FROM v_google_campaign_situation GROUP BY 1),
g AS (SELECT google_ads_account_id, count(*) FILTER (WHERE situacao IN ('rodando', 'sem_gasto', 'com_problema', 'em_analise', 'conta_bloqueada')) AS ga, count(*) FILTER (WHERE situacao = 'rodando') AS gr FROM v_google_ad_group_situation GROUP BY 1),
d AS (SELECT google_ads_account_id, count(*) FILTER (WHERE ativo) AS aa, count(*) FILTER (WHERE rodando) AS ar, count(*) FILTER (WHERE reprovado) AS rep FROM v_google_ad_live GROUP BY 1)
SELECT a.id AS google_ads_account_id, coalesce(ca, 0) AS campanhas_ativas, coalesce(cr, 0) AS campanhas_rodando, coalesce(ga, 0) AS grupos_ativos, coalesce(gr, 0) AS grupos_rodando,
  coalesce(aa, 0) AS anuncios_ativos, coalesce(ar, 0) AS anuncios_rodando, coalesce(rep, 0) AS anuncios_reprovados
FROM google_ads_accounts a LEFT JOIN c ON c.google_ads_account_id = a.id LEFT JOIN g ON g.google_ads_account_id = a.id LEFT JOIN d ON d.google_ads_account_id = a.id;

-- campanhas do Google com data de término (a entrega para nessa data)
CREATE OR REPLACE VIEW v_google_ad_schedules AS
WITH p AS (SELECT (now() AT TIME ZONE 'America/Sao_Paulo')::date AS hoje),
g AS (SELECT i.campaign_id, sum(i.spend) FILTER (WHERE i.date >= c.start_time::date) AS total, sum(i.spend) FILTER (WHERE i.date BETWEEN p.hoje - 3 AND p.hoje - 1) / 3 AS media3
  FROM google_campaign_insights_daily i JOIN google_campaigns c ON c.id = i.campaign_id CROSS JOIN p WHERE c.end_time IS NOT NULL GROUP BY 1)
SELECT 'campanha'::text AS nivel, c.id, c.google_campaign_id AS meta_id, a.id AS ad_account_id, a.name AS conta, a.customer_id AS meta_account_id, a.currency, a.is_managed,
  c.id AS campaign_id, c.name AS campanha, c.name AS nome, c.status, c.status AS campanha_status, c.start_time, c.end_time,
  c.total_budget AS orcamento, CASE WHEN c.total_budget > 0 THEN greatest(c.total_budget - coalesce(g.total, 0), 0) END AS restante, coalesce(g.total, 0) AS gasto, round(coalesce(g.media3, 0), 2) AS media_dia,
  round((extract(epoch FROM c.end_time - now()) / 86400)::numeric, 2) AS dias, c.live_synced_at AS schedule_synced_at,
  CASE WHEN c.total_budget > 0 THEN round(100 * coalesce(g.total, 0) / c.total_budget, 1) END AS pct_gasto,
  CASE WHEN c.end_time > c.start_time THEN round((100 * least(1, greatest(0, extract(epoch FROM now() - c.start_time) / extract(epoch FROM c.end_time - c.start_time))))::numeric, 1) END AS pct_tempo,
  CASE WHEN c.total_budget > 0 AND c.end_time > now() + interval '5 hours' THEN round((greatest(c.total_budget - coalesce(g.total, 0), 0) / greatest(extract(epoch FROM c.end_time - now()) / 86400, 1))::numeric, 2) END AS necessario_dia,
  CASE WHEN c.status <> 'ENABLED' THEN 'pausado' WHEN c.end_time <= now() THEN 'encerrado' WHEN c.end_time <= now() + interval '1 day' THEN 'ate_24h'
    WHEN c.end_time <= now() + interval '3 days' THEN 'ate_3d' WHEN c.end_time <= now() + interval '7 days' THEN 'ate_7d' ELSE 'no_prazo' END AS situacao,
  (c.end_time <= now() AND EXISTS (SELECT 1 FROM v_google_campaign_situation o WHERE o.google_ads_account_id = a.id AND o.campaign_id <> c.id AND o.situacao = 'rodando')) AS tem_substituto
FROM google_campaigns c JOIN google_ads_accounts a ON a.id = c.google_ads_account_id LEFT JOIN g ON g.campaign_id = c.id
WHERE c.end_time IS NOT NULL AND c.status <> 'REMOVED';

-- ---------------------------------------------------------------- financeiro (dias completos, fuso de São Paulo)
CREATE OR REPLACE VIEW v_google_account_financial AS
WITH p AS (SELECT (now() AT TIME ZONE 'America/Sao_Paulo')::date AS hoje), spend_agg AS (
  SELECT c.google_ads_account_id, max(i.date) AS latest_date,
    sum(i.spend) FILTER (WHERE i.date = p.hoje - 1) AS spend_latest_day,
    sum(i.spend) FILTER (WHERE i.date BETWEEN p.hoje - 7 AND p.hoje - 1) AS spend_7d,
    sum(i.spend) FILTER (WHERE i.date >= date_trunc('month', p.hoje)::date) AS spend_month
  FROM google_campaigns c JOIN google_campaign_insights_daily i ON i.campaign_id = c.id CROSS JOIN p GROUP BY 1
), latest_balance AS (
  SELECT DISTINCT ON (s.google_ads_account_id) s.google_ads_account_id, s.balance, s.payment_type, s.captured_at FROM google_ads_balance_snapshots s ORDER BY 1, s.captured_at DESC
)
SELECT a.id AS google_ads_account_id, a.name AS account_name, a.customer_id, a.currency, a.monthly_budget,
  sa.spend_latest_day, sa.spend_7d, sa.spend_month, sa.latest_date, lb.captured_at AS balance_checked_at, (lb.payment_type = 'pre_pago') AS is_prepaid,
  NULL::text AS payments_account_name, b.payments_profile_name, lb.balance::numeric AS balance_amount,
  CASE WHEN sa.spend_7d > 0 THEN round(sa.spend_7d / 7.0, 2) END AS avg_daily_spend_7d,
  CASE WHEN lb.payment_type = 'pre_pago' AND sa.spend_7d > 0 THEN round(lb.balance / (sa.spend_7d / 7.0), 1) END AS days_of_balance,
  extract(day FROM p.hoje)::integer AS days_elapsed_month, extract(day FROM date_trunc('month', p.hoje) + interval '1 month -1 day')::integer AS days_in_month,
  coalesce(ac.campanhas_ativas, 0)::bigint AS active_campaigns_count, (coalesce(ac.campanhas_ativas, 0) > 0 AND coalesce(sa.spend_7d, 0) > 0) AS is_delivering
FROM google_ads_accounts a CROSS JOIN p LEFT JOIN spend_agg sa ON sa.google_ads_account_id = a.id LEFT JOIN v_google_account_counts ac ON ac.google_ads_account_id = a.id
LEFT JOIN google_billing_info b ON b.google_ads_account_id = a.id LEFT JOIN latest_balance lb ON lb.google_ads_account_id = a.id
WHERE a.is_active AND a.is_managed;

-- ---------------------------------------------------------------- status da conta
-- Mesma regra do Meta Ads, só com dias completos. "Limitada pelo orçamento" é informação, não muda a cor.
-- VERMELHO: conta suspensa; saldo zerado ou menor que 1 dia; 2 dias completos sem gastar com campanha ligada; campanha ligada que o Google não deixa veicular;
--           todos os anúncios ligados reprovados; todas as campanhas terminam em 24h; R$ 100+ (e 2x o custo normal) em 7 dias sem conversão; custo 2x o normal.
-- AMARELO: saldo para menos de 3 dias; custo 30% a 99% acima; anúncio reprovado; campanha ligada sem veicular enquanto outras rodam; campanha termina em 3 dias ou terminou há até 7; gasto do mês acima do orçamento.
CREATE OR REPLACE VIEW v_google_account_status AS
WITH p AS (SELECT (now() AT TIME ZONE 'America/Sao_Paulo')::date AS hoje),
dia AS (
  SELECT c.google_ads_account_id AS acc, i.date, i.spend, coalesce(i.conversions, 0) AS conv,
    -- campanha de reconhecimento (vídeo, alcance) não é julgada por conversão
    CASE WHEN classify_google_campaign_objective(c.advertising_channel_type, c.bidding_strategy_type, false)->>'category' <> 'BRANDING' THEN i.spend ELSE 0 END AS sc
  FROM google_campaign_insights_daily i JOIN google_campaigns c ON c.id = i.campaign_id CROSS JOIN p WHERE i.date >= p.hoje - 35
), agg AS (
  SELECT d.acc, max(d.date) FILTER (WHERE d.spend > 0.5) AS ultimo,
    coalesce(sum(spend) FILTER (WHERE d.date BETWEEN p.hoje - 7 AND p.hoje - 1), 0) AS sp7, coalesce(sum(spend) FILTER (WHERE d.date >= p.hoje - 2), 0) AS sp2,
    count(DISTINCT d.date) FILTER (WHERE d.spend > 0.5 AND d.date BETWEEN p.hoje - 7 AND p.hoje - 1) AS dias7,
    coalesce(sum(sc) FILTER (WHERE d.date BETWEEN p.hoje - 7 AND p.hoje - 1), 0) AS sc7, coalesce(sum(conv) FILTER (WHERE d.date BETWEEN p.hoje - 7 AND p.hoje - 1), 0) AS r7,
    coalesce(sum(sc) FILTER (WHERE d.date < p.hoje - 7), 0) AS sc28, coalesce(sum(conv) FILTER (WHERE d.date < p.hoje - 7), 0) AS r28,
    count(DISTINCT d.date) FILTER (WHERE sc > 0.5 AND d.date < p.hoje - 7) AS dias28,
    coalesce(sum(spend) FILTER (WHERE d.date >= date_trunc('month', p.hoje)::date), 0) AS mes
  FROM dia d, p GROUP BY 1
), camp AS (
  SELECT google_ads_account_id AS acc, count(*) FILTER (WHERE situacao = 'com_problema') AS prob, count(*) FILTER (WHERE situacao = 'sem_gasto') AS parada,
    count(*) FILTER (WHERE situacao = 'rodando') AS rod, max(ultima_veiculacao) AS ult_veic FROM v_google_campaign_situation GROUP BY 1
), venc AS (
  SELECT ad_account_id AS acc, min(end_time) FILTER (WHERE situacao IN ('ate_24h', 'ate_3d')) AS prox, count(*) FILTER (WHERE situacao = 'ate_24h') AS em24h,
    count(*) FILTER (WHERE situacao IN ('ate_24h', 'ate_3d')) AS qt, (max(end_time) FILTER (WHERE situacao = 'encerrado') AT TIME ZONE 'America/Sao_Paulo')::date AS fim FROM v_google_ad_schedules GROUP BY 1
), base AS (
  SELECT a.id, a.monthly_budget, p.hoje, coalesce(a.live_status, a.status) AS conta_status, g.*, coalesce(k.campanhas_ativas, 0) AS ativas, coalesce(k.anuncios_ativos, 0) AS anun, coalesce(k.anuncios_reprovados, 0) AS rep,
    coalesce(c.prob, 0) AS prob, coalesce(c.parada, 0) AS parada, coalesce(c.rod, 0) AS rod, c.ult_veic, v.prox, coalesce(v.em24h, 0) AS em24h, coalesce(v.qt, 0) AS vqt, v.fim,
    CASE WHEN f.is_prepaid THEN f.balance_amount END AS bal, CASE WHEN f.is_prepaid AND g.dias7 > 0 THEN f.balance_amount / (g.sp7 / g.dias7) END AS bal_dias,
    g.sc7 / nullif(g.r7, 0) AS cpr7, CASE WHEN g.r28 >= 10 AND g.dias28 >= 10 THEN g.sc28 / g.r28 END AS cpr28
  FROM google_ads_accounts a CROSS JOIN p LEFT JOIN agg g ON g.acc = a.id LEFT JOIN camp c ON c.acc = a.id LEFT JOIN venc v ON v.acc = a.id
  LEFT JOIN v_google_account_counts k ON k.google_ads_account_id = a.id LEFT JOIN v_google_account_financial f ON f.google_ads_account_id = a.id
), regras AS (
  SELECT b.*, coalesce(ultimo >= hoje - 14, false) AS recente,
    array_remove(ARRAY[
      CASE WHEN conta_status <> 'ENABLED' AND (ativas > 0 OR ultimo >= hoje - 30) THEN CASE conta_status WHEN 'SUSPENDED' THEN 'Conta suspensa pelo Google' WHEN 'CANCELED' THEN 'Conta cancelada no Google' ELSE 'Conta com restrição no Google' END END,
      CASE WHEN ativas > 0 AND ultimo >= hoje - 14 AND bal <= 0 THEN 'Saldo zerado'
           WHEN ativas > 0 AND ultimo >= hoje - 14 AND bal_dias < 1 THEN 'Saldo acaba em menos de 1 dia (R$ ' || replace(round(bal, 2)::text, '.', ',') || ')' END,
      CASE WHEN ativas > 0 AND coalesce(bal, 1) > 0 AND ultimo >= hoje - 14 AND ultimo < hoje - 2 AND sp2 < 1 THEN 'Campanha ativa sem gastar desde ' || to_char(ultimo, 'DD/MM') END,
      CASE WHEN prob > 0 AND rod = 0 THEN 'O Google não está deixando a campanha veicular' END,
      CASE WHEN anun > 0 AND rep >= anun THEN 'Todos os anúncios ativos estão reprovados' END,
      CASE WHEN ativas > 0 AND em24h >= ativas THEN 'Todas as campanhas terminam até ' || to_char(prox AT TIME ZONE 'America/Sao_Paulo', 'DD/MM "às" HH24:MI') END,
      CASE WHEN sc7 >= greatest(100, 2 * coalesce(cpr28, 0)) AND r7 = 0 THEN 'R$ ' || round(sc7) || ' em 7 dias sem nenhuma conversão' END,
      CASE WHEN r7 > 0 AND sc7 >= 50 AND cpr7 >= 2 * cpr28 THEN 'Custo por conversão ' || replace(round(cpr7 / cpr28, 1)::text, '.', ',') || 'x o normal (R$ ' || replace(round(cpr28, 2)::text, '.', ',') || ' → R$ ' || replace(round(cpr7, 2)::text, '.', ',') || ')' END
    ], NULL) AS urg,
    array_remove(ARRAY[
      CASE WHEN ativas > 0 AND ultimo >= hoje - 14 AND bal_dias >= 1 AND bal_dias < 3 THEN 'Saldo para cerca de ' || replace(round(bal_dias, 1)::text, '.', ',') || ' dias' END,
      CASE WHEN r7 > 0 AND sc7 >= 50 AND cpr7 >= 1.3 * cpr28 AND cpr7 < 2 * cpr28 THEN 'Custo por conversão ' || round((cpr7 / cpr28 - 1) * 100) || '% acima do normal (R$ ' || replace(round(cpr28, 2)::text, '.', ',') || ' → R$ ' || replace(round(cpr7, 2)::text, '.', ',') || ')' END,
      CASE WHEN rep > 0 AND rep < anun THEN rep || CASE WHEN rep = 1 THEN ' anúncio reprovado' ELSE ' anúncios reprovados' END END,
      CASE WHEN rod > 0 AND prob > 0 THEN prob || CASE WHEN prob = 1 THEN ' campanha com problema' ELSE ' campanhas com problema' END END,
      CASE WHEN rod > 0 AND parada > 0 THEN parada || CASE WHEN parada = 1 THEN ' campanha ativa sem veicular' ELSE ' campanhas ativas sem veicular' END END,
      CASE WHEN vqt > 0 AND NOT em24h >= ativas THEN vqt || CASE WHEN vqt = 1 THEN ' campanha termina em ' ELSE ' campanhas terminam; a primeira em ' END || to_char(prox AT TIME ZONE 'America/Sao_Paulo', 'DD/MM "às" HH24:MI') END,
      CASE WHEN ativas = 0 AND fim BETWEEN hoje - 7 AND hoje THEN 'Período da campanha terminou em ' || to_char(fim, 'DD/MM') END,
      CASE WHEN monthly_budget > 0 AND mes > monthly_budget THEN 'Gasto do mês passou do orçamento (' || round(mes / monthly_budget * 100) || '%)' END
    ], NULL) AS obs
  FROM base b
)
SELECT id AS google_ads_account_id,
  CASE WHEN cardinality(urg) > 0 THEN 'red' WHEN cardinality(obs) > 0 THEN 'yellow' WHEN NOT recente OR ativas = 0 THEN 'gray' ELSE 'green' END AS health,
  CASE WHEN cardinality(urg) > 0 THEN urg || obs WHEN cardinality(obs) > 0 THEN obs WHEN ativas = 0 THEN ARRAY['Nenhuma campanha ativa']
       WHEN NOT recente THEN ARRAY[CASE WHEN bal <= 0 THEN 'Campanha ativa, mas sem saldo e sem veicular' WHEN ult_veic IS NOT NULL THEN 'Campanha ativa, mas sem veicular desde ' || to_char(ult_veic, 'DD/MM') ELSE 'Campanha ativa, mas sem veicular há mais de 14 dias' END]
       ELSE ARRAY[]::text[] END AS reasons,
  r7 AS goal_results_7d, round(sc7, 2) AS goal_spend_7d, round(cpr7, 2) AS goal_cost_7d, round(cpr28, 2) AS goal_cost_28d
FROM regras;

CREATE OR REPLACE VIEW v_google_ads_account_health AS
WITH p AS (SELECT (now() AT TIME ZONE 'America/Sao_Paulo')::date AS hoje), s AS (
  SELECT c.google_ads_account_id AS acc, max(i.date) AS last_date,
    sum(i.spend) FILTER (WHERE i.date >= p.hoje - 7) AS sp7, sum(i.clicks) FILTER (WHERE i.date >= p.hoje - 7) AS cl7, sum(i.conversions) FILTER (WHERE i.date >= p.hoje - 7) AS cv7,
    sum(i.spend) FILTER (WHERE i.date >= p.hoje - 30) AS sp30, sum(i.conversions) FILTER (WHERE i.date >= p.hoje - 30) AS cv30
  FROM google_campaigns c JOIN google_campaign_insights_daily i ON i.campaign_id = c.id CROSS JOIN p WHERE i.date < p.hoje GROUP BY 1
), ld AS (SELECT c.google_ads_account_id AS acc, max(i.date) AS d FROM google_campaigns c JOIN google_campaign_insights_daily i ON i.campaign_id = c.id GROUP BY 1),
lr AS (SELECT DISTINCT ON (r.google_ads_account_id) r.google_ads_account_id AS acc, r.date, r.summary, r.recommendations FROM google_ai_recommendations r ORDER BY 1, r.date DESC)
SELECT a.id AS google_ads_account_id, a.customer_id, a.name AS account_name, a.currency, a.status, a.is_active, greatest(a.last_synced_at, a.live_synced_at) AS last_synced_at,
  coalesce(s.sp7, 0::numeric) AS spend_7d, coalesce(s.cl7, 0::numeric) AS clicks_7d, coalesce(s.cv7, 0::numeric) AS conversions_7d, coalesce(s.sp30, 0::numeric) AS spend_30d, coalesce(s.cv30, 0::numeric) AS conversions_30d,
  coalesce(k.campanhas_ativas, 0)::bigint AS active_campaigns_count, ld.d AS last_data_date, lr.date AS latest_recommendation_date, lr.summary AS latest_recommendation, lr.recommendations AS latest_recommendation_items,
  fin.is_prepaid, fin.balance_amount, fin.days_of_balance, a.is_managed, a.unmanaged_at,
  st.health, st.reasons AS status_reasons, st.goal_cost_7d, st.goal_cost_28d,
  k.campanhas_ativas, k.campanhas_rodando, k.grupos_ativos, k.grupos_rodando, k.anuncios_ativos, k.anuncios_rodando, k.anuncios_reprovados
FROM google_ads_accounts a LEFT JOIN s ON s.acc = a.id LEFT JOIN ld ON ld.acc = a.id LEFT JOIN lr ON lr.acc = a.id
LEFT JOIN v_google_account_financial fin ON fin.google_ads_account_id = a.id LEFT JOIN v_google_account_status st ON st.google_ads_account_id = a.id LEFT JOIN v_google_account_counts k ON k.google_ads_account_id = a.id;

REVOKE ALL ON v_google_ad_group_situation, v_google_campaign_situation, v_google_ad_live, v_google_account_counts, v_google_ad_schedules, v_google_account_status FROM PUBLIC;
GRANT SELECT ON v_google_ad_group_situation, v_google_campaign_situation, v_google_ad_live, v_google_account_counts, v_google_ad_schedules, v_google_account_status TO meta_ads_bi_reader, meta_ads_bi_writer, meta_ads_bi_app;

-- ---------------------------------------------------------------- resumos por período
DROP FUNCTION IF EXISTS google_campaigns_period_summary(date, date);
CREATE FUNCTION google_campaigns_period_summary(p_start date, p_end date)
RETURNS TABLE(google_ads_account_id bigint, account_name text, customer_id text, currency text, is_managed boolean, campaign_id bigint, campaign_name text, advertising_channel_type text, tag text, latest_date date,
  spend numeric, impressions bigint, clicks bigint, conversions numeric, conversions_value numeric, cost_per_conversion numeric,
  result_label text, results numeric, cost_per_result numeric, conversion_breakdown jsonb, situacao text, situacao_motivos text[], ultima_veiculacao date, budget_amount numeric, total_budget numeric, end_time timestamptz,
  grupos_ativos bigint, grupos_total bigint, anuncios_ativos bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH ins AS (
    SELECT i.campaign_id AS cid, max(i.date) AS latest, sum(i.spend) AS sp, sum(i.impressions) AS imp, sum(i.clicks) AS clk, sum(i.conversions) AS cv, sum(i.conversions_value) AS cvv, sum(i.engagements) AS eng
    FROM google_campaign_insights_daily i WHERE i.date BETWEEN p_start AND p_end GROUP BY 1
  ), lab AS (
    SELECT d.campaign_id AS cid, google_conversion_label(d.category, d.action_name) AS label, sum(d.conversions) AS v FROM google_campaign_conversions_daily d WHERE d.date BETWEEN p_start AND p_end GROUP BY 1, 2
  ), brk AS (SELECT cid, jsonb_agg(jsonb_build_object('label', label, 'results', round(v, 2)) ORDER BY v DESC) AS b, count(*) AS n, min(label) AS unica FROM lab WHERE v > 0.004 GROUP BY 1),
  gq AS (SELECT v.campaign_id AS cid, count(*) FILTER (WHERE v.situacao IN ('rodando', 'sem_gasto', 'com_problema', 'em_analise', 'conta_bloqueada')) AS ga, count(*) FILTER (WHERE v.situacao <> 'arquivado') AS gt FROM v_google_ad_group_situation v GROUP BY 1),
  aq AS (SELECT l.campaign_id AS cid, count(*) FILTER (WHERE l.ativo) AS aa FROM v_google_ad_live l GROUP BY 1)
  SELECT a.id, a.name, a.customer_id, a.currency, a.is_managed, c.id, c.name, c.advertising_channel_type, c.tag, i.latest, coalesce(i.sp, 0), coalesce(i.imp, 0)::bigint, coalesce(i.clk, 0)::bigint,
    coalesce(i.cv, 0), coalesce(i.cvv, 0), CASE WHEN i.cv > 0 THEN round(i.sp / i.cv, 2) END,
    x.label, x.v, CASE WHEN x.v > 0 THEN round(i.sp / x.v * x.mult, 2) END, CASE WHEN x.conv THEN b.b END,
    vs.situacao, CASE WHEN a.is_managed AND c.status = 'ENABLED' THEN google_reason_labels(c.primary_reasons) ELSE '{}' END, vs.ultima_veiculacao, c.budget_amount, c.total_budget, c.end_time,
    coalesce(gq.ga, 0), coalesce(gq.gt, 0), coalesce(aq.aa, 0)
  FROM google_campaigns c JOIN google_ads_accounts a ON a.id = c.google_ads_account_id JOIN v_google_campaign_situation vs ON vs.campaign_id = c.id
  LEFT JOIN ins i ON i.cid = c.id LEFT JOIN brk b ON b.cid = c.id LEFT JOIN gq ON gq.cid = c.id LEFT JOIN aq ON aq.cid = c.id
  CROSS JOIN LATERAL (SELECT classify_google_campaign_objective(c.advertising_channel_type, c.bidding_strategy_type, coalesce(i.cvv, 0) > 0)->>'category' = 'BRANDING' AND coalesce(i.cv, 0) = 0 AS branding) o
  CROSS JOIN LATERAL (SELECT NOT o.branding AS conv,
    CASE WHEN NOT o.branding THEN CASE WHEN b.n = 1 THEN b.unica ELSE 'Conversões' END WHEN coalesce(i.eng, 0) > 0 AND c.advertising_channel_type = 'VIDEO' THEN 'Engajamentos' ELSE 'Impressões' END AS label,
    CASE WHEN NOT o.branding THEN coalesce(i.cv, 0) WHEN coalesce(i.eng, 0) > 0 AND c.advertising_channel_type = 'VIDEO' THEN i.eng ELSE coalesce(i.imp, 0) END::numeric AS v,
    CASE WHEN o.branding AND NOT (coalesce(i.eng, 0) > 0 AND c.advertising_channel_type = 'VIDEO') THEN 1000 ELSE 1 END AS mult) x
  WHERE i.sp > 0 OR (a.is_managed AND a.is_active AND vs.situacao NOT IN ('arquivado', 'pausado'));
$$;

DROP FUNCTION IF EXISTS google_ad_groups_period_summary(date, date);
CREATE FUNCTION google_ad_groups_period_summary(p_start date, p_end date)
RETURNS TABLE(ad_group_id bigint, ad_group_name text, campaign_id bigint, campaign_name text, advertising_channel_type text, tag text, google_ads_account_id bigint, account_name text, currency text,
  situacao text, situacao_motivos text[], ultima_veiculacao date, campaign_budget numeric, spend numeric, impressions bigint, clicks bigint, ctr numeric, cpc numeric,
  conversions numeric, cost_per_conversion numeric, result_label text, conversion_breakdown jsonb, anuncios_ativos bigint, anuncios_total bigint, anuncios_reprovados bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH ins AS (
    SELECT i.ad_group_id AS gid, sum(i.spend) AS sp, sum(i.impressions) AS imp, sum(i.clicks) AS clk, sum(i.conversions) AS cv FROM google_ad_group_insights_daily i WHERE i.date BETWEEN p_start AND p_end GROUP BY 1
  ), lab AS (SELECT d.ad_group_id AS gid, google_conversion_label(d.category, d.action_name) AS label, sum(d.conversions) AS v FROM google_ad_group_conversions_daily d WHERE d.date BETWEEN p_start AND p_end GROUP BY 1, 2),
  brk AS (SELECT gid, jsonb_agg(jsonb_build_object('label', label, 'results', round(v, 2)) ORDER BY v DESC) AS b, count(*) AS n, min(label) AS unica FROM lab WHERE v > 0.004 GROUP BY 1),
  aq AS (SELECT l.ad_group_id AS gid, count(*) FILTER (WHERE l.ativo) AS aa, count(*) FILTER (WHERE l.existe) AS at, count(*) FILTER (WHERE l.reprovado) AS rep FROM v_google_ad_live l GROUP BY 1)
  SELECT g.id, g.name, c.id, c.name, c.advertising_channel_type, c.tag, a.id, a.name, a.currency, v.situacao,
    CASE WHEN g.status = 'ENABLED' AND c.status = 'ENABLED' THEN google_reason_labels(g.primary_reasons) ELSE '{}' END, v.ultima_veiculacao, c.budget_amount,
    coalesce(i.sp, 0), coalesce(i.imp, 0)::bigint, coalesce(i.clk, 0)::bigint, CASE WHEN i.imp > 0 THEN round(100.0 * i.clk / i.imp, 2) END, CASE WHEN i.clk > 0 THEN round(i.sp / i.clk, 2) END,
    coalesce(i.cv, 0), CASE WHEN i.cv > 0 THEN round(i.sp / i.cv, 2) END, CASE WHEN b.n = 1 THEN b.unica ELSE 'Conversões' END, b.b, coalesce(aq.aa, 0), coalesce(aq.at, 0), coalesce(aq.rep, 0)
  FROM google_ad_groups g JOIN google_campaigns c ON c.id = g.google_campaign_id JOIN google_ads_accounts a ON a.id = c.google_ads_account_id AND a.is_managed AND a.is_active
  JOIN v_google_ad_group_situation v ON v.ad_group_id = g.id LEFT JOIN ins i ON i.gid = g.id LEFT JOIN brk b ON b.gid = g.id LEFT JOIN aq ON aq.gid = g.id
  WHERE v.situacao <> 'arquivado' OR i.sp > 0;
$$;
ALTER FUNCTION google_campaigns_period_summary(date, date) OWNER TO meta_ads_bi_app;
ALTER FUNCTION google_ad_groups_period_summary(date, date) OWNER TO meta_ads_bi_app;
REVOKE ALL ON FUNCTION google_campaigns_period_summary(date, date), google_ad_groups_period_summary(date, date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION google_campaigns_period_summary(date, date), google_ad_groups_period_summary(date, date) TO meta_ads_bi_reader, meta_ads_bi_writer;
COMMIT;
