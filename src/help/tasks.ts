// Tarefas do dia a dia que passam por mais de uma tela. `article` diz qual imagem mostrar e
// `mark` qual passo numerado daquele guia destacar (começa em 0).
export interface HelpTaskStep { title: string; text: string; article?: string; shot?: string; mark?: number; noImage?: boolean }
export interface HelpTaskGuide { slug: string; title: string; summary: string; minutes: number; steps: HelpTaskStep[]; done?: string }

export const TASKS: HelpTaskGuide[] = [
  {
    slug: 'comecar-o-dia', title: 'Começar o dia', summary: 'Ver o que precisa de atenção antes de qualquer outra coisa.', minutes: 10,
    steps: [
      { title: 'Abra a Visão Geral', text: 'Olhe os cartões coloridos do topo: vermelho precisa de ação hoje, amarelo é para observar.', article: 'visao-geral' },
      { title: 'Abra Clientes e filtre quem precisa de atenção', text: 'Cada conta mostra o motivo logo abaixo do status. Comece por saldo zerado e pagamento pendente.', article: 'clientes' },
      { title: 'Confira os alertas', text: 'Veja o que mudou e marque o que já foi tratado.', article: 'alertas' },
      { title: 'Veja o que está para vencer', text: 'Anúncios com orçamento total param na data de término. Renove antes.', article: 'vencimentos' },
      { title: 'Veja as postagens esperando aprovação', text: 'Um número vermelho no menu mostra quantas faltam revisar.', article: 'gmn-aprovar-postagens' },
    ],
    done: 'Nenhuma conta vermelha ficou sem um responsável ou uma ação combinada.',
  },
  {
    slug: 'conta-em-vermelho', title: 'Resolver uma conta em vermelho', summary: 'Entender o motivo e saber o que fazer em cada caso.', minutes: 8,
    steps: [
      { title: 'Leia o motivo', text: 'Em Clientes, o motivo aparece abaixo do status. Abra “Como o status é definido” para ver a regra de cada cor.', article: 'clientes' },
      { title: 'Saldo zerado ou pagamento pendente', text: 'Avise o cliente e peça a recarga ou o pagamento. Isso se resolve na Meta, não na Central.', noImage: true },
      { title: 'Sem resultado ou custo alto', text: 'Abra a conta e veja quais campanhas pesam. Compare o custo com o normal da própria conta.', article: 'cliente-detalhe' },
      { title: 'Compare as campanhas', text: 'Em Campanhas, o resultado segue o objetivo de cada uma: conversas, leads, compras ou visitas ao perfil.', article: 'campanhas' },
    ],
    done: 'O motivo sumiu na próxima atualização ou há uma ação em andamento.',
  },
  {
    slug: 'publicar-reel-com-capa', title: 'Publicar um Reel com capa', summary: 'Enviar o vídeo, escolher a capa e publicar ou agendar.', minutes: 6,
    steps: [
      { title: 'Abra Nova postagem e escolha o cliente', text: 'Se o cliente tiver mais de uma conta, marque em quais vai publicar.', article: 'nova-postagem' },
      { title: 'Clique em “Criar reel”, escreva a legenda e envie o vídeo', text: 'Espere o envio terminar. O limite de tamanho aparece abaixo do botão.', noImage: true },
      { title: 'Escolha a capa', text: 'Arraste a barra e clique em “Usar este momento”, ou envie uma imagem pronta (ideal 1080 × 1920).', noImage: true },
      { title: 'Publique ou agende', text: 'Para agendar, marque “Programar para mais tarde” e escolha data e hora.', noImage: true },
      { title: 'Acompanhe no Planner', text: 'A postagem aparece no calendário com o status.', article: 'planner' },
    ],
    done: 'A postagem aparece como “Publicado” e abre no link “Ver publicação”.',
  },
  {
    slug: 'aprovar-postagens', title: 'Aprovar as postagens do Google', summary: 'Revisar o que o robô preparou.', minutes: 15,
    steps: [
      { title: 'Abra Aprovar postagens', text: 'O robô prepara as postagens de segunda a sexta às 9h, para quem está abaixo da meta e sem postagem há 6 dias, com fotos do Instagram dos últimos 30 dias. Quem não tem foto recente recebe uma postagem criada por IA com foto do próprio perfil.', article: 'gmn-aprovar-postagens' },
      { title: 'Confira se a foto combina com o texto', text: 'Cuidado com promoção vencida, loja fechada, cidade errada e telefone no texto (o Google costuma recusar).', noImage: true },
      { title: 'Edite se precisar', text: 'Mude o texto direto na caixa. Abra a legenda original para comparar.', noImage: true },
      { title: 'Aprove ou rejeite', text: 'A aprovada sai em 1 a 2 minutos. A rejeitada não conta para a meta e a foto não volta.', noImage: true },
      { title: 'Confira a meta do mês', text: 'Veja quantas postagens cada cliente já teve.', article: 'gmn-postagens-mes' },
    ],
    done: 'A lista mostra “Nenhuma postagem esperando aprovação”.',
  },
  {
    slug: 'responder-avaliacoes', title: 'Cuidar das avaliações do Google', summary: 'Ver avaliações, responder e acompanhar as respostas automáticas.', minutes: 10,
    steps: [
      { title: 'Abra Gerenciar avaliações', text: 'Filtre por cliente e veja as que estão sem resposta.', article: 'gmn-avaliacoes' },
      { title: 'Confira as respostas automáticas', text: 'Veja o que a IA respondeu e o que ficou pendente.', article: 'gmn-respostas' },
      { title: 'Analise o que os clientes dizem', text: 'Pontos fortes e queixas mais citadas ajudam na conversa com o cliente.', article: 'gmn-analise-avaliacoes' },
    ],
  },
  {
    slug: 'melhorar-perfil-google', title: 'Melhorar o perfil no Google', summary: 'Medir a nota do perfil e atacar as pendências.', minutes: 15,
    steps: [
      { title: 'Faça a análise completa', text: 'A análise busca o perfil atualizado no Google antes de calcular a nota.', article: 'gmn-analise-completa' },
      { title: 'Veja as pendências', text: 'A lista mostra o que falta em cada cliente.', article: 'gmn-pendencias' },
      { title: 'Acompanhe a evolução', text: 'Refaça a análise depois das melhorias e compare as notas.', article: 'gmn-evolucao' },
    ],
  },
  {
    slug: 'enviar-relatorio', title: 'Enviar o relatório do cliente', summary: 'Gerar o link do relatório e mandar pelo WhatsApp.', minutes: 8,
    steps: [
      { title: 'Abra Relatórios', text: 'Confira se as contas do cliente estão vinculadas.', article: 'relatorios' },
      { title: 'Abra o relatório e confira', text: 'É exatamente o que o cliente vai ver.', article: 'relatorio-publico' },
      { title: 'Programe o envio pelo WhatsApp', text: 'Escolha o cliente, o destino e o período.', article: 'relatorios-whatsapp' },
    ],
  },
  {
    slug: 'cliente-novo', title: 'Cadastrar um cliente novo', summary: 'Criar o cliente e ligar as contas dele.', minutes: 10,
    steps: [
      { title: 'Crie o cliente em Relatórios', text: 'Use o nome como você quer que apareça nas telas e no relatório.', article: 'relatorios' },
      { title: 'Vincule as contas', text: 'Ligue as contas de anúncio, Instagram, Google Ads, GA4 e Google Meu Negócio.', noImage: true },
      { title: 'Confira em Clientes', text: 'A conta aparece quando tem campanha ativa ou quando está em vermelho.', article: 'clientes' },
      { title: 'Ajuste as opções do perfil do Google', text: 'Defina o tom das respostas e a meta de postagens por mês.', article: 'gmn-gestao-locais' },
    ],
  },
  {
    slug: 'analisar-funil', title: 'Analisar o funil da Sua Agência', summary: 'Descobrir qual anúncio traz leads qualificados e vendas.', minutes: 15,
    steps: [
      { title: 'Abra o Funil Sua Agência', text: 'Escolha o período no topo.', article: 'funil-agencia' },
      { title: 'Compare campanhas, públicos e anúncios', text: 'Olhe o custo por MQL e por reunião, não só o custo por lead.', noImage: true },
      { title: 'Classifique os leads', text: 'Marque quem é MQL. Quando o lead está no CRM, a etapa vem de lá.', noImage: true },
    ],
  },
  {
    slug: 'ver-ranking', title: 'Ver a posição do cliente no Google Maps', summary: 'Rodar uma análise em grade e ler o resultado.', minutes: 10,
    steps: [
      { title: 'Abra Ranking em grade', text: 'Escolha o perfil, a palavra-chave e o tamanho da grade. A consulta tem custo.', article: 'gmn-ranking' },
      { title: 'Leia o resultado', text: 'Cada ponto mostra a posição naquele lugar do mapa.', article: 'gmn-ranking-resultado' },
      { title: 'Compare com análises antigas', text: 'O histórico mostra se melhorou.', article: 'gmn-ranking-historico' },
    ],
  },
  {
    slug: 'prospectar', title: 'Preparar uma proposta para um lead', summary: 'Fazer a pré-análise do perfil e montar a proposta.', minutes: 20,
    steps: [
      { title: 'Faça a pré-análise do perfil', text: 'Funciona com empresas que ainda não são clientes.', article: 'gmn-pre-analise' },
      { title: 'Compare com os concorrentes', text: 'Mostre onde o lead perde espaço.', article: 'gmn-analise-concorrentes' },
      { title: 'Crie a proposta', text: 'Escolha os serviços e gere o documento.', article: 'gmn-propostas' },
    ],
  },
  {
    slug: 'acesso-equipe', title: 'Dar ou tirar acesso da equipe', summary: 'Cadastrar funcionário, trocar senha e desativar.', minutes: 4,
    steps: [
      { title: 'Abra Funcionários', text: 'Só administradores veem essa tela.', article: 'funcionarios' },
      { title: 'Dê o menor acesso necessário', text: 'Marque como administrador só quem precisa gerenciar a equipe.', noImage: true },
      { title: 'Desative quem saiu', text: 'A pessoa deixa de conseguir entrar. Uma sessão já aberta pode durar até 30 dias, então avise o responsável técnico se for urgente.', noImage: true },
    ],
  },
]
