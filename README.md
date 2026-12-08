# Central de Tráfego Pago — painel para agências

Painel web para agências de marketing acompanharem os clientes em um só lugar:
Meta Ads, Google Ads, Google Analytics 4, Instagram e Google Meu Negócio (análise de
saúde do perfil, postagens automáticas, avaliações, relatórios em PDF e envio pelo WhatsApp).

> Esta é uma cópia pública e anonimizada. Endereços, telefones, nomes de clientes e IDs
> foram trocados por marcadores (`example.com`, `SEU_IP_DA_VPS`, `5500000000000`,
> `Cliente Exemplo`, `ID_DA_PLANILHA` …). Nenhuma senha, token ou chave de API está no código.

## Como é montado

| Parte | Tecnologia | Pasta |
|---|---|---|
| Painel (front-end) | React + TypeScript + Vite + Tailwind | `src/` |
| API | PostgREST sobre PostgreSQL (`/api`) | — |
| Banco (tabelas, views, funções, permissões) | PostgreSQL | `sql/` |
| Robôs de sincronização, IA e envios | n8n (fila com workers) | `n8n/` |
| Geração de PDF | Puppeteer/Chromium (serviço `gbp-pdf`) | — |
| Central de ajuda e prints | Playwright com dados de demonstração | `scripts/docs/`, `docs/fixtures/` |

## Rodando localmente

```bash
npm install
npm run dev        # painel em http://localhost:5173 (espera a API em /api)
npm test           # testes (vitest)
npm run build      # build de produção em dist/
npm run docs       # gera os prints da central de ajuda (public/help/img)
```

O painel chama `/api` (PostgREST) e os webhooks do n8n em `https://nnwb.example.com`.
Troque esses endereços pelos seus (`src/lib/api.ts` e `vite.config.ts`).

## Banco de dados

Os arquivos de `sql/` criam tabelas, views e funções. Eles foram aplicados na ordem em
que foram escritos (veja o `git log` do projeto original); os papéis usados são
`meta_ads_bi_app`, `meta_ads_bi_writer`, `meta_ads_bi_reader` e `meta_ads_bi_anon`.

## Robôs do n8n

Os arquivos de `n8n/` são exportações de workflows. Para importar:
`n8n import:workflow --input=arquivo.json`. As credenciais **não** vêm junto:
crie no n8n as credenciais listadas em `.env.example` e ligue cada nó a elas.

## Licença

Uso livre para estudo. Sem garantia.
