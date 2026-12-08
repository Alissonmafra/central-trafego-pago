#!/bin/sh
# Fecha os acessos sem login da Central e confere o resultado. Uso: sh ~/agencia-ads-central/deploy/fechar-acessos.sh
set -e
cd "$(dirname "$0")/.."
KEY=~/.ssh/vps_key
HOST=root@SEU_IP_DA_VPS
API=https://ads.example.com/api
ssh -i $KEY $HOST 'docker exec -i $(docker ps --format "{{.Names}}" | grep "^portainer_postgres") psql -q -U postgres -v ON_ERROR_STOP=1 -d meta_ads_bi' < sql/security_anon_2026_11_23.sql
ssh -i $KEY $HOST 'docker kill -s SIGUSR1 15-postgrest-1 >/dev/null'
sleep 3
post() { curl -s -o /dev/null -w "%{http_code}" -X POST -H 'Content-Type: application/json' -d "$2" "$API/rpc/$1"; }
echo "Devem dar 401:"
echo "  jwt_sign:         $(post jwt_sign '{"payload":{"teste":1,"exp":1}}')"
echo "  google_campaigns: $(post google_campaigns_period_summary '{"p_start":"2026-11-16","p_end":"2026-11-16"}')"
echo "  postagens GMN:    $(curl -s -o /dev/null -w "%{http_code}" "$API/v_gbp_posts_month_by_location?limit=1")"
echo "Relatorio publico deve dar 200:"
echo "  public_report:    $(post public_report '{"p_token":"x"}')"
echo "Login deve responder 'E-mail ou senha invalidos' (continua funcionando):"
echo "  $(curl -s -X POST -H 'Content-Type: application/json' -d '{"p_email":"x@x","p_password":"x"}' "$API/rpc/login")"
