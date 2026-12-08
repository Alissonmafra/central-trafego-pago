-- Envio mensal do relatório em PDF no grupo de WhatsApp de cada cliente.
-- Todo dia 1º, às 9h, o robô "Relatório mensal em PDF" (n8n rptMonthlyRun01) gera o PDF
-- do mês anterior a partir do link público (/r/<token>) e manda no grupo escolhido.
-- last_period guarda o 1º dia do último mês enviado: garante um envio por mês.
BEGIN;

CREATE TABLE IF NOT EXISTS report_monthly_sends (
  report_client_id bigint PRIMARY KEY REFERENCES report_clients(id) ON DELETE CASCADE,
  evolution_instance_name text NOT NULL,
  group_id text NOT NULL CHECK (group_id LIKE '%@g.us'),
  group_name text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  last_period date,
  last_status text CHECK (last_status IN ('sending', 'sent', 'failed')),
  last_error text,
  last_attempt_at timestamptz,
  last_sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- O mês anterior no horário de Brasília (o que o relatório do dia 1º cobre).
CREATE OR REPLACE FUNCTION report_previous_month()
RETURNS TABLE (period_start date, period_end date, label text)
LANGUAGE sql STABLE AS $$
  WITH m AS (SELECT (date_trunc('month', now() AT TIME ZONE 'America/Sao_Paulo') - interval '1 month')::date AS s)
  SELECT s, (s + interval '1 month' - interval '1 day')::date,
         (ARRAY['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'])[extract(month FROM s)::int]
           || '/' || extract(year FROM s)::int
  FROM m
$$;

-- Clientes que ainda não receberam o relatório do mês anterior.
CREATE OR REPLACE VIEW v_report_monthly_due AS
SELECT s.report_client_id
FROM report_monthly_sends s
JOIN report_clients c ON c.id = s.report_client_id
CROSS JOIN report_previous_month() p
WHERE s.is_active AND c.is_active AND c.report_token IS NOT NULL
  AND s.last_period IS DISTINCT FROM p.period_start
  AND NOT (s.last_status = 'sending' AND s.last_attempt_at > now() - interval '30 minutes');

-- Marca o início do envio e devolve tudo que o robô precisa (nada se o cliente não estiver pronto).
CREATE OR REPLACE FUNCTION report_monthly_start(p_client bigint)
RETURNS TABLE (report_client_id bigint, client_name text, report_token text, evolution_instance_name text,
               group_id text, group_name text, period_start date, period_end date, label text, file_name text, caption text)
LANGUAGE sql VOLATILE AS $$
  UPDATE report_monthly_sends s SET last_status = 'sending', last_error = NULL, last_attempt_at = now()
  FROM report_clients c, report_previous_month() p
  WHERE s.report_client_id = p_client AND c.id = s.report_client_id AND c.report_token IS NOT NULL
  RETURNING s.report_client_id, c.name, c.report_token, s.evolution_instance_name, s.group_id, s.group_name,
            p.period_start, p.period_end, p.label,
            'Relatorio ' || regexp_replace(c.name, '[^[:alnum:] ._-]', '', 'g') || ' - ' || replace(p.label, '/', '-') || '.pdf',
            '📊 *Relatório de resultados — ' || p.label || '*' || chr(10) || c.name || chr(10) || chr(10)
              || 'Segue em PDF o resumo do mês. Qualquer dúvida, estamos à disposição!' || chr(10) || '_Sua Agência_'
$$;

CREATE OR REPLACE FUNCTION report_monthly_finish(p_client bigint, p_period date, p_ok boolean, p_error text)
RETURNS void LANGUAGE sql VOLATILE AS $$
  UPDATE report_monthly_sends SET
    last_status = CASE WHEN p_ok THEN 'sent' ELSE 'failed' END,
    last_error = CASE WHEN p_ok THEN NULL ELSE left(coalesce(p_error, 'falha sem detalhe'), 500) END,
    last_period = CASE WHEN p_ok THEN p_period ELSE last_period END,
    last_sent_at = CASE WHEN p_ok THEN now() ELSE last_sent_at END
  WHERE report_client_id = p_client
$$;

REVOKE ALL ON report_monthly_sends, v_report_monthly_due FROM PUBLIC;
REVOKE ALL ON FUNCTION report_previous_month(), report_monthly_start(bigint), report_monthly_finish(bigint, date, boolean, text) FROM PUBLIC;
GRANT SELECT, INSERT, UPDATE, DELETE ON report_monthly_sends TO meta_ads_bi_app, meta_ads_bi_writer;
GRANT SELECT ON report_monthly_sends TO meta_ads_bi_reader;
GRANT SELECT ON v_report_monthly_due TO meta_ads_bi_app, meta_ads_bi_writer, meta_ads_bi_reader;
GRANT EXECUTE ON FUNCTION report_previous_month() TO meta_ads_bi_app, meta_ads_bi_writer, meta_ads_bi_reader;
GRANT EXECUTE ON FUNCTION report_monthly_start(bigint), report_monthly_finish(bigint, date, boolean, text) TO meta_ads_bi_writer, meta_ads_bi_app;

COMMIT;
