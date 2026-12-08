# GBP Check: mapa entre a especificação e o sistema atual

Este documento liga cada item da especificação (`gbp-check-agencia-ads/docs/referencias/00-prompt-principal.md`) ao que já existe no `agencia-ads-central`.

O sistema não usa servidor próprio para as rotas. O acesso aos dados é feito pelo PostgREST e os jobs rodam em workflows do n8n. Por isso, cada rota da especificação tem um equivalente.

## Rotas

| Especificação | Equivalente atual | Situação |
| --- | --- | --- |
| `GET /api/gbp/connect`, `GET /api/gbp/callback` | Login com Google e credencial OAuth no n8n | Existe. O token fica no n8n, sem criptografia dentro da aplicação. Ver fase 4. |
| `DELETE /api/gbp/connection` | Revogação feita no painel do Google | Falta a ação dentro do sistema. |
| `POST /api/gbp/locations/sync` | Workflow `GMB Sync` (execução agendada ou manual) | Existe. A tela não dispara a sincronização. |
| `GET /api/gbp/locations/sync/:jobId` | Não há job de sincronização com progresso | Falta. Hoje só se vê a última execução. |
| `GET /api/gbp/locations` | `gmb_locations` e `v_gbp_portfolio` | Existe, com busca na tela de locais. |
| `POST /api/gbp/locations/:id/healthchecks` | `gbp_health_check_jobs` (fila) processado pelo workflow `GBP Health Check Runner` | Existe. |
| `GET .../healthchecks/latest` | `v_gbp_latest_health` e `gbp_health_check_items` | Existe. |
| `GET .../healthchecks` (histórico) | `gbp_health_checks` | Existe. Usado no gráfico de evolução. |
| `POST /api/gbp/healthchecks/:id/recalculate` | Botão "Recalcular com a regra atual" (job tipo `recalculate`) | Existe. |
| `GET /api/gbp/healthchecks/:id/pdf` | Impressão do navegador (`?print=1`) | Parcial. Não há PDF gerado pelo servidor. Ver fase 5. |
| `POST /api/gbp/healthchecks/:id/share` | `gbp_share_links` e `gbp_create_share_link` | Existe, com validade e revogação. |

## Modelo de dados

| Especificação | Tabela atual | Situação |
| --- | --- | --- |
| `GbpConnection` | Credencial OAuth no n8n | Parcial. Não há tabela de conexão no banco. |
| `GbpAccount` | `gmb_accounts` | Existe. |
| `GbpLocation` | `gmb_locations` | Existe. |
| `GbpSnapshot` | `gbp_location_snapshots` (JSON com perfil, mídias, avaliações, postagens e métricas) | Existe. |
| `HealthCheck` | `gbp_health_checks` | Existe. |
| `HealthCheckItem` | `gbp_health_check_items` | Existe. |
| `Criterion` | `gbp_criteria` (com `niche_overrides` e `config_version`) | Existe. |

## Motor de regras

- Os 20 critérios e os limites conferem com a especificação (fase 1, com a matriz de testes).
- Nota geral, faixas e regras de borda estão implementados.
- O caso de restaurante está em `gbp_criteria`: fotos com 20 para a nota máxima, e postagens com 15 dias.

## O que falta para o modo mock

1. **Fonte mock no workflow de coleta.** O `GBP Health Check Runner` só busca dados do Google. Para `GBP_PROVIDER=mock`, o caminho de coleta precisa usar os fixtures. Isso exige mudar o workflow e reiniciar o n8n.
2. **Progresso da sincronização** (`GET .../sync/:jobId`). Exige criar a tabela de jobs de sincronização e ajustar o workflow `GMB Sync`.
3. **Desconexão dentro do sistema.** Exige uma ação que revogue o token no n8n.
