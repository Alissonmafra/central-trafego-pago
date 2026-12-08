-- Postagens criadas por IA para quem não tem foto recente no Instagram.
-- Texto da IA + foto real do próprio perfil no Google. Tudo nasce em 'review' (Aprovar postagens).
BEGIN;
CREATE OR REPLACE FUNCTION gbp_auto_post_to_review() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.action_type = 'local_post_create' AND NEW.status = 'pending' AND NEW.requested_by IS NULL
     AND (NEW.payload->>'image_url' LIKE '%/instagram-auto/%' OR NEW.payload->>'origem' = 'ia') THEN
    NEW.status := 'review';
  END IF;
  RETURN NEW;
END $$;

-- Quem pode receber postagem automática agora (vale para os dois robôs: Instagram e IA)
--   abaixo da meta do mês, nada esperando aprovação e, na rodada normal, sem postagem nos últimos 6 dias
CREATE OR REPLACE VIEW v_gbp_auto_post_eligible AS
SELECT l.id AS gmb_location_id, coalesce(s.instagram_auto_post_target, 4) AS meta, c.mes, s.instagram_source_account_id,
  (EXISTS (SELECT 1 FROM gmb_local_posts p WHERE p.gmb_location_id = l.id AND p.state = 'LIVE' AND p.create_time > now() - interval '6 days')
   OR EXISTS (SELECT 1 FROM gbp_actions a WHERE a.gmb_location_id = l.id AND a.action_type = 'local_post_create' AND a.status = 'done' AND a.executed_at > now() - interval '6 days')) AS postou_na_semana
FROM gmb_locations l
LEFT JOIN gbp_location_settings s ON s.gmb_location_id = l.id
CROSS JOIN LATERAL (SELECT count(*) AS mes FROM gmb_local_posts p WHERE p.gmb_location_id = l.id AND p.state = 'LIVE' AND p.create_time >= date_trunc('month', now() AT TIME ZONE 'America/Sao_Paulo') AT TIME ZONE 'America/Sao_Paulo') c
WHERE l.is_managed AND EXISTS (SELECT 1 FROM report_client_gmb_locations r WHERE r.gmb_location_id = l.id)
  AND coalesce(s.included_in_management, true) AND coalesce(s.instagram_auto_post, true)
  AND c.mes < coalesce(s.instagram_auto_post_target, 4)
  AND NOT EXISTS (SELECT 1 FROM gbp_actions a WHERE a.gmb_location_id = l.id AND a.action_type = 'local_post_create' AND a.status IN ('review', 'pending', 'running'));

-- Postagem do Instagram mais nova ainda não usada (foto ou carrossel, até 30 dias, com legenda)
CREATE OR REPLACE VIEW v_gbp_instagram_candidate AS
SELECT DISTINCT ON (e.gmb_location_id) e.gmb_location_id, ip.id AS instagram_post_id, ip.meta_media_id, ip.caption, l.latitude, l.longitude, e.postou_na_semana, ip.media_type
FROM v_gbp_auto_post_eligible e
JOIN gmb_locations l ON l.id = e.gmb_location_id
JOIN report_client_gmb_locations r ON r.gmb_location_id = e.gmb_location_id
JOIN report_client_instagram ri ON ri.report_client_id = r.report_client_id
JOIN instagram_posts ip ON ip.instagram_account_id = ri.instagram_account_id
LEFT JOIN gbp_instagram_auto_posts u ON u.gmb_location_id = e.gmb_location_id AND u.instagram_post_id = ip.id
WHERE u.id IS NULL AND (e.instagram_source_account_id IS NULL OR e.instagram_source_account_id = ri.instagram_account_id)
  AND ip.media_type IN ('IMAGE', 'CAROUSEL_ALBUM') AND ip.posted_at >= now() - interval '30 days' AND length(trim(coalesce(ip.caption, ''))) >= 20
ORDER BY e.gmb_location_id, ip.posted_at DESC;
REVOKE ALL ON v_gbp_auto_post_eligible, v_gbp_instagram_candidate FROM PUBLIC;
GRANT SELECT ON v_gbp_auto_post_eligible, v_gbp_instagram_candidate TO meta_ads_bi_app;

-- Passo 1: pede os textos de quem não tem foto recente do Instagram.
--   p_force: rodada extra (ignora a regra dos 6 dias)
DROP FUNCTION IF EXISTS gbp_ai_autopost_request(bigint);
CREATE OR REPLACE FUNCTION gbp_ai_autopost_request(p_only bigint DEFAULT NULL, p_force boolean DEFAULT false) RETURNS int LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n int;
BEGIN
  INSERT INTO gbp_ai_jobs (gmb_location_id, job_type, payload)
  SELECT l.id, 'post_text', jsonb_build_object('post_type', 'novidade', 'auto_ia', to_char(now() AT TIME ZONE 'America/Sao_Paulo', 'IYYY-IW'),
    -- tema muda a cada pedido: depois de uma recusa não volta o mesmo assunto
    'brief', 'Tema: ' || (ARRAY['destaque um serviço ou produto principal do negócio', 'dê uma dica útil para quem procura esse tipo de serviço',
        'conte por que os clientes escolhem o negócio', 'convide a pessoa a conhecer o negócio de perto'])[1 + ((extract(week FROM now())::int + q.pedidos) % 4)]
      || '. Sobre o negócio: ' || CASE WHEN length(trim(coalesce(l.description, ''))) > 0 THEN left(l.description, 700) ELSE 'sem descrição no perfil' END
      || coalesce('. Serviços cadastrados no perfil: ' || q.servicos, '')
      || '. Regras: não invente preço, promoção, desconto, data, horário, endereço, telefone, prêmio, número ou resultado; não prometa cura, ganho de causa ou resultado garantido; não coloque links nem hashtags; use só o que está acima, o nome e a categoria.'
      || CASE WHEN length(coalesce(l.description, '')) < 150 THEN ' Como há pouca informação, fale de forma simples e geral sobre a categoria, sem detalhar serviços que não foram citados.' ELSE '' END)
  FROM v_gbp_auto_post_eligible e JOIN gmb_locations l ON l.id = e.gmb_location_id
  CROSS JOIN LATERAL (SELECT (SELECT count(*)::int FROM gbp_ai_jobs j WHERE j.gmb_location_id = l.id AND j.payload ? 'auto_ia') AS pedidos,
    (SELECT left(string_agg(x, ', '), 300) FROM (SELECT DISTINCT i #>> '{freeFormServiceItem,label,displayName}' AS x FROM jsonb_array_elements(CASE jsonb_typeof(l.service_items) WHEN 'array' THEN l.service_items ELSE '[]' END) i LIMIT 12) t WHERE x IS NOT NULL) AS servicos) q
  WHERE (p_only IS NULL OR l.id = p_only) AND (p_force OR NOT e.postou_na_semana)
    AND NOT EXISTS (SELECT 1 FROM v_gbp_instagram_candidate c WHERE c.gmb_location_id = l.id)
    -- no máximo 1 pedido por dia e, na rodada normal, 2 por semana (recusou, tenta mais uma vez)
    AND NOT EXISTS (SELECT 1 FROM gbp_ai_jobs j WHERE j.gmb_location_id = l.id AND j.payload ? 'auto_ia' AND j.created_at > now() - interval '20 hours')
    AND (p_force OR (SELECT count(*) FROM gbp_ai_jobs j WHERE j.gmb_location_id = l.id AND j.payload ? 'auto_ia' AND j.created_at > now() - interval '6 days') < 2);
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END $$;

-- Passo 2: com o texto pronto, junta uma foto do perfil (a menos usada) e manda para aprovação
CREATE OR REPLACE FUNCTION gbp_ai_autopost_collect() RETURNS int LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r record; m record; n int := 0;
BEGIN
  FOR r IN SELECT j.* FROM gbp_ai_jobs j WHERE j.payload ? 'auto_ia' AND j.status = 'done' AND j.created_at > now() - interval '2 days'
      AND length(coalesce(j.result->>'text', '')) > 40 AND NOT EXISTS (SELECT 1 FROM gbp_actions a WHERE a.payload->>'ai_job_id' = j.id::text) ORDER BY j.gmb_location_id
  LOOP
    SELECT g.google_media_name, g.thumbnail_url INTO m FROM gmb_media g
    WHERE g.gmb_location_id = r.gmb_location_id AND g.media_format = 'PHOTO' AND NOT coalesce(g.is_customer, false)
      AND coalesce(g.category, '') NOT IN ('PROFILE', 'LOGO', 'MENU') AND g.thumbnail_url LIKE 'https://%'
    ORDER BY (coalesce(g.category, '') = 'COVER'), (SELECT count(*) FROM gbp_actions a WHERE a.payload->>'media_name' = g.google_media_name), g.create_time DESC NULLS LAST LIMIT 1;
    INSERT INTO gbp_actions (gmb_location_id, action_type, payload)
    VALUES (r.gmb_location_id, 'local_post_create', jsonb_strip_nulls(jsonb_build_object('post_type', 'novidade', 'summary', r.result->>'text', 'origem', 'ia', 'ai_job_id', r.id::text,
      'media_name', m.google_media_name, 'image_url', regexp_replace(m.thumbnail_url, '=[a-z0-9-]+$', '=s1600'))));
    n := n + 1;
  END LOOP;
  RETURN n;
END $$;
REVOKE ALL ON FUNCTION gbp_ai_autopost_request(bigint, boolean), gbp_ai_autopost_collect() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION gbp_ai_autopost_request(bigint, boolean), gbp_ai_autopost_collect() TO meta_ads_bi_app;

-- Tela de aprovação: origem e endereço atual da foto (o link do Google muda com o tempo)
DROP VIEW IF EXISTS v_gbp_auto_posts_review;
CREATE VIEW v_gbp_auto_posts_review AS
SELECT a.id, a.status, a.created_at, a.gmb_location_id, l.title AS location_title, l.locality,
  (SELECT string_agg(DISTINCT rc.name, ', ') FROM report_client_gmb_locations r JOIN report_clients rc ON rc.id = r.report_client_id WHERE r.gmb_location_id = l.id) AS client_name,
  a.payload->>'summary' AS summary,
  coalesce((SELECT regexp_replace(g.thumbnail_url, '=[a-z0-9-]+$', '=s1600') FROM gmb_media g WHERE g.google_media_name = a.payload->>'media_name' LIMIT 1), a.payload->>'image_url') AS image_url,
  ip.caption AS instagram_caption, ip.permalink AS instagram_permalink, ip.posted_at AS instagram_posted_at, ia.username AS instagram_username,
  coalesce(a.payload->>'origem', 'instagram') AS origem
FROM gbp_actions a JOIN gmb_locations l ON l.id = a.gmb_location_id
LEFT JOIN gbp_instagram_auto_posts ap ON ap.gbp_action_id = a.id LEFT JOIN instagram_posts ip ON ip.id = ap.instagram_post_id LEFT JOIN instagram_accounts ia ON ia.id = ip.instagram_account_id
WHERE a.status = 'review';
REVOKE ALL ON v_gbp_auto_posts_review FROM PUBLIC;
GRANT SELECT ON v_gbp_auto_posts_review TO meta_ads_bi_reader, meta_ads_bi_writer;

CREATE OR REPLACE FUNCTION gbp_review_auto_post(p_action_id bigint, p_approve boolean, p_summary text DEFAULT NULL) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  claims jsonb := NULLIF(current_setting('request.jwt.claims', true), '')::jsonb;
  txt text := nullif(trim(coalesce(p_summary, '')), '');
BEGIN
  IF claims IS NULL OR claims->>'employee_id' IS NULL THEN RAISE EXCEPTION 'É preciso estar logado para aprovar postagens' USING ERRCODE = '42501'; END IF;
  IF p_approve IS NULL THEN RAISE EXCEPTION 'Informe se a postagem foi aprovada' USING ERRCODE = '22000'; END IF;
  IF p_approve AND length(coalesce(txt, 'x')) > 1500 THEN RAISE EXCEPTION 'O texto precisa ter no máximo 1500 caracteres' USING ERRCODE = '22000'; END IF;
  UPDATE gbp_actions a SET
    status = CASE WHEN p_approve THEN 'pending' ELSE 'rejected' END,
    payload = a.payload || jsonb_strip_nulls(jsonb_build_object(
      'summary', CASE WHEN p_approve THEN txt END,
      'image_url', CASE WHEN p_approve THEN (SELECT regexp_replace(g.thumbnail_url, '=[a-z0-9-]+$', '=s1600') FROM gmb_media g WHERE g.google_media_name = a.payload->>'media_name' LIMIT 1) END)),
    reviewed_by = (claims->>'employee_id')::bigint, reviewed_at = now()
  WHERE a.id = p_action_id AND a.status = 'review';
  IF NOT FOUND THEN RAISE EXCEPTION 'Essa postagem já foi revisada' USING ERRCODE = 'P0002'; END IF;
END $$;
COMMIT;
