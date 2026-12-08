// Rotinas automáticas (horário de Brasília), conferidas nos agendamentos do n8n em 23/11/2026.
export interface Automation { when: string; what: string; group: 'De hora em hora ou menos' | 'Todo dia' | 'Toda semana' | 'Todo mês' }

export const AUTOMATIONS: Automation[] = [
  { group: 'De hora em hora ou menos', when: 'A cada 1 minuto', what: 'Publica no Google Meu Negócio, no Instagram e no Facebook o que está na fila' },
  { group: 'De hora em hora ou menos', when: 'A cada 5 minutos', what: 'Atualiza o Funil Sua Agência (leads, CRM e planilhas)' },
  { group: 'De hora em hora ou menos', when: 'A cada 10 minutos', what: 'Confere se há relatório de WhatsApp para enviar' },
  { group: 'De hora em hora ou menos', when: 'A cada 15 minutos', what: 'Responde avaliações novas do Google e confere as conexões de WhatsApp' },
  { group: 'De hora em hora ou menos', when: 'De hora em hora', what: 'Atualiza Meta Ads, Google Ads e GA4' },
  { group: 'De hora em hora ou menos', when: 'De hora em hora (minuto 15)', what: 'Confere pagamento e bloqueio das contas da Meta' },
  { group: 'De hora em hora ou menos', when: 'De hora em hora (minuto 15)', what: 'Atualiza situação, datas e conversões por tipo do Google Ads' },
  { group: 'De hora em hora ou menos', when: 'De hora em hora (minuto 25)', what: 'Busca o resultado oficial de cada campanha da Meta' },
  { group: 'De hora em hora ou menos', when: 'De hora em hora (minuto 40)', what: 'Atualiza as datas de término e o orçamento total dos anúncios' },
  { group: 'Todo dia', when: '05:00 e 05:30', what: 'Confere se os acessos da Meta e do Google continuam válidos' },
  { group: 'Todo dia', when: '06:00 a 06:40', what: 'Sincronização completa de Meta Ads, Google Ads, Instagram e GA4' },
  { group: 'Todo dia', when: '07:00', what: 'Procura anomalias e escreve as análises com IA' },
  { group: 'Todo dia', when: '07:10 a 07:40', what: 'Sincroniza o Google Meu Negócio: perfil, postagens, fotos e palavras-chave' },
  { group: 'Todo dia', when: '07:30', what: 'Avisa no grupo interno as contas com saldo baixo' },
  { group: 'Todo dia', when: '08:00', what: 'Avisa no grupo Saldo dos Anúncios os anúncios que encerraram ou terminam em até 3 dias' },
  { group: 'Todo dia', when: '19:00', what: 'Avisa contas que gastaram acima do normal ou pararam de gastar' },
  { group: 'Todo dia', when: '09:00 (segunda a sexta)', what: 'Prepara postagens do Google com fotos do Instagram para quem está abaixo da meta e sem postagem há 6 dias; ficam esperando aprovação' },
  { group: 'Todo dia', when: '09:40 (segunda a sexta)', what: 'Cria por IA as postagens de quem não tem foto recente, também para aprovação' },
  { group: 'Todo mês', when: 'Dia 1º às 09:00', what: 'Manda em PDF os relatórios do mês anterior (anúncios e/ou Google Meu Negócio) no grupo de WhatsApp de cada cliente (Relatórios > Envio mensal), um por vez com 2 a 4 min de intervalo, e avisa o Admin se algum falhar' },
]
