-- De qual Instagram o perfil do Google tira as postagens automáticas (NULL = qualquer um do cliente).
ALTER TABLE gbp_location_settings ADD COLUMN IF NOT EXISTS instagram_source_account_id bigint REFERENCES instagram_accounts(id) ON DELETE SET NULL;
-- Clínica Clínica Exemplo (4 perfis): somente @clinicaexemplo
INSERT INTO gbp_location_settings (gmb_location_id, instagram_source_account_id)
SELECT r.gmb_location_id, 9 FROM report_client_gmb_locations r WHERE r.report_client_id = 25
ON CONFLICT (gmb_location_id) DO UPDATE SET instagram_source_account_id = EXCLUDED.instagram_source_account_id;
