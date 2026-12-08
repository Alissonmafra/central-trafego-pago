-- Aprovação das postagens automáticas do Google Meu Negócio (Instagram -> GMN).
-- A trava fica no banco: postagem criada pelo robô nasce em 'review' e só publica depois de aprovada.
BEGIN;
ALTER TABLE gbp_actions DROP CONSTRAINT gbp_actions_status_check;
ALTER TABLE gbp_actions ADD CONSTRAINT gbp_actions_status_check
  CHECK (status IN ('pending', 'running', 'done', 'error', 'review', 'rejected'));
ALTER TABLE gbp_actions ADD COLUMN IF NOT EXISTS reviewed_by bigint REFERENCES employees(id) ON DELETE SET NULL;
ALTER TABLE gbp_actions ADD COLUMN IF NOT EXISTS reviewed_at timestamptz;

CREATE OR REPLACE FUNCTION gbp_auto_post_to_review() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  -- só o robô usa a pasta instagram-auto/; postagem feita por um funcionário não passa por aqui
  IF NEW.action_type = 'local_post_create' AND NEW.status = 'pending' AND NEW.requested_by IS NULL
     AND NEW.payload->>'image_url' LIKE '%/instagram-auto/%' THEN
    NEW.status := 'review';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_gbp_auto_post_to_review ON gbp_actions;
CREATE TRIGGER trg_gbp_auto_post_to_review BEFORE INSERT ON gbp_actions FOR EACH ROW EXECUTE FUNCTION gbp_auto_post_to_review();

CREATE OR REPLACE VIEW v_gbp_auto_posts_review AS
SELECT a.id, a.status, a.created_at, a.gmb_location_id, l.title AS location_title, l.locality,
  (SELECT string_agg(DISTINCT rc.name, ', ') FROM report_client_gmb_locations r JOIN report_clients rc ON rc.id = r.report_client_id
    WHERE r.gmb_location_id = l.id) AS client_name,
  a.payload->>'summary' AS summary, a.payload->>'image_url' AS image_url,
  ip.caption AS instagram_caption, ip.permalink AS instagram_permalink, ip.posted_at AS instagram_posted_at, ia.username AS instagram_username
FROM gbp_actions a
JOIN gmb_locations l ON l.id = a.gmb_location_id
LEFT JOIN gbp_instagram_auto_posts ap ON ap.gbp_action_id = a.id
LEFT JOIN instagram_posts ip ON ip.id = ap.instagram_post_id
LEFT JOIN instagram_accounts ia ON ia.id = ip.instagram_account_id
WHERE a.status = 'review';
REVOKE ALL ON v_gbp_auto_posts_review FROM PUBLIC;
GRANT SELECT ON v_gbp_auto_posts_review TO meta_ads_bi_reader, meta_ads_bi_writer;

CREATE OR REPLACE FUNCTION gbp_review_auto_post(p_action_id bigint, p_approve boolean, p_summary text DEFAULT NULL) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  claims jsonb := NULLIF(current_setting('request.jwt.claims', true), '')::jsonb;
  txt text := nullif(trim(coalesce(p_summary, '')), '');
BEGIN
  IF claims IS NULL OR claims->>'employee_id' IS NULL THEN
    RAISE EXCEPTION 'É preciso estar logado para aprovar postagens' USING ERRCODE = '42501';
  END IF;
  IF p_approve IS NULL THEN RAISE EXCEPTION 'Informe se a postagem foi aprovada' USING ERRCODE = '22000'; END IF;
  IF p_approve AND length(coalesce(txt, 'x')) > 1500 THEN
    RAISE EXCEPTION 'O texto precisa ter no máximo 1500 caracteres' USING ERRCODE = '22000';
  END IF;
  UPDATE gbp_actions SET
    status = CASE WHEN p_approve THEN 'pending' ELSE 'rejected' END,
    payload = CASE WHEN p_approve AND txt IS NOT NULL THEN payload || jsonb_build_object('summary', txt) ELSE payload END,
    reviewed_by = (claims->>'employee_id')::bigint, reviewed_at = now()
  WHERE id = p_action_id AND status = 'review';
  IF NOT FOUND THEN RAISE EXCEPTION 'Essa postagem já foi revisada' USING ERRCODE = 'P0002'; END IF;
END $$;
REVOKE ALL ON FUNCTION gbp_review_auto_post(bigint, boolean, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION gbp_review_auto_post(bigint, boolean, text) TO meta_ads_bi_reader, meta_ads_bi_writer;

-- rejeitada não conta para a meta do mês
CREATE OR REPLACE VIEW v_gbp_posts_month_by_location AS
SELECT rcgl.report_client_id, rc.name AS client_name, rc.is_active AS client_is_active, l.id AS gmb_location_id, l.title AS location_title,
  COALESCE(s.instagram_auto_post, true) AS auto_post_enabled,
  COALESCE(s.instagram_auto_post_target::integer, 4) AS target,
  COALESCE((SELECT count(*) FROM gmb_local_posts p WHERE p.gmb_location_id = l.id AND p.state = 'LIVE' AND p.create_time >= date_trunc('month', now())), 0::bigint) AS posts_this_month,
  COALESCE((SELECT count(*) FROM gbp_instagram_auto_posts ap LEFT JOIN gbp_actions a ON a.id = ap.gbp_action_id
    WHERE ap.gmb_location_id = l.id AND ap.created_at >= date_trunc('month', now()) AND a.status IS DISTINCT FROM 'rejected'), 0::bigint) AS auto_posts_this_month,
  (SELECT max(p.create_time) FROM gmb_local_posts p WHERE p.gmb_location_id = l.id AND p.state = 'LIVE') AS last_post_at
FROM report_client_gmb_locations rcgl
  JOIN report_clients rc ON rc.id = rcgl.report_client_id
  JOIN gmb_locations l ON l.id = rcgl.gmb_location_id
  LEFT JOIN gbp_location_settings s ON s.gmb_location_id = l.id;
COMMIT;
