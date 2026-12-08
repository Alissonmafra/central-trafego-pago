-- Correção (01/12/2026): "NOT (last_status = 'sending' AND ...)" dava NULL quando o cliente nunca
-- tinha sido enviado (last_status NULL) e excluía todos; o envio do dia 1º não achou ninguém.
CREATE OR REPLACE VIEW v_report_monthly_due AS
SELECT s.report_client_id
FROM report_monthly_sends s
JOIN report_clients c ON c.id = s.report_client_id
CROSS JOIN report_previous_month() p
WHERE s.is_active AND c.is_active
  AND ((s.include_meta AND c.report_token IS NOT NULL)
       OR (s.include_gbp AND EXISTS (SELECT 1 FROM report_client_gmb_locations g WHERE g.report_client_id = s.report_client_id)))
  AND s.last_period IS DISTINCT FROM p.period_start
  AND NOT coalesce(s.last_status = 'sending' AND s.last_attempt_at > now() - interval '30 minutes', false);
