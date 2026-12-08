#!/bin/sh
# Publica a Central e atualiza a documentação junto.
#   sh deploy/publicar.sh            → refaz as imagens da ajuda, compila, envia e confere
#   sh deploy/publicar.sh --rapido   → sem refazer as imagens
set -e
cd "$(dirname "$0")/.."
KEY=~/.ssh/vps_key
HOST=root@SEU_IP_DA_VPS
if [ "$1" = "--rapido" ]; then npm run build; else npm run docs; fi
node scripts/docs/leak-check.mjs   # para tudo se algum dado real aparecer nas imagens de exemplo
node scripts/docs/run.mjs conferir || echo "ATENÇÃO: há tela sem guia ou guia sem imagem (lista acima)"
TMP=$(mktemp -d)
COPYFILE_DISABLE=1 tar czf "$TMP/dist.tgz" -C dist .
scp -q -i $KEY "$TMP/dist.tgz" $HOST:/root/central_dist.tgz
ssh -i $KEY $HOST 'cp /root/compose/15/html/index.html /root/central_index_anterior.html && tar xzf /root/central_dist.tgz -C /root/compose/15/html 2>/dev/null'
rm -rf "$TMP"
LOCAL=$(grep -o 'assets/index-[^"]*js' dist/index.html)
LIVE=$(curl -s https://ads.example.com/ | grep -o 'assets/index-[^"]*js')
[ "$LOCAL" = "$LIVE" ] && echo "OK: no ar ($LIVE)" || { echo "ERRO: no ar está $LIVE, esperado $LOCAL"; exit 1; }
