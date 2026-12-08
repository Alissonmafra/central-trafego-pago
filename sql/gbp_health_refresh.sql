-- Análise do GMN busca o perfil atualizado no Google antes de calcular a nota.
-- "Coletar e avaliar" lia só as tabelas sincronizadas 1x/dia (07:10): melhorias feitas no
-- Google não entravam na nota até o dia seguinte. Agora o pedido nasce "running" (a tela já
-- mostra como em andamento), o workflow "GBP Health Refresh" atualiza aquele local (perfil,
-- avaliações, fotos, postagens) e devolve para 'pending', quando o Health Check Runner avalia.
-- Se a atualização falhar ou travar (> 4 min), o pedido segue com os dados salvos.

ALTER TABLE gbp_health_check_jobs ADD COLUMN IF NOT EXISTS refresh_started_at timestamptz;

CREATE OR REPLACE FUNCTION gbp_job_wait_refresh() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.job_type = 'collect_and_evaluate' AND NEW.status = 'pending' THEN
    NEW.status := 'running';
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS gbp_job_wait_refresh ON gbp_health_check_jobs;
CREATE TRIGGER gbp_job_wait_refresh BEFORE INSERT ON gbp_health_check_jobs
  FOR EACH ROW EXECUTE FUNCTION gbp_job_wait_refresh();
