-- Relatório avançado público: inclui a foto das postagens (o alerta de mídia conta fotos de postagens).
CREATE OR REPLACE FUNCTION public.gbp_public_advanced_report(p_token text, p_since date DEFAULT NULL::date, p_code text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_loc bigint;
  v_expires timestamptz;
  v_code text;
  v_show boolean;
  v_check gbp_health_checks;
  v_result jsonb;
BEGIN
  SELECT gmb_location_id, expires_at, access_code, show_data INTO v_loc, v_expires, v_code, v_show
  FROM report_shares
  WHERE token = p_token AND revoked_at IS NULL AND expires_at > now();
  IF v_loc IS NULL THEN
    RETURN NULL;
  END IF;
  IF v_code IS NOT NULL AND (p_code IS NULL OR p_code <> v_code) THEN
    RETURN jsonb_build_object('locked', true);
  END IF;

  SELECT * INTO v_check FROM gbp_health_checks WHERE gmb_location_id = v_loc ORDER BY created_at DESC LIMIT 1;

  SELECT jsonb_build_object(
    'locked', false,
    'showData', v_show,
    'expiresAt', v_expires,
    'location', (SELECT jsonb_build_object(
        'title', l.title, 'locality', l.locality, 'administrative_area', l.administrative_area,
        'primary_category', l.primary_category, 'address_lines', l.address_lines)
      FROM gmb_locations l WHERE l.id = v_loc),
    'agency', (SELECT to_jsonb(s) - 'id' - 'updated_at' FROM report_settings s WHERE s.id = 1),
    'comments', (SELECT coalesce(jsonb_agg(jsonb_build_object(
        'module', c.module, 'section', c.section, 'body', c.body, 'author', c.author, 'createdAt', c.created_at)
        ORDER BY c.created_at), '[]'::jsonb)
      FROM report_comments c WHERE c.gmb_location_id = v_loc),
    'health', CASE WHEN v_check.id IS NULL OR NOT v_show THEN NULL ELSE jsonb_build_object(
        'score', v_check.score, 'band', v_check.band, 'createdAt', v_check.created_at,
        'items', (SELECT coalesce(jsonb_agg(jsonb_build_object(
            'key', i.criterion_key, 'name', c.name, 'why', c.why, 'status', i.status,
            'message', i.message, 'action', i.action) ORDER BY c.sort_order), '[]'::jsonb)
          FROM gbp_health_check_items i JOIN gbp_criteria c ON c.key = i.criterion_key
          WHERE i.health_check_id = v_check.id)) END,
    'reviews', CASE WHEN NOT v_show THEN '[]'::jsonb ELSE (SELECT coalesce(jsonb_agg(jsonb_build_object(
        'star_rating', r.star_rating, 'comment', r.comment, 'comment_pt', r.comment_pt,
        'review_create_time', r.review_create_time, 'reply_comment', r.reply_comment,
        'reply_update_time', r.reply_update_time) ORDER BY r.review_create_time DESC), '[]'::jsonb)
      FROM (SELECT * FROM gmb_reviews x
            WHERE x.gmb_location_id = v_loc AND (p_since IS NULL OR x.review_create_time::date >= p_since)
            ORDER BY x.review_create_time DESC LIMIT 1000) r) END,
    'metrics', CASE WHEN NOT v_show THEN '[]'::jsonb ELSE (SELECT coalesce(jsonb_agg(jsonb_build_object(
        'date', m.date, 'impressions_desktop_maps', m.impressions_desktop_maps,
        'impressions_desktop_search', m.impressions_desktop_search, 'impressions_mobile_maps', m.impressions_mobile_maps,
        'impressions_mobile_search', m.impressions_mobile_search, 'conversations', m.conversations,
        'direction_requests', m.direction_requests, 'call_clicks', m.call_clicks, 'website_clicks', m.website_clicks,
        'bookings', m.bookings, 'food_orders', m.food_orders, 'food_menu_clicks', m.food_menu_clicks) ORDER BY m.date), '[]'::jsonb)
      FROM gmb_daily_metrics m
      WHERE m.gmb_location_id = v_loc AND (p_since IS NULL OR m.date >= p_since)) END,
    'media', CASE WHEN NOT v_show THEN '[]'::jsonb ELSE (SELECT coalesce(jsonb_agg(jsonb_build_object(
        'media_format', x.media_format, 'create_time', x.create_time, 'is_customer', x.is_customer, 'category', x.category)), '[]'::jsonb)
      FROM gmb_media x WHERE x.gmb_location_id = v_loc) END,
    'posts', CASE WHEN NOT v_show THEN '[]'::jsonb ELSE (SELECT coalesce(jsonb_agg(jsonb_build_object(
        'create_time', p.create_time, 'topic_type', p.topic_type, 'summary', p.summary, 'cta_type', p.cta_type, 'media_url', p.media_url)
        ORDER BY p.create_time DESC), '[]'::jsonb)
      FROM (SELECT * FROM gmb_local_posts x WHERE x.gmb_location_id = v_loc ORDER BY x.create_time DESC LIMIT 500) p) END,
    'keywords', CASE WHEN NOT v_show THEN '[]'::jsonb ELSE (SELECT coalesce(jsonb_agg(jsonb_build_object(
        'month', k.month, 'keyword', k.keyword, 'impressions', k.impressions, 'below_threshold', k.below_threshold)
        ORDER BY k.month DESC), '[]'::jsonb)
      FROM (SELECT * FROM gmb_search_keywords x WHERE x.gmb_location_id = v_loc ORDER BY x.month DESC, x.impressions DESC NULLS LAST LIMIT 300) k) END,
    'reputation', CASE WHEN NOT v_show THEN NULL ELSE (SELECT ra.result FROM reputation_analyses ra
      WHERE ra.gmb_location_id = v_loc AND ra.status = 'done' ORDER BY ra.id DESC LIMIT 1) END
  ) INTO v_result;

  RETURN v_result;
END
$function$;
