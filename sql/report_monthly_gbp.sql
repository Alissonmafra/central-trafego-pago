-- Envio mensal: além do relatório de anúncios, o relatório avançado do Google Meu Negócio
-- (um PDF por local do GMN vinculado ao cliente), sempre com os dados do mês anterior.
-- Cada cliente escolhe o que recebe (include_meta / include_gbp) no mesmo grupo de WhatsApp.
BEGIN;

ALTER TABLE report_monthly_sends
  ADD COLUMN IF NOT EXISTS include_meta boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS include_gbp boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS last_share_ids bigint[],
  ADD COLUMN IF NOT EXISTS last_docs_total int,
  ADD COLUMN IF NOT EXISTS last_docs_ok int,
  ADD COLUMN IF NOT EXISTS last_doc_errors text[];

-- Relatório avançado público: aceita o fim do período (p_until) e traz o valor medido de cada critério.
DROP FUNCTION IF EXISTS gbp_public_advanced_report(text, date, text);
CREATE OR REPLACE FUNCTION public.gbp_public_advanced_report(p_token text, p_since date DEFAULT NULL::date, p_code text DEFAULT NULL::text, p_until date DEFAULT NULL::date)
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
            'message', i.message, 'action', i.action,
            'current_value', i.current_value, 'recommended_value', i.recommended_value) ORDER BY c.sort_order), '[]'::jsonb)
          FROM gbp_health_check_items i JOIN gbp_criteria c ON c.key = i.criterion_key
          WHERE i.health_check_id = v_check.id)) END,
    'reviews', CASE WHEN NOT v_show THEN '[]'::jsonb ELSE (SELECT coalesce(jsonb_agg(jsonb_build_object(
        'star_rating', r.star_rating, 'comment', r.comment, 'comment_pt', r.comment_pt,
        'review_create_time', r.review_create_time, 'reply_comment', r.reply_comment,
        'reply_update_time', r.reply_update_time) ORDER BY r.review_create_time DESC), '[]'::jsonb)
      FROM (SELECT * FROM gmb_reviews x
            WHERE x.gmb_location_id = v_loc AND (p_since IS NULL OR x.review_create_time::date >= p_since)
              AND (p_until IS NULL OR x.review_create_time::date <= p_until)
            ORDER BY x.review_create_time DESC LIMIT 1000) r) END,
    'metrics', CASE WHEN NOT v_show THEN '[]'::jsonb ELSE (SELECT coalesce(jsonb_agg(jsonb_build_object(
        'date', m.date, 'impressions_desktop_maps', m.impressions_desktop_maps,
        'impressions_desktop_search', m.impressions_desktop_search, 'impressions_mobile_maps', m.impressions_mobile_maps,
        'impressions_mobile_search', m.impressions_mobile_search, 'conversations', m.conversations,
        'direction_requests', m.direction_requests, 'call_clicks', m.call_clicks, 'website_clicks', m.website_clicks,
        'bookings', m.bookings, 'food_orders', m.food_orders, 'food_menu_clicks', m.food_menu_clicks) ORDER BY m.date), '[]'::jsonb)
      FROM gmb_daily_metrics m
      WHERE m.gmb_location_id = v_loc AND (p_since IS NULL OR m.date >= p_since)
        AND (p_until IS NULL OR m.date <= p_until)) END,
    'media', CASE WHEN NOT v_show THEN '[]'::jsonb ELSE (SELECT coalesce(jsonb_agg(jsonb_build_object(
        'media_format', x.media_format, 'create_time', x.create_time, 'is_customer', x.is_customer, 'category', x.category, 'thumbnail_url', x.thumbnail_url)), '[]'::jsonb)
      FROM gmb_media x WHERE x.gmb_location_id = v_loc) END,
    'posts', CASE WHEN NOT v_show THEN '[]'::jsonb ELSE (SELECT coalesce(jsonb_agg(jsonb_build_object(
        'create_time', p.create_time, 'topic_type', p.topic_type, 'summary', p.summary, 'cta_type', p.cta_type, 'media_url', p.media_url)
        ORDER BY p.create_time DESC), '[]'::jsonb)
      FROM (SELECT * FROM gmb_local_posts x WHERE x.gmb_location_id = v_loc ORDER BY x.create_time DESC LIMIT 500) p) END,
    'keywords', CASE WHEN NOT v_show THEN '[]'::jsonb ELSE (SELECT coalesce(jsonb_agg(jsonb_build_object(
        'month', k.month, 'keyword', k.keyword, 'impressions', k.impressions, 'below_threshold', k.below_threshold)
        ORDER BY k.month DESC), '[]'::jsonb)
      FROM (SELECT * FROM gmb_search_keywords x WHERE x.gmb_location_id = v_loc
              AND (p_until IS NULL OR (x.month >= date_trunc('month', p_since)::date AND x.month <= p_until)) ORDER BY x.month DESC, x.impressions DESC NULLS LAST LIMIT 300) k) END,
    'reputation', CASE WHEN NOT v_show THEN NULL ELSE (SELECT ra.result FROM reputation_analyses ra
      WHERE ra.gmb_location_id = v_loc AND ra.status = 'done' ORDER BY ra.id DESC LIMIT 1) END
  ) INTO v_result;

  RETURN v_result;
END
$function$;
GRANT EXECUTE ON FUNCTION gbp_public_advanced_report(text, date, text, date) TO PUBLIC;

-- Quem ainda não recebeu o do mês anterior (precisa ter algo para mandar).
CREATE OR REPLACE VIEW v_report_monthly_due AS
SELECT s.report_client_id
FROM report_monthly_sends s
JOIN report_clients c ON c.id = s.report_client_id
CROSS JOIN report_previous_month() p
WHERE s.is_active AND c.is_active
  AND ((s.include_meta AND c.report_token IS NOT NULL)
       OR (s.include_gbp AND EXISTS (SELECT 1 FROM report_client_gmb_locations g WHERE g.report_client_id = s.report_client_id)))
  AND s.last_period IS DISTINCT FROM p.period_start
  AND NOT (s.last_status = 'sending' AND s.last_attempt_at > now() - interval '30 minutes');

DROP FUNCTION IF EXISTS report_monthly_start(bigint);
CREATE FUNCTION report_monthly_start(p_client bigint)
RETURNS TABLE (report_client_id bigint, client_name text, report_token text, evolution_instance_name text,
               group_id text, group_name text, period_start date, period_end date, label text, file_name text, caption text)
LANGUAGE sql VOLATILE AS $$
  UPDATE report_monthly_sends s SET last_status = 'sending', last_error = NULL, last_attempt_at = now(),
         last_docs_total = 0, last_docs_ok = 0, last_doc_errors = '{}', last_share_ids = '{}'
  FROM report_clients c, report_previous_month() p
  WHERE s.report_client_id = p_client AND c.id = s.report_client_id
  RETURNING s.report_client_id, c.name, c.report_token, s.evolution_instance_name, s.group_id, s.group_name,
            p.period_start, p.period_end, p.label,
            'Relatorio ' || regexp_replace(c.name, '[^[:alnum:] ._-]', '', 'g') || ' - ' || replace(p.label, '/', '-') || '.pdf',
            '📊 *Relatório de resultados — ' || p.label || '*' || chr(10) || c.name || chr(10) || chr(10)
              || 'Segue em PDF o resumo do mês. Qualquer dúvida, estamos à disposição!' || chr(10) || '_Sua Agência_'
$$;

-- Lista os PDFs a mandar (anúncios e/ou um por local do GMN). Para o GMN cria um link de 1 dia,
-- que report_monthly_finish revoga no fim.
CREATE OR REPLACE FUNCTION report_monthly_docs(p_client bigint)
RETURNS TABLE (doc_label text, pdf_path text, file_name text, caption text)
LANGUAGE plpgsql VOLATILE AS $$
DECLARE
  s report_monthly_sends;
  c report_clients;
  p record;
  l record;
  v_id bigint;
  v_token text;
  v_safe text;
  v_n int := 0;
BEGIN
  SELECT * INTO s FROM report_monthly_sends x WHERE x.report_client_id = p_client;
  SELECT * INTO c FROM report_clients x WHERE x.id = p_client;
  SELECT * INTO p FROM report_previous_month();
  IF s.report_client_id IS NULL THEN RETURN; END IF;
  v_safe := regexp_replace(c.name, '[^[:alnum:] ._-]', '', 'g');

  IF s.include_meta AND c.report_token IS NOT NULL THEN
    doc_label := 'Anúncios';
    pdf_path := 'pdf-relatorio?token=' || c.report_token || '&from=' || p.period_start || '&to=' || p.period_end;
    file_name := 'Relatorio ' || v_safe || ' - ' || replace(p.label, '/', '-') || '.pdf';
    caption := '📊 *Relatório de resultados — ' || p.label || '*' || chr(10) || c.name || chr(10) || chr(10)
               || 'Segue em PDF o resumo do mês. Qualquer dúvida, estamos à disposição!' || chr(10) || '_Sua Agência_';
    v_n := v_n + 1;
    RETURN NEXT;
  END IF;

  IF s.include_gbp THEN
    FOR l IN SELECT gl.id, gl.title FROM report_client_gmb_locations g JOIN gmb_locations gl ON gl.id = g.gmb_location_id
             WHERE g.report_client_id = p_client ORDER BY gl.title LOOP
      v_token := encode(gen_random_bytes(24), 'hex');
      INSERT INTO report_shares (gmb_location_id, token, access_code, show_data, expires_at)
      VALUES (l.id, v_token, NULL, true, now() + interval '1 day') RETURNING id INTO v_id;
      UPDATE report_monthly_sends SET last_share_ids = array_append(coalesce(last_share_ids, '{}'), v_id) WHERE report_client_id = p_client;
      doc_label := 'Google Meu Negócio' || CASE WHEN l.title IS NOT NULL THEN ' (' || l.title || ')' ELSE '' END;
      pdf_path := 'pdf-avancado?token=' || v_token || '&from=' || p.period_start || '&to=' || p.period_end;
      file_name := 'Google Meu Negocio ' || left(regexp_replace(coalesce(l.title, c.name), '[^[:alnum:] ._-]', '', 'g'), 60) || ' - ' || replace(p.label, '/', '-') || '.pdf';
      caption := '📍 *Relatório do Google Meu Negócio — ' || p.label || '*' || chr(10) || coalesce(l.title, c.name) || chr(10) || chr(10)
                 || 'Como o perfil do Google se saiu no mês: visualizações, ligações, rotas, avaliações e a nota do perfil.' || chr(10) || '_Sua Agência_';
      v_n := v_n + 1;
      RETURN NEXT;
    END LOOP;
  END IF;

  UPDATE report_monthly_sends SET last_docs_total = v_n WHERE report_client_id = p_client;
END $$;

-- Anota o resultado de cada PDF (ok ou erro).
CREATE OR REPLACE FUNCTION report_monthly_note(p_client bigint, p_ok boolean, p_error text)
RETURNS void LANGUAGE sql VOLATILE AS $$
  UPDATE report_monthly_sends SET
    last_docs_ok = coalesce(last_docs_ok, 0) + CASE WHEN p_ok THEN 1 ELSE 0 END,
    last_doc_errors = CASE WHEN p_ok THEN last_doc_errors ELSE array_append(coalesce(last_doc_errors, '{}'), left(coalesce(p_error, 'falha'), 300)) END
  WHERE report_client_id = p_client
$$;

-- Fecha o envio a partir das anotações. Em teste (p_test) só devolve o resultado. Revoga os links do GMN.
DROP FUNCTION IF EXISTS report_monthly_finish(bigint, date, boolean, text);
CREATE FUNCTION report_monthly_finish(p_client bigint, p_period date, p_test boolean)
RETURNS jsonb LANGUAGE plpgsql VOLATILE AS $$
DECLARE
  s report_monthly_sends;
  v_ok boolean;
  v_err text;
BEGIN
  SELECT * INTO s FROM report_monthly_sends WHERE report_client_id = p_client;
  v_ok := coalesce(s.last_docs_total, 0) > 0 AND coalesce(s.last_docs_ok, 0) >= s.last_docs_total;
  v_err := CASE WHEN v_ok THEN NULL
                WHEN coalesce(s.last_docs_total, 0) = 0 THEN 'Nada para enviar: sem link de relatório de anúncios ou sem local do Google Meu Negócio vinculado.'
                ELSE coalesce(array_to_string(s.last_doc_errors, ' | '), '')
                     || CASE WHEN coalesce(array_length(s.last_doc_errors, 1), 0) = 0 THEN 'Nem todos os PDFs foram enviados.' ELSE '' END END;
  UPDATE report_shares SET revoked_at = now() WHERE id = ANY(coalesce(s.last_share_ids, '{}')) AND revoked_at IS NULL;
  IF NOT p_test THEN
    UPDATE report_monthly_sends SET
      last_status = CASE WHEN v_ok THEN 'sent' ELSE 'failed' END,
      last_error = CASE WHEN v_ok THEN NULL ELSE left(v_err, 500) END,
      last_period = CASE WHEN v_ok THEN p_period ELSE last_period END,
      last_sent_at = CASE WHEN v_ok THEN now() ELSE last_sent_at END
    WHERE report_client_id = p_client;
  ELSE
    UPDATE report_monthly_sends SET last_status = CASE WHEN last_status = 'sending' THEN NULL ELSE last_status END WHERE report_client_id = p_client AND last_status = 'sending';
  END IF;
  RETURN jsonb_build_object('status', CASE WHEN v_ok THEN 'sent' ELSE 'failed' END, 'message', v_err,
                            'sent', coalesce(s.last_docs_ok, 0), 'total', coalesce(s.last_docs_total, 0));
END $$;

REVOKE ALL ON FUNCTION report_monthly_start(bigint), report_monthly_docs(bigint), report_monthly_note(bigint, boolean, text), report_monthly_finish(bigint, date, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION report_monthly_start(bigint), report_monthly_docs(bigint), report_monthly_note(bigint, boolean, text), report_monthly_finish(bigint, date, boolean) TO meta_ads_bi_writer, meta_ads_bi_app;
GRANT SELECT ON v_report_monthly_due TO meta_ads_bi_app, meta_ads_bi_writer, meta_ads_bi_reader;

COMMIT;
