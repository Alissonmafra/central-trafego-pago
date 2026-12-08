-- Capa do vídeo nas postagens (Reels, vídeo no feed e vídeo do Facebook).
-- cover_url: JPEG público no MinIO. cover_error: o post saiu, mas a capa não foi aceita pela rede.
BEGIN;
ALTER TABLE social_post_actions ADD COLUMN IF NOT EXISTS cover_url text;
ALTER TABLE social_post_actions ADD COLUMN IF NOT EXISTS cover_error text;
ALTER TABLE social_post_actions DROP CONSTRAINT IF EXISTS social_post_actions_cover_check;
ALTER TABLE social_post_actions ADD CONSTRAINT social_post_actions_cover_check
  CHECK (cover_url IS NULL OR (media_type = 'video' AND content_type <> 'stories' AND cover_url LIKE 'https://%'));
CREATE OR REPLACE VIEW v_social_post_actions AS
 SELECT spa.id, spa.report_client_id, rc.name AS client_name, spa.network, spa.content_type, spa.caption,
    spa.media_url, spa.media_type, spa.status, spa.meta_media_id, spa.permalink, spa.error,
    spa.requested_by AS employee_id, e.name AS employee_name, spa.created_at, spa.executed_at,
    ia.username AS instagram_username, fp.name AS facebook_page_name, spa.scheduled_at,
    COALESCE(spa.scheduled_at, spa.executed_at, spa.created_at) AS display_at,
    spa.delete_error, spa.deleted_at, spa.cover_url, spa.cover_error
   FROM social_post_actions spa
     JOIN report_clients rc ON rc.id = spa.report_client_id
     LEFT JOIN employees e ON e.id = spa.requested_by
     LEFT JOIN instagram_accounts ia ON ia.id = spa.instagram_account_id
     LEFT JOIN facebook_pages fp ON fp.id = spa.facebook_page_id;
COMMIT;
