#!/bin/sh
# Publica a atualização do Funil Sua Agência:
#  1) reimporta o workflow que lê a planilha do site (status manual detectado pelo conteúdo) e roda uma vez
#  2) publica a página /funil-agencia com as colunas de UTM (com backup do site atual)
set -e
KEY="$HOME/.ssh/vps_key"
VPS="root@SEU_IP_DA_VPS"
DIR="$(cd "$(dirname "$0")/.." && pwd)"

echo "1/2 Workflow da planilha do site..."
scp -q -i "$KEY" "$DIR/n8n/funil_site_utm.json" "$VPS:/tmp/funil_site_utm.json"
ssh -i "$KEY" "$VPS" '
  docker cp /tmp/funil_site_utm.json 10-n8n_editor-1:/tmp/funil_site_utm.json &&
  docker exec 10-n8n_editor-1 n8n import:workflow --input=/tmp/funil_site_utm.json 2>&1 | tail -1 &&
  docker exec 10-n8n_editor-1 n8n execute --id=funilSiteUtm0001 2>&1 | grep -q "\"executionStatus\": \"success\"" && echo "   rodou com sucesso"
  C=$(docker ps -qf name=portainer_postgres | head -1)
  docker exec $C psql -U postgres -d meta_ads_bi -At -c "select '"'"'   marcações manuais lidas: '"'"' || count(*) from funnel_sheet_rows where sheet_key = '"'"'site'"'"' and data->>'"'"'status_manual'"'"' <> '"'"''"'"'"
'

echo "2/2 Página /funil-agencia..."
ssh -i "$KEY" "$VPS" "tar -czf /tmp/dist_backup_\$(date +%s).tar.gz -C /root/compose/15/html ."
scp -q -i "$KEY" -r "$DIR"/dist/* "$VPS:/root/compose/15/html/"
echo "   publicado: $(curl -s https://ads.example.com/ | grep -o 'assets/index-[^"]*\.js')"
echo "Pronto. Falta ativar no n8n o workflow \"[Funil] Leads do site (UTM) → Funil\"."
