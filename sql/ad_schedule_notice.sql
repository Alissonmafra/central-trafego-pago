-- Vencimentos das duas plataformas (Meta Ads e Google Ads) e aviso diário no WhatsApp.
-- Depende de sql/ad_schedules.sql e sql/google_status.sql.
BEGIN;
CREATE OR REPLACE VIEW v_ad_schedules_all AS
SELECT 'meta'::text AS plataforma, m.* FROM v_ad_schedules m UNION ALL SELECT 'google', g.* FROM v_google_ad_schedules g;
REVOKE ALL ON v_ad_schedules_all FROM PUBLIC;
GRANT SELECT ON v_ad_schedules_all TO meta_ads_bi_reader, meta_ads_bi_writer, meta_ads_bi_app;

-- Aviso diário (WhatsApp) e alertas da tela Alertas
CREATE OR REPLACE FUNCTION ad_schedule_notice() RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE msg text := ''; b text; hoje date := (now() AT TIME ZONE 'America/Sao_Paulo')::date;
BEGIN
  INSERT INTO anomalies (ad_account_id, campaign_id, date, type, category, severity, metric, description)
  SELECT v.ad_account_id, v.campaign_id, hoje, CASE WHEN v.situacao = 'encerrado' THEN 'periodo_encerrado' ELSE 'periodo_terminando' END, 'ORCAMENTO',
    CASE WHEN v.situacao IN ('encerrado', 'ate_24h') THEN 'high' ELSE 'medium' END, 'end_time',
    CASE WHEN v.situacao = 'encerrado' THEN format('O período do %s "%s" (conta %s) terminou em %s e ele parou de veicular.', v.nivel, v.nome, v.conta, to_char(v.end_time AT TIME ZONE 'America/Sao_Paulo', 'DD/MM "às" HH24:MI'))
         ELSE format('O %s "%s" (conta %s) termina em %s. Renove a data e o orçamento total para não parar.', v.nivel, v.nome, v.conta, to_char(v.end_time AT TIME ZONE 'America/Sao_Paulo', 'DD/MM "às" HH24:MI')) END
  FROM v_ad_schedules v
  WHERE v.is_managed AND (v.situacao IN ('ate_24h', 'ate_3d') OR (v.situacao = 'encerrado' AND v.end_time > now() - interval '24 hours' AND NOT v.tem_substituto))
    AND NOT EXISTS (SELECT 1 FROM anomalies x WHERE x.ad_account_id = v.ad_account_id AND x.date = hoje AND x.type LIKE 'periodo_%' AND x.description LIKE '%"' || replace(replace(v.nome, '%', ''), '_', '\_') || '"%');

  SELECT string_agg(format('• *%s%s* — %s%s', conta, CASE WHEN plataforma = 'google' THEN ' (Google Ads)' ELSE '' END, nome, E'\n   terminou em ' || to_char(end_time AT TIME ZONE 'America/Sao_Paulo', 'DD/MM "às" HH24:MI')), E'\n' ORDER BY end_time) INTO b
    FROM v_ad_schedules_all WHERE is_managed AND situacao = 'encerrado' AND end_time > now() - interval '24 hours' AND NOT tem_substituto;
  IF b IS NOT NULL THEN msg := msg || E'🔴 *Encerraram nas últimas 24h e pararam de veicular*\n' || b || E'\n\n'; END IF;
  SELECT string_agg(format('• *%s%s* — %s%s', conta, CASE WHEN plataforma = 'google' THEN ' (Google Ads)' ELSE '' END, nome, E'\n   termina em ' || to_char(end_time AT TIME ZONE 'America/Sao_Paulo', 'DD/MM "às" HH24:MI') || coalesce(' · restam R$ ' || replace(to_char(restante, 'FM999990.00'), '.', ','), '')), E'\n' ORDER BY end_time) INTO b
    FROM v_ad_schedules_all WHERE is_managed AND situacao = 'ate_24h';
  IF b IS NOT NULL THEN msg := msg || E'🟠 *Terminam nas próximas 24h*\n' || b || E'\n\n'; END IF;
  SELECT string_agg(format('• *%s%s* — %s%s', conta, CASE WHEN plataforma = 'google' THEN ' (Google Ads)' ELSE '' END, nome, E'\n   termina em ' || to_char(end_time AT TIME ZONE 'America/Sao_Paulo', 'DD/MM "às" HH24:MI') || coalesce(' · restam R$ ' || replace(to_char(restante, 'FM999990.00'), '.', ','), '')), E'\n' ORDER BY end_time) INTO b
    FROM v_ad_schedules_all WHERE is_managed AND situacao = 'ate_3d';
  IF b IS NOT NULL THEN msg := msg || E'🟡 *Terminam em até 3 dias*\n' || b || E'\n\n'; END IF;
  IF msg = '' THEN RETURN ''; END IF;
  RETURN E'📅 *VENCIMENTO DOS ANÚNCIOS*\n\n' || msg || 'https://ads.example.com/vencimentos';
END $$;
REVOKE ALL ON FUNCTION ad_schedule_notice() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION ad_schedule_notice() TO meta_ads_bi_app;
COMMIT;
