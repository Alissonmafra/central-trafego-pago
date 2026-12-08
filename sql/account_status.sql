-- Regra do status das contas de Meta Ads (tela Clientes, Visão geral e detalhe do cliente).
-- Sempre com DIAS COMPLETOS no fuso de São Paulo (hoje nunca entra na comparação).
--
-- VERMELHO (Atenção urgente) — precisa de ação hoje:
--   1. conta bloqueada/desativada/com pagamento pendente na Meta (que estava em uso nos últimos 30 dias)
--   2. saldo pré-pago zerado ou menor que 1 dia de gasto, com conjunto que deveria estar rodando
--   3. 2 dias completos sem gastar (e hoje também), com conjunto ativo dentro do período
--   4. gastou R$ 100+ (e pelo menos 2x o custo normal) em 7 dias e não teve nenhum resultado
--   5. todos os conjuntos ativos terminam em menos de 24 horas (orçamento total)
--   6. custo por resultado 2x ou mais que o normal (28 dias anteriores)
-- AMARELO (Observar):
--   saldo para menos de 3 dias; custo por resultado 30% a 99% acima do normal;
--   algum conjunto termina em até 3 dias; período das campanhas terminou há até 7 dias; gasto do mês passou do orçamento mensal
-- CINZA (Sem veiculação): nada rodando e sem gasto recente
-- VERDE (Saudável): está entregando e nenhuma regra acima disparou
--
-- Custo/resultado só considera campanhas de conversa, lead e venda; campanhas de seguidores e
-- engajamento não são julgadas por resultado. Comparação só vale com 10+ resultados e 10+ dias de gasto no histórico.
CREATE OR REPLACE VIEW v_account_status AS
WITH p AS (
  SELECT (now() AT TIME ZONE 'America/Sao_Paulo')::date AS hoje
), camp_goal AS ( -- objetivo real da campanha, pelo conjunto
  SELECT c.id AS campaign_id, c.ad_account_id,
    bool_or(s.optimization_goal = 'CONVERSATIONS') AS conversa,
    bool_or(s.optimization_goal IN ('CONVERSATIONS','OFFSITE_CONVERSIONS','ONSITE_CONVERSIONS','LEAD_GENERATION','QUALITY_LEAD','QUALITY_CALL','VALUE')) AS conversao
  FROM campaigns c JOIN adsets s ON s.campaign_id = c.id GROUP BY 1, 2
), oficial AS ( -- resultado oficial da Meta (campaign_results_daily), só conversa/lead/venda
  SELECT r.campaign_id, r.date,
    coalesce(sum(r.spend) FILTER (WHERE r.indicator ~ 'messaging|lead|purchase|fb_pixel_custom|registration|contact|checkout|cart|subscribe'), 0) AS spend_conv,
    coalesce(sum(r.results) FILTER (WHERE r.indicator ~ 'messaging|lead|purchase|fb_pixel_custom|registration|contact|checkout|cart|subscribe'), 0) AS res_conv
  FROM campaign_results_daily r, p WHERE r.date >= p.hoje - 35 GROUP BY 1, 2
), dia AS (
  SELECT c.ad_account_id, i.date, i.spend,
    CASE WHEN ofc.campaign_id IS NOT NULL THEN coalesce(o.spend_conv, 0) WHEN g.conversao THEN i.spend ELSE 0 END AS spend_conv,
    CASE WHEN ofc.campaign_id IS NOT NULL THEN coalesce(o.res_conv, 0)
         WHEN NOT coalesce(g.conversao, false) THEN 0
         WHEN g.conversa THEN greatest(coalesce(i.results, 0), coalesce(i.messaging_conversations, 0))
         ELSE coalesce(i.results, 0) END AS res_conv
  FROM campaign_insights_daily i
  JOIN campaigns c ON c.id = i.campaign_id
  LEFT JOIN camp_goal g ON g.campaign_id = c.id
  LEFT JOIN oficial o ON o.campaign_id = i.campaign_id AND o.date = i.date
  LEFT JOIN (SELECT DISTINCT campaign_id FROM oficial) ofc ON ofc.campaign_id = i.campaign_id, p
  WHERE i.date >= p.hoje - 35
), agg AS (
  SELECT d.ad_account_id,
    max(d.date) FILTER (WHERE d.spend > 0.5) AS ultimo_gasto,
    coalesce(sum(d.spend) FILTER (WHERE d.date BETWEEN p.hoje - 7 AND p.hoje - 1), 0) AS sp7,
    coalesce(sum(d.spend) FILTER (WHERE d.date >= p.hoje - 2), 0) AS sp_2d_hoje,
    count(DISTINCT d.date) FILTER (WHERE d.spend > 0.5 AND d.date BETWEEN p.hoje - 7 AND p.hoje - 1) AS dias_gasto7,
    coalesce(sum(d.spend_conv) FILTER (WHERE d.date BETWEEN p.hoje - 7 AND p.hoje - 1), 0) AS sc7,
    coalesce(sum(d.res_conv) FILTER (WHERE d.date BETWEEN p.hoje - 7 AND p.hoje - 1), 0) AS r7,
    coalesce(sum(d.spend_conv) FILTER (WHERE d.date < p.hoje - 7), 0) AS sc28,
    coalesce(sum(d.res_conv) FILTER (WHERE d.date < p.hoje - 7), 0) AS r28,
    count(DISTINCT d.date) FILTER (WHERE d.spend_conv > 0.5 AND d.date < p.hoje - 7) AS dias28,
    coalesce(sum(d.spend) FILTER (WHERE d.date >= date_trunc('month', p.hoje)::date), 0) AS sp_mes
  FROM dia d, p GROUP BY 1
), rodando AS (
  SELECT s.ad_account_id,
    count(*) FILTER (WHERE (s.end_time IS NULL OR s.end_time > now()) AND (c.stop_time IS NULL OR c.stop_time > now()) AND (s.start_time IS NULL OR s.start_time <= now())) AS n,
    (max(least(s.end_time, c.stop_time)) AT TIME ZONE 'America/Sao_Paulo')::date AS fim
  FROM adsets s JOIN campaigns c ON c.id = s.campaign_id
  WHERE s.status = 'ACTIVE' AND c.status = 'ACTIVE' GROUP BY 1
), saldo AS (
  SELECT DISTINCT ON (b.ad_account_id) b.ad_account_id, b.balance_amount, b.is_prepaid
  FROM account_balance_snapshots b, p WHERE b.date >= p.hoje - 2 ORDER BY b.ad_account_id, b.date DESC
), venc AS ( -- orçamento total: data de término chegando (v_ad_schedules)
  SELECT v.ad_account_id, min(v.end_time) AS prox, count(*) FILTER (WHERE v.situacao = 'ate_24h') AS em24h, count(*) AS qt
  FROM v_ad_schedules v WHERE v.nivel = 'conjunto' AND v.situacao IN ('ate_24h', 'ate_3d') GROUP BY 1
), base AS (
  SELECT a.id, a.is_active, a.account_status, a.monthly_budget, p.hoje, g.*, coalesce(r.n, 0) AS conj, r.fim, vc.prox, coalesce(vc.em24h, 0) AS em24h, coalesce(vc.qt, 0) AS venc_qt,
    CASE WHEN s.is_prepaid THEN s.balance_amount END AS bal,
    CASE WHEN s.is_prepaid AND g.dias_gasto7 > 0 THEN s.balance_amount / (g.sp7 / g.dias_gasto7) END AS bal_dias,
    g.sc7 / nullif(g.r7, 0) AS cpr7, CASE WHEN g.r28 >= 10 AND g.dias28 >= 10 THEN g.sc28 / g.r28 END AS cpr28
  FROM ad_accounts a CROSS JOIN p
  LEFT JOIN agg g ON g.ad_account_id = a.id
  LEFT JOIN rodando r ON r.ad_account_id = a.id
  LEFT JOIN saldo s ON s.ad_account_id = a.id
  LEFT JOIN venc vc ON vc.ad_account_id = a.id
), regras AS (
  SELECT b.*, coalesce(b.ultimo_gasto >= b.hoje - 14, false) AS recente,
    array_remove(ARRAY[
      CASE WHEN NOT is_active AND (conj > 0 OR ultimo_gasto >= hoje - 30) THEN CASE account_status WHEN '3' THEN 'Pagamento pendente na Meta' WHEN '2' THEN 'Conta desativada pela Meta' ELSE 'Conta com restrição na Meta' END END,
      CASE WHEN is_active AND conj > 0 AND ultimo_gasto >= hoje - 14 AND bal <= 0 THEN 'Saldo zerado'
           WHEN is_active AND conj > 0 AND ultimo_gasto >= hoje - 14 AND bal_dias < 1 THEN 'Saldo acaba em menos de 1 dia (R$ ' || replace(round(bal, 2)::text, '.', ',') || ')' END,
      CASE WHEN is_active AND conj > 0 AND coalesce(bal, 1) > 0 AND ultimo_gasto >= hoje - 14 AND ultimo_gasto < hoje - 2 AND sp_2d_hoje < 1
           THEN 'Campanha ativa sem gastar desde ' || to_char(ultimo_gasto, 'DD/MM') END,
      CASE WHEN is_active AND conj > 0 AND em24h >= conj THEN 'Todos os anúncios terminam até ' || to_char(prox AT TIME ZONE 'America/Sao_Paulo', 'DD/MM "às" HH24:MI') END,
      CASE WHEN sc7 >= greatest(100, 2 * coalesce(cpr28, 0)) AND r7 = 0 THEN 'R$ ' || round(sc7) || ' em 7 dias sem nenhum resultado' END,
      CASE WHEN r7 > 0 AND sc7 >= 50 AND cpr7 >= 2 * cpr28 THEN 'Custo por resultado ' || replace(round(cpr7 / cpr28, 1)::text, '.', ',') || 'x o normal (R$ ' || replace(round(cpr28, 2)::text, '.', ',') || ' → R$ ' || replace(round(cpr7, 2)::text, '.', ',') || ')' END
    ], NULL) AS urg,
    array_remove(ARRAY[
      CASE WHEN is_active AND conj > 0 AND ultimo_gasto >= hoje - 14 AND bal_dias >= 1 AND bal_dias < 3 THEN 'Saldo para cerca de ' || replace(round(bal_dias, 1)::text, '.', ',') || ' dias' END,
      CASE WHEN r7 > 0 AND sc7 >= 50 AND cpr7 >= 1.3 * cpr28 AND cpr7 < 2 * cpr28 THEN 'Custo por resultado ' || round((cpr7 / cpr28 - 1) * 100) || '% acima do normal (R$ ' || replace(round(cpr28, 2)::text, '.', ',') || ' → R$ ' || replace(round(cpr7, 2)::text, '.', ',') || ')' END,
      CASE WHEN is_active AND venc_qt > 0 AND NOT (em24h >= conj) THEN venc_qt || CASE WHEN venc_qt = 1 THEN ' conjunto termina em ' ELSE ' conjuntos terminam; o primeiro em ' END || to_char(prox AT TIME ZONE 'America/Sao_Paulo', 'DD/MM "às" HH24:MI') END,
      CASE WHEN is_active AND conj = 0 AND fim BETWEEN hoje - 7 AND hoje THEN 'Período da campanha terminou em ' || to_char(fim, 'DD/MM') END,
      CASE WHEN monthly_budget > 0 AND sp_mes > monthly_budget THEN 'Gasto do mês passou do orçamento (' || round(sp_mes / monthly_budget * 100) || '%)' END
    ], NULL) AS obs
  FROM base b
)
SELECT id AS ad_account_id,
  CASE WHEN cardinality(urg) > 0 THEN 'red' WHEN cardinality(obs) > 0 THEN 'yellow'
       WHEN NOT recente OR conj = 0 THEN 'gray' ELSE 'green' END AS status,
  CASE WHEN cardinality(urg) > 0 THEN urg || obs WHEN cardinality(obs) > 0 THEN obs
       WHEN conj = 0 AND fim IS NOT NULL THEN ARRAY['Período terminou em ' || to_char(fim, 'DD/MM')]
       WHEN conj = 0 THEN ARRAY['Nenhum conjunto ativo']
       WHEN NOT recente THEN ARRAY[CASE WHEN bal <= 0 THEN 'Sem veicular há mais de 14 dias, saldo zerado' ELSE 'Sem veicular há mais de 14 dias' END]
       ELSE ARRAY[]::text[] END AS reasons,
  r7 AS goal_results_7d, round(sc7, 2) AS goal_spend_7d, round(cpr7, 2) AS goal_cost_7d, round(cpr28, 2) AS goal_cost_28d
FROM regras;
GRANT SELECT ON v_account_status TO meta_ads_bi_app, meta_ads_bi_reader, meta_ads_bi_writer;

-- v_account_health é recriada em sql/ad_counts.sql (usa esta view e as contagens)
