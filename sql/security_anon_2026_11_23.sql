-- Fecha acessos que respondiam sem login (revisão de 23/11/2026).
BEGIN;
-- jwt_sign assina tokens de login: só a função login() (dona meta_ads_bi_app) pode usar
REVOKE ALL ON FUNCTION jwt_sign(jsonb) FROM PUBLIC, meta_ads_bi_anon, meta_ads_bi_reader, meta_ads_bi_writer;
GRANT EXECUTE ON FUNCTION jwt_sign(jsonb) TO meta_ads_bi_app;
REVOKE ALL ON FUNCTION google_campaigns_period_summary(date, date) FROM PUBLIC, meta_ads_bi_anon;
GRANT EXECUTE ON FUNCTION google_campaigns_period_summary(date, date) TO meta_ads_bi_reader, meta_ads_bi_writer, meta_ads_bi_app;
REVOKE ALL ON v_gbp_posts_month_by_location FROM meta_ads_bi_anon;
GRANT SELECT ON v_gbp_posts_month_by_location TO meta_ads_bi_reader, meta_ads_bi_writer;
COMMIT;
