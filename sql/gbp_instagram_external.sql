-- Instagram de fora da BM como fonte das postagens automáticas do Google Meu Negócio.
-- Na tela "Postagens do mês" o Admin cola o @ ou o link do Instagram do cliente. O robô
-- "GBP Instagram Externo" lê as postagens públicas pela Business Discovery da Meta (só contas
-- comerciais ou de criador) e o "GBP Instagram Auto Post" passa a usá-las como fonte do local.
-- Quando o local tem Instagram de fora, ele vale no lugar do Instagram da BM.
BEGIN;

CREATE TABLE IF NOT EXISTS gbp_external_instagram (
  gmb_location_id bigint PRIMARY KEY REFERENCES gmb_locations(id) ON DELETE CASCADE,
  username        text NOT NULL CHECK (username ~ '^[a-z0-9._]{1,30}$'),
  ig_user_id      text,
  display_name    text,
  media_count     integer,
  last_fetch_at   timestamptz,
  last_fetch_ok   boolean,
  last_error      text,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS gbp_external_instagram_posts (
  id              bigserial PRIMARY KEY,
  gmb_location_id bigint NOT NULL REFERENCES gmb_locations(id) ON DELETE CASCADE,
  media_id        text NOT NULL,
  caption         text,
  media_type      text,
  media_url       text,          -- link da imagem (expira em alguns dias; renovado a cada busca)
  permalink       text,
  posted_at       timestamptz,
  fetched_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE (gmb_location_id, media_id)
);
CREATE INDEX IF NOT EXISTS idx_gbp_ext_ig_posts_loc ON gbp_external_instagram_posts (gmb_location_id, posted_at DESC);

-- Postagem automática pode vir de um post da BM (instagram_post_id) ou de fora (external_post_id).
ALTER TABLE gbp_instagram_auto_posts ALTER COLUMN instagram_post_id DROP NOT NULL;
ALTER TABLE gbp_instagram_auto_posts
  ADD COLUMN IF NOT EXISTS external_post_id bigint REFERENCES gbp_external_instagram_posts(id) ON DELETE CASCADE;
DO $$ BEGIN
  ALTER TABLE gbp_instagram_auto_posts ADD CONSTRAINT gbp_ig_auto_posts_one_source
    CHECK ((instagram_post_id IS NOT NULL) <> (external_post_id IS NOT NULL));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
CREATE UNIQUE INDEX IF NOT EXISTS gbp_ig_auto_posts_ext_uq ON gbp_instagram_auto_posts (gmb_location_id, external_post_id)
  WHERE external_post_id IS NOT NULL;

-- "@cliente", "cliente", "instagram.com/cliente/?hl=pt" → "cliente"
CREATE OR REPLACE FUNCTION gbp_instagram_username(p_input text) RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT nullif(lower(substring(
    regexp_replace(regexp_replace(btrim(coalesce(p_input, '')), '^(https?://)?(www\.)?(instagram\.com|instagr\.am)/', '', 'i'), '^@', '')
    FROM '^([A-Za-z0-9._]{1,30})')), '')
$$;

-- Vincula (ou troca) o Instagram de fora de um local. A busca roda em até 10 minutos.
CREATE OR REPLACE FUNCTION gbp_set_external_instagram(p_location_id bigint, p_input text)
RETURNS gbp_external_instagram LANGUAGE plpgsql AS $$
DECLARE
  v_user text := gbp_instagram_username(p_input);
  r gbp_external_instagram;
BEGIN
  IF v_user IS NULL OR v_user IN ('p', 'reel', 'reels', 'stories', 'explore') THEN
    RAISE EXCEPTION 'Instagram inválido. Use o @ do perfil ou o link instagram.com/perfil.' USING ERRCODE = '22023';
  END IF;
  INSERT INTO gbp_external_instagram (gmb_location_id, username)
  VALUES (p_location_id, v_user)
  ON CONFLICT (gmb_location_id) DO UPDATE SET
    username = EXCLUDED.username,
    ig_user_id = CASE WHEN gbp_external_instagram.username = EXCLUDED.username THEN gbp_external_instagram.ig_user_id END,
    last_fetch_at = NULL, last_fetch_ok = NULL, last_error = NULL, updated_at = now()
  RETURNING * INTO r;
  -- trocou de perfil: os posts do perfil anterior não servem mais
  DELETE FROM gbp_external_instagram_posts p WHERE p.gmb_location_id = p_location_id
    AND NOT EXISTS (SELECT 1 FROM gbp_instagram_auto_posts a WHERE a.external_post_id = p.id)
    AND r.ig_user_id IS NULL;
  RETURN r;
END $$;

-- Candidatos da postagem automática: Instagram de fora (quando o local tem) ou o da BM.
CREATE OR REPLACE VIEW v_gbp_instagram_candidate AS
SELECT DISTINCT ON (x.gmb_location_id) x.gmb_location_id, x.instagram_post_id, x.meta_media_id, x.caption,
  x.latitude, x.longitude, x.postou_na_semana, x.media_type, x.external_post_id, x.direct_media_url, x.source
FROM (
  SELECT e.gmb_location_id, ip.id AS instagram_post_id, ip.meta_media_id, ip.caption, l.latitude, l.longitude,
    e.postou_na_semana, ip.media_type, NULL::bigint AS external_post_id, NULL::text AS direct_media_url,
    'bm'::text AS source, ip.posted_at
  FROM v_gbp_auto_post_eligible e
  JOIN gmb_locations l ON l.id = e.gmb_location_id
  JOIN report_client_gmb_locations r ON r.gmb_location_id = e.gmb_location_id
  JOIN report_client_instagram ri ON ri.report_client_id = r.report_client_id
  JOIN instagram_posts ip ON ip.instagram_account_id = ri.instagram_account_id
  LEFT JOIN gbp_instagram_auto_posts u ON u.gmb_location_id = e.gmb_location_id AND u.instagram_post_id = ip.id
  WHERE u.id IS NULL
    AND NOT EXISTS (SELECT 1 FROM gbp_external_instagram x WHERE x.gmb_location_id = e.gmb_location_id)
    AND (e.instagram_source_account_id IS NULL OR e.instagram_source_account_id = ri.instagram_account_id)
    AND ip.media_type IN ('IMAGE', 'CAROUSEL_ALBUM')
    AND ip.posted_at >= now() - interval '30 days'
    AND length(btrim(coalesce(ip.caption, ''))) >= 20
  UNION ALL
  SELECT e.gmb_location_id, NULL::bigint, NULL::text, xp.caption, l.latitude, l.longitude,
    e.postou_na_semana, xp.media_type, xp.id, xp.media_url, 'externo', xp.posted_at
  FROM v_gbp_auto_post_eligible e
  JOIN gmb_locations l ON l.id = e.gmb_location_id
  JOIN gbp_external_instagram x ON x.gmb_location_id = e.gmb_location_id AND x.last_fetch_ok
  JOIN gbp_external_instagram_posts xp ON xp.gmb_location_id = e.gmb_location_id
  LEFT JOIN gbp_instagram_auto_posts u ON u.gmb_location_id = e.gmb_location_id AND u.external_post_id = xp.id
  WHERE u.id IS NULL
    AND xp.media_type IN ('IMAGE', 'CAROUSEL_ALBUM') AND xp.media_url IS NOT NULL
    AND xp.posted_at >= now() - interval '30 days'
    AND length(btrim(coalesce(xp.caption, ''))) >= 20
) x
ORDER BY x.gmb_location_id, x.posted_at DESC;

-- Tela "Postagens do mês": de qual Instagram cada local puxa.
CREATE OR REPLACE VIEW v_gbp_posts_month_by_location AS
SELECT rcgl.report_client_id, rc.name AS client_name, rc.is_active AS client_is_active, l.id AS gmb_location_id, l.title AS location_title,
  COALESCE(s.instagram_auto_post, true) AS auto_post_enabled,
  COALESCE(s.instagram_auto_post_target::integer, 4) AS target,
  COALESCE((SELECT count(*) FROM gmb_local_posts p WHERE p.gmb_location_id = l.id AND p.state = 'LIVE' AND p.create_time >= date_trunc('month', now())), 0::bigint) AS posts_this_month,
  COALESCE((SELECT count(*) FROM gbp_instagram_auto_posts ap LEFT JOIN gbp_actions a ON a.id = ap.gbp_action_id
    WHERE ap.gmb_location_id = l.id AND ap.created_at >= date_trunc('month', now()) AND a.status IS DISTINCT FROM 'rejected'), 0::bigint) AS auto_posts_this_month,
  (SELECT max(p.create_time) FROM gmb_local_posts p WHERE p.gmb_location_id = l.id AND p.state = 'LIVE') AS last_post_at,
  (SELECT string_agg(DISTINCT ia.username, ', ') FROM report_client_instagram ri JOIN instagram_accounts ia ON ia.id = ri.instagram_account_id
    WHERE ri.report_client_id = rcgl.report_client_id AND ia.username IS NOT NULL) AS bm_instagram,
  x.username AS external_instagram,
  x.last_fetch_at AS external_last_fetch_at,
  x.last_fetch_ok AS external_ok,
  x.last_error AS external_error,
  (SELECT count(*) FROM gbp_external_instagram_posts xp WHERE xp.gmb_location_id = l.id AND xp.posted_at >= now() - interval '30 days') AS external_recent_posts
FROM report_client_gmb_locations rcgl
  JOIN report_clients rc ON rc.id = rcgl.report_client_id
  JOIN gmb_locations l ON l.id = rcgl.gmb_location_id
  LEFT JOIN gbp_location_settings s ON s.gmb_location_id = l.id
  LEFT JOIN gbp_external_instagram x ON x.gmb_location_id = l.id;

GRANT SELECT, INSERT, UPDATE, DELETE ON gbp_external_instagram, gbp_external_instagram_posts TO meta_ads_bi_app, meta_ads_bi_writer;
GRANT SELECT ON gbp_external_instagram, gbp_external_instagram_posts TO meta_ads_bi_reader;
GRANT USAGE, SELECT ON SEQUENCE gbp_external_instagram_posts_id_seq TO meta_ads_bi_app, meta_ads_bi_writer;
GRANT SELECT ON v_gbp_instagram_candidate, v_gbp_posts_month_by_location TO meta_ads_bi_app, meta_ads_bi_writer, meta_ads_bi_reader;
GRANT UPDATE ON gbp_instagram_auto_posts TO meta_ads_bi_app, meta_ads_bi_writer;
REVOKE ALL ON FUNCTION gbp_set_external_instagram(bigint, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION gbp_set_external_instagram(bigint, text), gbp_instagram_username(text) TO meta_ads_bi_app, meta_ads_bi_writer;

-- Grava o resultado de uma busca da Business Discovery (robô "GBP Instagram Externo").
-- p_posts: [{id, caption, media_type, media_url, permalink, timestamp}]
CREATE OR REPLACE FUNCTION gbp_external_instagram_save(p_location_id bigint, p_ok boolean, p_error text, p_profile jsonb, p_posts jsonb)
RETURNS integer LANGUAGE plpgsql AS $$
DECLARE n integer := 0;
BEGIN
  UPDATE gbp_external_instagram SET
    last_fetch_at = now(), last_fetch_ok = p_ok,
    last_error = CASE WHEN p_ok THEN NULL ELSE left(coalesce(p_error, 'falha sem detalhe'), 300) END,
    ig_user_id = coalesce(p_profile->>'id', ig_user_id),
    display_name = coalesce(p_profile->>'name', display_name),
    media_count = coalesce((p_profile->>'media_count')::int, media_count),
    updated_at = now()
  WHERE gmb_location_id = p_location_id;
  IF p_ok THEN
    INSERT INTO gbp_external_instagram_posts (gmb_location_id, media_id, caption, media_type, media_url, permalink, posted_at, fetched_at)
    SELECT p_location_id, x->>'id', x->>'caption', x->>'media_type', nullif(x->>'media_url', ''), x->>'permalink',
           (x->>'timestamp')::timestamptz, now()
    FROM jsonb_array_elements(coalesce(p_posts, '[]'::jsonb)) x
    WHERE x->>'id' IS NOT NULL
    ON CONFLICT (gmb_location_id, media_id) DO UPDATE SET
      caption = EXCLUDED.caption, media_type = EXCLUDED.media_type, media_url = EXCLUDED.media_url,
      permalink = EXCLUDED.permalink, posted_at = EXCLUDED.posted_at, fetched_at = now();
    GET DIAGNOSTICS n = ROW_COUNT;
  END IF;
  RETURN n;
END $$;
REVOKE ALL ON FUNCTION gbp_external_instagram_save(bigint, boolean, text, jsonb, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION gbp_external_instagram_save(bigint, boolean, text, jsonb, jsonb) TO meta_ads_bi_app, meta_ads_bi_writer;

COMMIT;
