-- Funil de Vendas Sua Agência (Método Cliente Exemplo)
-- Cruza leads (Meta Lead Ads + CRM DMhub + planilhas) com gasto por anúncio.
-- Alimentado pelo workflow n8n "[Funil] Leads → CRM → Planilhas" a cada 10 min.
-- Idempotente: pode ser reaplicado.

BEGIN;
SET LOCAL ROLE meta_ads_bi_app;

-- ---------------------------------------------------------------- brutos
CREATE TABLE IF NOT EXISTS meta_form_leads (
  leadgen_id   text PRIMARY KEY,
  created_time timestamptz NOT NULL,
  meta_ad_id   text,
  field_data   jsonb NOT NULL DEFAULT '{}'::jsonb,   -- {campo: valor}
  synced_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS crm_deals (
  id             text PRIMARY KEY,
  number         int,
  title          text,
  pipeline_id    text,
  pipeline_name  text,
  stage_id       text,
  stage_name     text,
  won            boolean,
  lost           boolean NOT NULL DEFAULT false,
  value          numeric(14,2),
  contact_name   text,
  contact_email  text,
  contact_phone  text,
  created_at     timestamptz,
  updated_at     timestamptz,
  deleted        boolean NOT NULL DEFAULT false,
  synced_at      timestamptz NOT NULL DEFAULT now()
);

-- Histórico próprio: a API do CRM só informa a etapa atual.
CREATE TABLE IF NOT EXISTS crm_deal_stage_history (
  deal_id       text NOT NULL,
  stage_id      text NOT NULL,
  stage_name    text,
  pipeline_name text,
  first_seen_at timestamptz NOT NULL,
  PRIMARY KEY (deal_id, stage_id)
);

-- Snapshot das abas das planilhas (normalizado no n8n).
CREATE TABLE IF NOT EXISTS funnel_sheet_rows (
  sheet_key   text NOT NULL,
  row_number  int  NOT NULL,
  data        jsonb NOT NULL,
  synced_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (sheet_key, row_number)
);

-- ---------------------------------------------------------------- consolidado
CREATE TABLE IF NOT EXISTS funnel_leads (
  id                   bigserial PRIMARY KEY,
  source               text NOT NULL,          -- form | site | outro
  created_at           timestamptz,
  name                 text,
  email                text,
  phone8               text,
  lead_keys            text[] NOT NULL DEFAULT '{}',
  meta_ad_id           text,
  campaign_name_raw    text,
  adset_name_raw       text,
  ad_name_raw          text,
  ad_id                bigint,
  adset_id             bigint,
  campaign_id          bigint,
  faturamento          text,
  dono                 text,
  is_mql               boolean,
  crm_deal_id          text,
  crm_stage_label      text,
  reached_agendada_at  timestamptz,
  reached_realizada_at timestamptz,
  reached_venda_at     timestamptz,
  venda_valor          numeric(14,2)
);
CREATE INDEX IF NOT EXISTS funnel_leads_created_idx ON funnel_leads (created_at);
ALTER TABLE funnel_leads
  ADD COLUMN IF NOT EXISTS utm_source   text,
  ADD COLUMN IF NOT EXISTS utm_medium   text,
  ADD COLUMN IF NOT EXISTS utm_campaign text,
  ADD COLUMN IF NOT EXISTS utm_content  text,
  ADD COLUMN IF NOT EXISTS utm_term     text,
  ADD COLUMN IF NOT EXISTS manual_stage text,   -- marcação feita à mão nas planilhas antigas
  ADD COLUMN IF NOT EXISTS manual_valor numeric(14,2),
  ADD COLUMN IF NOT EXISTS manual_from_page boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS excluded boolean NOT NULL DEFAULT false;

-- MQL marcado à mão na página (vence a regra automática). Guardado pela identidade da
-- pessoa (e-mail / telefone), porque funnel_leads é reconstruída a cada sincronização.
CREATE TABLE IF NOT EXISTS funnel_mql_manual (
  identity    text PRIMARY KEY,
  is_mql      boolean NOT NULL,
  set_by      bigint,
  set_at      timestamptz NOT NULL DEFAULT now()
);

-- Etapa marcada à mão na página para leads SEM negócio no CRM (com negócio, o CRM manda).
CREATE TABLE IF NOT EXISTS funnel_stage_manual (
  identity    text PRIMARY KEY,
  stage       text NOT NULL CHECK (stage IN ('agendada', 'realizada', 'venda')),
  valor       numeric(14,2),
  set_by      bigint,
  set_at      timestamptz NOT NULL DEFAULT now()
);

-- Leads excluídos na página (lixo, teste, duplicado): saem dos números, mas podem ser restaurados.
CREATE TABLE IF NOT EXISTS funnel_lead_excluded (
  identity    text PRIMARY KEY,
  set_by      bigint,
  set_at      timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------- helpers
CREATE OR REPLACE FUNCTION funnel_phone8(p text) RETURNS text
LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE WHEN length(d) >= 8 THEN right(d, 8) END
  FROM (SELECT regexp_replace(coalesce(p, ''), '\D', '', 'g') AS d) s
$$;

CREATE OR REPLACE FUNCTION funnel_email(p text) RETURNS text
LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE WHEN position('@' IN coalesce(p, '')) > 1 THEN lower(trim(p)) END
$$;

CREATE OR REPLACE FUNCTION funnel_identity(p_email text, p_phone8 text, p_keys text[]) RETURNS text
LANGUAGE sql IMMUTABLE AS $$
  SELECT coalesce('e:' || p_email, 'p:' || p_phone8, 'k:' || p_keys[1])
$$;

-- MQL = dono/sócio e faturamento acima da faixa mais baixa do formulário
-- ("até R$ 30 mil" / "ate-50k"). Sem resposta de faturamento → desconhecido (null).
CREATE OR REPLACE FUNCTION funnel_is_mql(p_fat text, p_dono text) RETURNS boolean
LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE
    WHEN p_dono ~* '^\s*n[aã]o' THEN false
    WHEN coalesce(trim(p_fat), '') !~ '\d' THEN NULL  -- sem valor (ex.: "sim" de outra pergunta)
    WHEN lower(trim(p_fat)) ~ '^at[eé]' THEN false
    ELSE true
  END
$$;

-- "R$ 2.597,00" -> 2597.00
CREATE OR REPLACE FUNCTION funnel_money(p text) RETURNS numeric
LANGUAGE sql IMMUTABLE AS $$
  SELECT nullif(replace(regexp_replace(coalesce(p, ''), '[^0-9,]', '', 'g'), ',', '.'), '')::numeric
$$;

-- ---------------------------------------------------------------- ingestão
CREATE OR REPLACE FUNCTION funnel_ingest_meta(p jsonb) RETURNS int
LANGUAGE plpgsql AS $$
DECLARE n int;
BEGIN
  INSERT INTO meta_form_leads (leadgen_id, created_time, meta_ad_id, field_data, synced_at)
  SELECT l->>'id', (l->>'created_time')::timestamptz, l->>'ad_id',
         coalesce((SELECT jsonb_object_agg(f->>'name', (SELECT string_agg(v, ', ') FROM jsonb_array_elements_text(f->'values') v))
                   FROM jsonb_array_elements(l->'field_data') f), '{}'::jsonb),
         now()
  FROM jsonb_array_elements(coalesce(p, '[]'::jsonb)) l
  WHERE l->>'id' IS NOT NULL
  ON CONFLICT (leadgen_id) DO UPDATE
    SET meta_ad_id = EXCLUDED.meta_ad_id, field_data = EXCLUDED.field_data, synced_at = now();
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END $$;

CREATE OR REPLACE FUNCTION funnel_ingest_crm(p jsonb) RETURNS int
LANGUAGE plpgsql AS $$
DECLARE n int;
BEGIN
  IF jsonb_typeof(p) <> 'array' OR jsonb_array_length(p) = 0 THEN
    RETURN 0;  -- resposta vazia/erro: não marca nada como excluído
  END IF;

  INSERT INTO crm_deals AS d (id, number, title, pipeline_id, pipeline_name, stage_id, stage_name,
                              won, lost, value, contact_name, contact_email, contact_phone,
                              created_at, updated_at, deleted, synced_at)
  SELECT x->>'id', (x->>'number')::int, x->>'title', x->>'pipelineId', x->'pipeline'->>'name',
         x->>'stageId', x->'stage'->>'name',
         (x->>'won')::boolean, (x->>'lostAt') IS NOT NULL,
         nullif(x->>'value', '')::numeric,
         x->'contact'->>'name', x->'contact'->>'email', x->'contact'->>'phone',
         (x->>'createdAt')::timestamptz, (x->>'updatedAt')::timestamptz,
         (x->>'deletedAt') IS NOT NULL, now()
  FROM jsonb_array_elements(p) x
  ON CONFLICT (id) DO UPDATE SET
    number = EXCLUDED.number, title = EXCLUDED.title,
    pipeline_id = EXCLUDED.pipeline_id, pipeline_name = EXCLUDED.pipeline_name,
    stage_id = EXCLUDED.stage_id, stage_name = EXCLUDED.stage_name,
    won = EXCLUDED.won, lost = EXCLUDED.lost, value = EXCLUDED.value,
    contact_name = EXCLUDED.contact_name, contact_email = EXCLUDED.contact_email,
    contact_phone = EXCLUDED.contact_phone, updated_at = EXCLUDED.updated_at,
    deleted = EXCLUDED.deleted, synced_at = now();
  GET DIAGNOSTICS n = ROW_COUNT;

  INSERT INTO crm_deal_stage_history (deal_id, stage_id, stage_name, pipeline_name, first_seen_at)
  SELECT x->>'id', x->>'stageId', x->'stage'->>'name', x->'pipeline'->>'name',
         coalesce((x->>'stageEnteredAt')::timestamptz, now())
  FROM jsonb_array_elements(p) x
  WHERE x->>'stageId' IS NOT NULL
  ON CONFLICT (deal_id, stage_id) DO NOTHING;

  -- A listagem não traz negócios excluídos: o que sumiu foi excluído.
  UPDATE crm_deals SET deleted = true
  WHERE NOT deleted AND id NOT IN (SELECT x->>'id' FROM jsonb_array_elements(p) x);

  RETURN n;
END $$;

CREATE OR REPLACE FUNCTION funnel_ingest_sheet(p_key text, p jsonb) RETURNS int
LANGUAGE plpgsql AS $$
DECLARE n int;
BEGIN
  IF jsonb_typeof(p) <> 'array' OR jsonb_array_length(p) = 0 THEN
    RETURN 0;  -- leitura falhou/vazia: mantém o último snapshot
  END IF;
  DELETE FROM funnel_sheet_rows WHERE sheet_key = p_key;
  INSERT INTO funnel_sheet_rows (sheet_key, row_number, data)
  SELECT p_key, (r->>'row_number')::int, r
  FROM jsonb_array_elements(p) r
  WHERE (r->>'row_number') IS NOT NULL
  ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END $$;

-- ---------------------------------------------------------------- consolidação
CREATE OR REPLACE FUNCTION funnel_rebuild() RETURNS int
LANGUAGE plpgsql AS $$
DECLARE
  r   record;
  lid bigint;
  n   int;
BEGIN
  DROP TABLE IF EXISTS cand;
  CREATE TEMP TABLE cand ON COMMIT DROP AS
  -- 1) Leads do formulário nativo vindos direto da Meta (atribuição exata)
  SELECT 1 AS prio, 'meta:' || m.leadgen_id AS lead_key, 'form'::text AS source,
         m.created_time AS created_at,
         coalesce(m.field_data->>'full_name', m.field_data->>'nome_completo') AS name,
         funnel_email(m.field_data->>'email') AS email,
         funnel_phone8(coalesce(m.field_data->>'phone_number', m.field_data->>'telefone')) AS phone8,
         m.meta_ad_id,
         NULL::text AS campaign_name_raw, NULL::text AS adset_name_raw, NULL::text AS ad_name_raw,
         (SELECT v FROM jsonb_each_text(m.field_data) e(k, v) WHERE k ~* 'faturamento' LIMIT 1) AS faturamento,
         (SELECT v FROM jsonb_each_text(m.field_data) e(k, v) WHERE k ~* 'dono|s[oó]cio' LIMIT 1) AS dono,
         'facebook'::text AS utm_source, NULL::text AS utm_medium, NULL::text AS utm_campaign,
         NULL::text AS utm_content, NULL::text AS utm_term,
         NULL::text AS manual_stage, NULL::numeric AS manual_valor
  FROM meta_form_leads m
  UNION ALL
  -- 2) Negócios do CRM (leads do site trazem a UTM com o ID do anúncio no título)
  SELECT 2, 'crm:' || d.id,
         CASE WHEN d.title ~* '\[site\]' OR d.title ~ '-\d{15,}\)\s*$' THEN 'site'
              WHEN d.title ~* 'meta lead ads|formul[aá]rio nativo' THEN 'form'
              ELSE 'outro' END,
         d.created_at, coalesce(d.contact_name, split_part(d.title, ' (', 1)),
         funnel_email(d.contact_email), funnel_phone8(d.contact_phone),
         substring(d.title FROM '-(\d{15,})\)\s*$'),
         nullif(split_part(u.utm, '/', 3), ''), nullif(split_part(u.utm, '/', 2), ''),
         nullif(regexp_replace(split_part(u.utm, '/', 4), '-\d{15,}\)?\s*$', ''), ''),
         trim(substring(d.title FROM 'Faturamento:\s*([^—)]+)')),
         NULL,
         nullif(split_part(u.utm, '/', 1), ''), nullif(split_part(u.utm, '/', 2), ''),
         nullif(split_part(u.utm, '/', 3), ''), nullif(regexp_replace(split_part(u.utm, '/', 4), '\)\s*$', ''), ''),
         NULL, NULL, NULL
  FROM crm_deals d
  LEFT JOIN LATERAL (SELECT substring(d.title FROM 'UTM:\s*(.*)$') AS utm) u ON true
  WHERE NOT d.deleted AND d.pipeline_name IN ('Inbound', 'Negociação')
  UNION ALL
  -- 3) Linhas das planilhas (histórico além dos 90 dias da API da Meta)
  SELECT 3, 'sheet:' || s.sheet_key || ':' || s.row_number,
         CASE WHEN s.sheet_key = 'site' THEN 'site' ELSE 'form' END,
         CASE WHEN s.data->>'date' ~ '^\d{4}-\d{2}-\d{2}'
              THEN CASE WHEN s.data->>'date' ~ 'T|Z|[+-]\d{2}:?\d{2}$'
                        THEN (s.data->>'date')::timestamptz
                        ELSE ((s.data->>'date')::timestamp AT TIME ZONE 'America/Sao_Paulo') END
         END,
         s.data->>'name', funnel_email(s.data->>'email'),
         funnel_phone8(coalesce(nullif(s.data->>'phone', ''), s.data->>'whatsapp')),
         substring(s.data->>'utm_content' FROM '(\d{15,})\s*$'),
         coalesce(nullif(s.data->>'campanha', ''),
                  CASE WHEN s.data->>'utm_campaign' !~ '^\d*$' AND s.data->>'utm_source' ~* '^(meta|fb|facebook|ig)$' THEN s.data->>'utm_campaign' END),
         coalesce(nullif(s.data->>'conjunto', ''),
                  CASE WHEN s.data->>'utm_medium' !~ '^(\d*|paid|bio|cpc)$' AND s.data->>'utm_source' ~* '^(meta|fb|facebook|ig)$' THEN s.data->>'utm_medium' END),
         coalesce(nullif(s.data->>'anuncio', ''),
                  CASE WHEN s.data->>'utm_content' !~ '^\d*$' AND s.data->>'utm_source' ~* '^(meta|fb|facebook|ig)$'
                       THEN nullif(regexp_replace(s.data->>'utm_content', '-\d{15,}\s*$', ''), '') END),
         nullif(s.data->>'faturamento', ''), nullif(s.data->>'dono', ''),
         nullif(s.data->>'utm_source', ''), nullif(s.data->>'utm_medium', ''), nullif(s.data->>'utm_campaign', ''),
         nullif(s.data->>'utm_content', ''), nullif(s.data->>'utm_term', ''),
         CASE
           WHEN coalesce(s.data->>'status_manual', '') ~* 'contrato|fechou|fechad|venda'
             OR coalesce(s.data->>'fechou', '') ~* '^\s*s' THEN 'Venda'
           WHEN coalesce(s.data->>'status_manual', '') ~* 'realizad' THEN 'Reunião realizada'
           WHEN coalesce(s.data->>'status_manual', '') ~* 'agend'
             OR coalesce(s.data->>'agendou', '') ~* '^\s*s' THEN 'Reunião agendada'
         END,
         funnel_money(s.data->>'valor')
  FROM funnel_sheet_rows s
  WHERE coalesce(s.data->>'email', '') !~* 'test@meta\.com'
    AND coalesce(s.data->>'name', '') !~* '<test lead';

  TRUNCATE funnel_leads RESTART IDENTITY;

  -- Mesma pessoa (e-mail ou final do telefone) em várias fontes vira um lead só;
  -- a fonte de maior prioridade manda, as outras completam o que faltar.
  FOR r IN SELECT * FROM cand ORDER BY prio, created_at NULLS LAST LOOP
    SELECT id INTO lid FROM funnel_leads
    WHERE (r.email IS NOT NULL AND email = r.email)
       OR (r.phone8 IS NOT NULL AND phone8 = r.phone8)
    LIMIT 1;

    IF lid IS NULL THEN
      INSERT INTO funnel_leads (source, created_at, name, email, phone8, lead_keys, meta_ad_id,
                                campaign_name_raw, adset_name_raw, ad_name_raw, faturamento, dono,
                                utm_source, utm_medium, utm_campaign, utm_content, utm_term,
                                manual_stage, manual_valor)
      VALUES (r.source, r.created_at, nullif(trim(r.name), ''), r.email, r.phone8, ARRAY[r.lead_key],
              r.meta_ad_id, r.campaign_name_raw, r.adset_name_raw, r.ad_name_raw, r.faturamento, r.dono,
              r.utm_source, r.utm_medium, r.utm_campaign, r.utm_content, r.utm_term,
              r.manual_stage, r.manual_valor);
    ELSE
      UPDATE funnel_leads SET
        lead_keys = lead_keys || r.lead_key,
        email = coalesce(email, r.email), phone8 = coalesce(phone8, r.phone8),
        name = coalesce(name, nullif(trim(r.name), '')),
        source = CASE WHEN source = 'outro' THEN r.source ELSE source END,
        meta_ad_id = coalesce(meta_ad_id, r.meta_ad_id),
        campaign_name_raw = coalesce(campaign_name_raw, r.campaign_name_raw),
        adset_name_raw = coalesce(adset_name_raw, r.adset_name_raw),
        ad_name_raw = coalesce(ad_name_raw, r.ad_name_raw),
        faturamento = coalesce(faturamento, r.faturamento),
        dono = coalesce(dono, r.dono),
        created_at = least(created_at, r.created_at),
        utm_source = coalesce(utm_source, r.utm_source), utm_medium = coalesce(utm_medium, r.utm_medium),
        utm_campaign = coalesce(utm_campaign, r.utm_campaign), utm_content = coalesce(utm_content, r.utm_content),
        utm_term = coalesce(utm_term, r.utm_term),
        manual_stage = coalesce(manual_stage, r.manual_stage), manual_valor = coalesce(manual_valor, r.manual_valor)
      WHERE id = lid;
    END IF;
  END LOOP;

  -- Atribuição: ID do anúncio; senão nomes (planilhas antigas) dentro da mesma campanha
  UPDATE funnel_leads l SET ad_id = a.id, adset_id = a.adset_id, campaign_id = a.campaign_id
  FROM ads a WHERE l.meta_ad_id IS NOT NULL AND a.meta_ad_id = l.meta_ad_id;

  UPDATE funnel_leads l SET (ad_id, adset_id, campaign_id) = (
    SELECT a.id, a.adset_id, a.campaign_id
    FROM ads a
    JOIN campaigns c ON c.id = a.campaign_id
    LEFT JOIN adsets s ON s.id = a.adset_id
    WHERE c.name = l.campaign_name_raw
      AND (l.adset_name_raw IS NULL OR s.name = l.adset_name_raw)
      AND (l.ad_name_raw IS NULL
           OR a.name = l.ad_name_raw
           OR a.name LIKE regexp_replace(left(l.ad_name_raw, 30), '([%_\\])', '\\\1', 'g') || '%')
    ORDER BY (a.name = l.ad_name_raw) DESC, a.id DESC
    LIMIT 1
  )
  WHERE l.ad_id IS NULL AND l.campaign_name_raw IS NOT NULL;

  -- Só campanha conhecida (sem conjunto/anúncio identificável)
  UPDATE funnel_leads l SET campaign_id = c.id
  FROM campaigns c
  WHERE l.campaign_id IS NULL AND l.campaign_name_raw IS NOT NULL AND c.name = l.campaign_name_raw;

  -- Lead de formulário nativo sem campanha na origem (ex.: colado à mão na planilha):
  -- vai para a campanha de formulário Cliente Exemplo que mais gastou no dia em que o lead entrou.
  UPDATE funnel_leads l SET campaign_id = (
    SELECT i.campaign_id
    FROM campaign_insights_daily i
    JOIN campaigns c ON c.id = i.campaign_id
    WHERE c.name ILIKE '%cliente-exemplo%' AND c.name ILIKE '%formul%'
      AND i.date = (l.created_at AT TIME ZONE 'America/Sao_Paulo')::date
      AND i.spend > 0
    ORDER BY i.spend DESC
    LIMIT 1
  )
  WHERE l.source = 'form' AND l.campaign_id IS NULL AND l.created_at IS NOT NULL;

  UPDATE funnel_leads SET is_mql = funnel_is_mql(faturamento, dono);
  UPDATE funnel_leads l SET is_mql = m.is_mql
  FROM funnel_mql_manual m WHERE m.identity = funnel_identity(l.email, l.phone8, l.lead_keys);

  -- Negócio do CRM: o mais recente da mesma pessoa
  UPDATE funnel_leads l SET crm_deal_id = (
    SELECT d.id FROM crm_deals d
    WHERE NOT d.deleted
      AND ((l.email IS NOT NULL AND funnel_email(d.contact_email) = l.email)
        OR (l.phone8 IS NOT NULL AND funnel_phone8(d.contact_phone) = l.phone8))
    ORDER BY d.updated_at DESC NULLS LAST
    LIMIT 1
  );

  UPDATE funnel_leads l SET crm_stage_label = d.pipeline_name || ' › ' || d.stage_name
    || CASE WHEN d.won THEN ' (ganho)' WHEN d.lost THEN ' (perdido)' ELSE '' END
  FROM crm_deals d WHERE d.id = l.crm_deal_id;

  -- Etapas atingidas (cumulativas): quem passou de uma etapa continua contando nela
  UPDATE funnel_leads l SET
    reached_agendada_at  = st.agendada,
    reached_realizada_at = st.realizada,
    reached_venda_at     = st.venda,
    venda_valor          = CASE WHEN st.venda IS NOT NULL THEN d.value END
  FROM crm_deals d,
  LATERAL (
    SELECT
      min(h.first_seen_at) FILTER (WHERE h.stage_name ILIKE 'Reunião Agendada' OR h.pipeline_name = 'Negociação') AS agendada,
      min(h.first_seen_at) FILTER (WHERE h.pipeline_name = 'Negociação') AS realizada,
      min(h.first_seen_at) FILTER (WHERE h.stage_name ILIKE 'Contrato') AS venda
    FROM crm_deal_stage_history h WHERE h.deal_id = d.id
  ) st0,
  LATERAL (
    SELECT
      CASE WHEN g.ganho THEN coalesce(st0.agendada, d.updated_at) ELSE st0.agendada END AS agendada,
      CASE WHEN g.ganho THEN coalesce(st0.realizada, d.updated_at) ELSE st0.realizada END AS realizada,
      -- Venda = só o negócio GANHO na etapa "Contrato" do funil Negociação (pedido do Admin, 01/12/2026).
      -- Ganho em outro funil/etapa (ex.: Inbound) ou parado em "Contrato" sem ganho não é venda.
      CASE WHEN g.ganho THEN coalesce(st0.venda, d.updated_at) END AS venda
    FROM (SELECT coalesce(d.won, false) AND NOT coalesce(d.lost, false)
                 AND d.pipeline_name = 'Negociação' AND d.stage_name ILIKE 'Contrato' AS ganho) g
  ) st
  WHERE d.id = l.crm_deal_id;

  -- Marcação da página vence a da planilha
  UPDATE funnel_leads l SET
    manual_stage = CASE m.stage WHEN 'agendada' THEN 'Reunião agendada'
                                WHEN 'realizada' THEN 'Reunião realizada' ELSE 'Venda' END,
    manual_valor = coalesce(m.valor, l.manual_valor),
    manual_from_page = true
  FROM funnel_stage_manual m WHERE m.identity = funnel_identity(l.email, l.phone8, l.lead_keys);

  -- Marcações manuais (planilha/página) só valem enquanto o lead não tem negócio no CRM:
  -- quando ele é lançado no CRM, as etapas passam a vir de lá e acompanham os funis.
  UPDATE funnel_leads SET
    reached_agendada_at  = coalesce(reached_agendada_at, created_at),
    reached_realizada_at = CASE WHEN manual_stage IN ('Reunião realizada', 'Venda')
                                THEN coalesce(reached_realizada_at, created_at) ELSE reached_realizada_at END,
    reached_venda_at     = CASE WHEN manual_stage = 'Venda' THEN coalesce(reached_venda_at, created_at) ELSE reached_venda_at END,
    venda_valor          = CASE WHEN manual_stage = 'Venda' THEN coalesce(venda_valor, manual_valor) ELSE venda_valor END
  WHERE manual_stage IS NOT NULL AND crm_deal_id IS NULL;

  UPDATE funnel_leads l SET excluded = true
  FROM funnel_lead_excluded x WHERE x.identity = funnel_identity(l.email, l.phone8, l.lead_keys);

  SELECT count(*) INTO n FROM funnel_leads;
  RETURN n;
END $$;

-- Valores que o n8n deve escrever em cada aba (só as linhas que mudaram).
CREATE OR REPLACE FUNCTION funnel_sheet_updates(p_key text)
RETURNS TABLE (row_number int, etapa_crm text, campanha text, conjunto text, anuncio text)
LANGUAGE sql STABLE AS $$
  WITH x AS (
    SELECT s.row_number, s.data,
           coalesce(l.crm_stage_label, '') AS etapa,
           c.name AS c_name, ad_s.name AS s_name, a.name AS a_name
    FROM funnel_sheet_rows s
    LEFT JOIN funnel_leads l ON ('sheet:' || s.sheet_key || ':' || s.row_number) = ANY (l.lead_keys)
    LEFT JOIN campaigns c ON c.id = l.campaign_id
    LEFT JOIN adsets ad_s ON ad_s.id = l.adset_id
    LEFT JOIN ads a ON a.id = l.ad_id
    WHERE s.sheet_key = p_key
  )
  SELECT row_number, etapa,
         coalesce(nullif(data->>'campanha', ''), c_name, ''),
         coalesce(nullif(data->>'conjunto', ''), s_name, ''),
         coalesce(nullif(data->>'anuncio', ''), a_name, '')
  FROM x
  WHERE coalesce(data->>'etapa_crm', '') <> etapa
     OR (coalesce(data->>'campanha', '') = '' AND c_name IS NOT NULL)
     OR (coalesce(data->>'conjunto', '') = '' AND s_name IS NOT NULL)
     OR (coalesce(data->>'anuncio', '') = '' AND a_name IS NOT NULL)
  ORDER BY row_number
$$;

-- ---------------------------------------------------------------- leitura (PostgREST)
-- Campanhas do funil: campanhas de lead (objetivo OUTCOME_LEADS) com "cliente-exemplo" no nome, de todas as contas.
DROP FUNCTION IF EXISTS funnel_agencia_report(text, date, date);
CREATE FUNCTION funnel_agencia_report(p_level text, p_start date, p_end date)
RETURNS TABLE (
  entity_id bigint, name text, campaign_name text, adset_name text, status text,
  spend numeric, impressions bigint, link_clicks bigint, video_plays bigint, video_thruplay bigint, video_p100 bigint,
  leads bigint, mql bigint, agendadas bigint, realizadas bigint, vendas bigint, faturamento numeric,
  mql_agendadas bigint
)
LANGUAGE sql STABLE AS $$
  WITH ads_f AS (
    SELECT a.id AS ad_id, a.adset_id, a.campaign_id, a.name AS ad_name, a.effective_status AS ad_status,
           s.name AS adset_name, s.effective_status AS adset_status,
           c.name AS campaign_name, c.status AS campaign_status
    FROM ads a
    JOIN campaigns c ON c.id = a.campaign_id
    LEFT JOIN adsets s ON s.id = a.adset_id
    WHERE c.name ILIKE '%cliente-exemplo%' AND c.objective = 'OUTCOME_LEADS'  -- só campanhas de lead
  ),
  keyed AS (
    SELECT f.*,
           CASE p_level WHEN 'campaign' THEN f.campaign_id WHEN 'adset' THEN f.adset_id ELSE f.ad_id END AS k
    FROM ads_f f
  ),
  ents AS (
    SELECT DISTINCT ON (k) k,
           CASE p_level WHEN 'campaign' THEN campaign_name WHEN 'adset' THEN adset_name ELSE ad_name END AS name,
           campaign_name,
           CASE WHEN p_level = 'ad' THEN adset_name END AS adset_name,
           CASE p_level WHEN 'campaign' THEN campaign_status WHEN 'adset' THEN adset_status ELSE ad_status END AS status
    FROM keyed ORDER BY k
  ),
  money AS (
    SELECT kd.k, sum(i.spend) AS spend, sum(i.impressions) AS impressions, sum(i.link_clicks) AS link_clicks
    FROM ad_insights_daily i JOIN keyed kd ON kd.ad_id = i.ad_id
    WHERE i.date BETWEEN p_start AND p_end
    GROUP BY kd.k
  ),
  -- video_plays mudou de significado em ago/2026 (antes: inícios de reprodução; depois: 3s).
  -- Por isso as reproduções de 3s vêm sempre da ação "video_view" do dado bruto da Meta.
  video AS (
    SELECT kd.k,
           sum(coalesce((SELECT sum((x->>'value')::numeric) FROM jsonb_array_elements(v.raw->'actions') x
                         WHERE x->>'action_type' = 'video_view'), v.video_plays)) AS plays,
           sum(v.video_thruplay) AS thruplay, sum(v.video_p100) AS p100
    FROM ad_video_insights_daily v JOIN keyed kd ON kd.ad_id = v.ad_id
    WHERE v.date BETWEEN p_start AND p_end
    GROUP BY kd.k
  ),
  fl AS (
    SELECT CASE p_level WHEN 'campaign' THEN l.campaign_id WHEN 'adset' THEN l.adset_id ELSE l.ad_id END AS k,
           count(*) AS leads,
           count(*) FILTER (WHERE l.is_mql) AS mql,
           count(*) FILTER (WHERE l.reached_agendada_at IS NOT NULL) AS agendadas,
           count(*) FILTER (WHERE l.reached_realizada_at IS NOT NULL) AS realizadas,
           count(*) FILTER (WHERE l.reached_venda_at IS NOT NULL) AS vendas,
           coalesce(sum(l.venda_valor), 0) AS faturamento,
           count(*) FILTER (WHERE l.is_mql AND l.reached_agendada_at IS NOT NULL) AS mql_agendadas
    FROM funnel_leads l
    WHERE (l.created_at AT TIME ZONE 'America/Sao_Paulo')::date BETWEEN p_start AND p_end
      AND l.source IN ('form', 'site')
      AND NOT l.excluded
    GROUP BY 1
  )
  SELECT e.k, e.name, e.campaign_name, e.adset_name, e.status,
         coalesce(m.spend, 0), coalesce(m.impressions, 0)::bigint, coalesce(m.link_clicks, 0)::bigint,
         coalesce(v.plays, 0)::bigint, coalesce(v.thruplay, 0)::bigint, coalesce(v.p100, 0)::bigint,
         coalesce(fl.leads, 0), coalesce(fl.mql, 0), coalesce(fl.agendadas, 0),
         coalesce(fl.realizadas, 0), coalesce(fl.vendas, 0), coalesce(fl.faturamento, 0),
         coalesce(fl.mql_agendadas, 0)
  FROM ents e
  LEFT JOIN money m ON m.k = e.k
  LEFT JOIN video v ON v.k = e.k
  LEFT JOIN fl ON fl.k = e.k
  WHERE coalesce(m.spend, 0) > 0 OR coalesce(fl.leads, 0) > 0
  UNION ALL
  -- Leads sem anúncio identificado (ex.: orgânico, UTM ausente)
  SELECT NULL, 'Sem anúncio identificado', NULL, NULL, NULL, 0, 0, 0, 0, 0, 0,
         fl.leads, fl.mql, fl.agendadas, fl.realizadas, fl.vendas, fl.faturamento,
         fl.mql_agendadas
  FROM fl WHERE fl.k IS NULL
  ORDER BY 6 DESC, 12 DESC
$$;

DROP FUNCTION IF EXISTS funnel_agencia_leads(date, date);
CREATE FUNCTION funnel_agencia_leads(p_start date, p_end date)
RETURNS TABLE (
  id bigint, created_at timestamptz, name text, source text, faturamento text, is_mql boolean,
  campaign_name text, adset_name text, ad_name text, crm_stage_label text,
  agendada boolean, realizada boolean, venda boolean, venda_valor numeric,
  utm_source text, utm_medium text, utm_campaign text, utm_content text, utm_term text,
  identity text, mql_manual boolean,
  has_crm boolean, manual_stage text, manual_from_page boolean, manual_valor numeric,
  excluded boolean,
  venda_at timestamptz
)
LANGUAGE sql STABLE AS $$
  SELECT l.id, l.created_at, l.name, l.source, l.faturamento, l.is_mql,
         coalesce(c.name, l.campaign_name_raw), coalesce(s.name, l.adset_name_raw), coalesce(a.name, l.ad_name_raw),
         coalesce(l.crm_stage_label, CASE WHEN l.manual_from_page THEN 'Manual › ' ELSE 'Planilha › ' END || l.manual_stage),
         l.reached_agendada_at IS NOT NULL, l.reached_realizada_at IS NOT NULL, l.reached_venda_at IS NOT NULL,
         l.venda_valor,
         l.utm_source, l.utm_medium, l.utm_campaign, l.utm_content, l.utm_term,
         funnel_identity(l.email, l.phone8, l.lead_keys),
         EXISTS (SELECT 1 FROM funnel_mql_manual m WHERE m.identity = funnel_identity(l.email, l.phone8, l.lead_keys)),
         l.crm_deal_id IS NOT NULL, l.manual_stage, l.manual_from_page, l.manual_valor,
         l.excluded,
         l.reached_venda_at
  FROM funnel_leads l
  LEFT JOIN campaigns c ON c.id = l.campaign_id
  LEFT JOIN adsets s ON s.id = l.adset_id
  LEFT JOIN ads a ON a.id = l.ad_id
  WHERE (l.created_at AT TIME ZONE 'America/Sao_Paulo')::date BETWEEN p_start AND p_end
    AND l.source IN ('form', 'site')
  ORDER BY l.created_at DESC
$$;

-- Marca/desmarca MQL à mão (p_is_mql null = volta para a regra automática).
CREATE OR REPLACE FUNCTION funnel_set_mql(p_identity text, p_is_mql boolean) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  claims jsonb := NULLIF(current_setting('request.jwt.claims', true), '')::jsonb;
BEGIN
  IF claims IS NULL OR claims->>'employee_id' IS NULL THEN
    RAISE EXCEPTION 'É preciso estar logado para classificar leads' USING ERRCODE = '42501';
  END IF;
  IF p_is_mql IS NULL THEN
    DELETE FROM funnel_mql_manual WHERE identity = p_identity;
    UPDATE funnel_leads l SET is_mql = funnel_is_mql(faturamento, dono)
    WHERE funnel_identity(l.email, l.phone8, l.lead_keys) = p_identity;
  ELSE
    INSERT INTO funnel_mql_manual (identity, is_mql, set_by, set_at)
    VALUES (p_identity, p_is_mql, (claims->>'employee_id')::bigint, now())
    ON CONFLICT (identity) DO UPDATE SET is_mql = EXCLUDED.is_mql, set_by = EXCLUDED.set_by, set_at = now();
    UPDATE funnel_leads l SET is_mql = p_is_mql
    WHERE funnel_identity(l.email, l.phone8, l.lead_keys) = p_identity;
  END IF;
END $$;
REVOKE EXECUTE ON FUNCTION funnel_set_mql(text, boolean) FROM PUBLIC;

-- Marca a etapa à mão (p_stage null = remove a marcação da página). Reconstrói o funil na
-- hora para os números da página já refletirem a mudança.
CREATE OR REPLACE FUNCTION funnel_set_stage(p_identity text, p_stage text, p_valor numeric) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  claims jsonb := NULLIF(current_setting('request.jwt.claims', true), '')::jsonb;
BEGIN
  IF claims IS NULL OR claims->>'employee_id' IS NULL THEN
    RAISE EXCEPTION 'É preciso estar logado para marcar etapas' USING ERRCODE = '42501';
  END IF;
  IF p_stage IS NULL THEN
    DELETE FROM funnel_stage_manual WHERE identity = p_identity;
  ELSE
    INSERT INTO funnel_stage_manual (identity, stage, valor, set_by, set_at)
    VALUES (p_identity, p_stage, p_valor, (claims->>'employee_id')::bigint, now())
    ON CONFLICT (identity) DO UPDATE
      SET stage = EXCLUDED.stage, valor = EXCLUDED.valor, set_by = EXCLUDED.set_by, set_at = now();
  END IF;
  PERFORM funnel_rebuild();
END $$;
REVOKE EXECUTE ON FUNCTION funnel_set_stage(text, text, numeric) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION funnel_set_stage(text, text, numeric) TO meta_ads_bi_reader, meta_ads_bi_writer;

-- Exclui (p_excluded true) ou restaura (false) um lead.
CREATE OR REPLACE FUNCTION funnel_set_excluded(p_identity text, p_excluded boolean) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  claims jsonb := NULLIF(current_setting('request.jwt.claims', true), '')::jsonb;
BEGIN
  IF claims IS NULL OR claims->>'employee_id' IS NULL THEN
    RAISE EXCEPTION 'É preciso estar logado para excluir leads' USING ERRCODE = '42501';
  END IF;
  IF p_excluded THEN
    INSERT INTO funnel_lead_excluded (identity, set_by, set_at)
    VALUES (p_identity, (claims->>'employee_id')::bigint, now())
    ON CONFLICT (identity) DO UPDATE SET set_by = EXCLUDED.set_by, set_at = now();
  ELSE
    DELETE FROM funnel_lead_excluded WHERE identity = p_identity;
  END IF;
  UPDATE funnel_leads l SET excluded = p_excluded
  WHERE funnel_identity(l.email, l.phone8, l.lead_keys) = p_identity;
END $$;
REVOKE EXECUTE ON FUNCTION funnel_set_excluded(text, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION funnel_set_excluded(text, boolean) TO meta_ads_bi_reader, meta_ads_bi_writer;
GRANT EXECUTE ON FUNCTION funnel_set_mql(text, boolean) TO meta_ads_bi_reader, meta_ads_bi_writer;

GRANT SELECT ON meta_form_leads, crm_deals, crm_deal_stage_history, funnel_sheet_rows, funnel_leads, funnel_mql_manual, funnel_stage_manual, funnel_lead_excluded
  TO meta_ads_bi_reader, meta_ads_bi_writer;
GRANT ALL ON meta_form_leads, crm_deals, crm_deal_stage_history, funnel_sheet_rows, funnel_leads TO meta_ads_bi_app;
GRANT USAGE, SELECT ON SEQUENCE funnel_leads_id_seq TO meta_ads_bi_app;
REVOKE EXECUTE ON FUNCTION funnel_agencia_report(text, date, date), funnel_agencia_leads(date, date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION funnel_agencia_report(text, date, date), funnel_agencia_leads(date, date)
  TO meta_ads_bi_reader, meta_ads_bi_writer, meta_ads_bi_app;

COMMIT;
