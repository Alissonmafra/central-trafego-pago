-- Vencimento dos anúncios: conjuntos e campanhas com orçamento total (data de início e de término).
-- Quando chega o término, a Meta para de veicular mesmo com o status "Ativo".
BEGIN;
ALTER TABLE adsets ADD COLUMN IF NOT EXISTS budget_remaining numeric;
ALTER TABLE adsets ADD COLUMN IF NOT EXISTS schedule_synced_at timestamptz;
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS budget_remaining numeric;
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS schedule_synced_at timestamptz;
COMMENT ON COLUMN adsets.budget_remaining IS 'em centavos, como a Meta devolve (igual a lifetime_budget)';

CREATE OR REPLACE VIEW v_ad_schedules AS
WITH itens AS (
  SELECT 'conjunto'::text AS nivel, s.id, s.meta_adset_id AS meta_id, s.ad_account_id, s.campaign_id, s.name AS nome, c.name AS campanha,
    s.status, c.status AS campanha_status, s.start_time, s.end_time, s.lifetime_budget, s.budget_remaining, s.schedule_synced_at
  FROM adsets s JOIN campaigns c ON c.id = s.campaign_id
  WHERE s.end_time IS NOT NULL AND (s.lifetime_budget > 0 OR c.lifetime_budget > 0)
  UNION ALL
  SELECT 'campanha', c.id, c.meta_campaign_id, c.ad_account_id, c.id, c.name, c.name, c.status, c.status, c.start_time, c.stop_time, c.lifetime_budget, c.budget_remaining, c.schedule_synced_at
  FROM campaigns c WHERE c.stop_time IS NOT NULL AND c.lifetime_budget > 0
), gasto AS (
  SELECT 'conjunto' AS nivel, adset_id AS id, sum(spend) AS total, sum(spend) FILTER (WHERE date BETWEEN (now() AT TIME ZONE 'America/Sao_Paulo')::date - 3 AND (now() AT TIME ZONE 'America/Sao_Paulo')::date - 1) / 3 AS media3 FROM adset_insights_daily GROUP BY adset_id
  UNION ALL
  SELECT 'campanha', campaign_id, sum(spend), sum(spend) FILTER (WHERE date BETWEEN (now() AT TIME ZONE 'America/Sao_Paulo')::date - 3 AND (now() AT TIME ZONE 'America/Sao_Paulo')::date - 1) / 3 FROM campaign_insights_daily GROUP BY campaign_id
), calc AS (
  SELECT i.*, a.name AS conta, a.meta_account_id, a.currency, a.is_managed,
    i.lifetime_budget / 100 AS orcamento, i.budget_remaining / 100 AS restante,
    CASE WHEN i.lifetime_budget > 0 AND i.budget_remaining IS NOT NULL THEN (i.lifetime_budget - i.budget_remaining) / 100 ELSE g.total END AS gasto,
    round(coalesce(g.media3, 0), 2) AS media_dia,
    extract(epoch FROM i.end_time - now()) / 86400 AS dias
  FROM itens i JOIN ad_accounts a ON a.id = i.ad_account_id LEFT JOIN gasto g ON g.nivel = i.nivel AND g.id = i.id
)
SELECT nivel, id, meta_id, ad_account_id, conta, meta_account_id, currency, is_managed, campaign_id, campanha, nome, status, campanha_status,
  start_time, end_time, orcamento, restante, gasto, media_dia, round(dias::numeric, 2) AS dias, schedule_synced_at,
  CASE WHEN orcamento > 0 AND restante IS NOT NULL THEN round(100 * (orcamento - restante) / orcamento, 1) END AS pct_gasto,
  CASE WHEN end_time > start_time THEN round((100 * least(1, greatest(0, extract(epoch FROM now() - start_time) / extract(epoch FROM end_time - start_time))))::numeric, 1) END AS pct_tempo,
  -- quanto a Meta precisa gastar por dia para usar o que falta
  CASE WHEN dias > 0.2 AND restante IS NOT NULL THEN round((restante / greatest(dias, 1))::numeric, 2) END AS necessario_dia,
  CASE
    WHEN status <> 'ACTIVE' THEN 'pausado'
    WHEN campanha_status <> 'ACTIVE' THEN 'campanha_pausada'
    WHEN dias <= 0 THEN 'encerrado'
    WHEN dias <= 1 THEN 'ate_24h'
    WHEN dias <= 3 THEN 'ate_3d'
    WHEN dias <= 7 THEN 'ate_7d'
    ELSE 'no_prazo' END AS situacao,
  -- encerrou, mas a mesma campanha tem outro conjunto rodando
  (dias <= 0 AND EXISTS (SELECT 1 FROM adsets o WHERE o.campaign_id = calc.campaign_id AND o.id <> calc.id AND o.status = 'ACTIVE' AND (o.end_time IS NULL OR o.end_time > now()))) AS tem_substituto
FROM calc;
REVOKE ALL ON v_ad_schedules FROM PUBLIC;
GRANT SELECT ON v_ad_schedules TO meta_ads_bi_reader, meta_ads_bi_writer, meta_ads_bi_app;

-- ad_schedule_notice (aviso diário) fica em sql/ad_schedule_notice.sql: inclui também o Google Ads
COMMIT;
