import type { HelpArticle } from '../types'

export const articles: HelpArticle[] = [
  // ------------------------------------------------------------------ Google Ads
  {
    slug: 'google-ads',
    route: '/google-ads',
    title: 'Contas Google Ads',
    module: 'Google Ads',
    summary: 'Lista as contas do Google Ads com o status de cada uma, o motivo e o resumo dos últimos 7 dias completos.',
    whenToUse: [
      'Para começar o dia vendo quais contas precisam de atenção.',
      'Para achar rápido uma conta e abrir os detalhes dela.',
      'Para descobrir contas pré-pagas com o saldo acabando.',
      'Para tirar da lista uma conta que a agência não atende mais.',
    ],
    steps: [
      {
        title: 'Busque a conta pelo nome',
        text: 'Digite parte do nome. A lista filtra enquanto você escreve.',
        mark: { placeholder: 'Buscar conta...' },
      },
      {
        title: 'Olhe os totais',
        text: 'Mostram quantas campanhas, grupos e anúncios estão ativos e quantos estão rodando. Somam o que está na lista.',
        mark: { css: 'main dl' },
      },
      {
        title: 'Filtre pelo status',
        text: 'Escolha "Precisam de atenção", "Para observar", "Saudáveis" ou "Sem veiculação".',
        mark: { role: 'combobox', nth: 0 },
      },
      {
        title: 'Escolha a ordem da lista',
        text: 'A lista abre com as mais urgentes primeiro. Dá para ordenar também por nome, investimento, CPA ou performance.',
        mark: { role: 'combobox', nth: 1 },
      },
      {
        title: 'Leia a regra de cada cor',
        text: 'Clique em "Como o status é definido" para ver o que deixa a conta vermelha, amarela, verde ou cinza.',
        mark: { css: 'main details' },
      },
      {
        title: 'Veja só as contas com saldo crítico',
        text: 'Clique em "Saldo crítico". Aparecem só contas pré-pagas com saldo esgotado ou com menos de 2 dias de fôlego.',
        mark: { css: 'main button[title^="Contas pré-pagas"]' },
      },
      {
        title: 'Abra a conta',
        text: 'Clique em qualquer ponto da linha para abrir os detalhes daquela conta.',
        mark: { role: 'columnheader', name: 'Conta' },
      },
      {
        title: 'Tire ou traga de volta uma conta',
        text: 'Na coluna "Gestão", clique em "Remover". A conta sai da lista e para de sincronizar, mas continua vinculada ao MCC. Ela pode voltar a qualquer momento pelo botão "Reativar".',
        mark: { role: 'columnheader', name: 'Gestão' },
      },
    ],
    glossary: [
      { term: 'Conta', meaning: 'Nome da conta no Google Ads. Os avisos da conta aparecem ao lado do nome.' },
      { term: 'Status', meaning: 'Vermelho: precisa de ação hoje. Amarelo: observar. Verde: saudável. Cinza: sem veiculação. O motivo aparece embaixo. Só contam dias completos.' },
      { term: 'Campanhas, Grupos e Anúncios', meaning: 'Quantos estão ligados no Google e dentro do prazo.' },
      { term: 'Custo/conversão', meaning: 'Gasto dividido pelas conversões nos 7 dias completos.' },
      { term: 'Gasto (7d)', meaning: 'Quanto a conta investiu em 7 dias completos, sem hoje.' },
      { term: 'Conversões (7d)', meaning: 'Conversões principais do Google Ads em 7 dias completos. Pode ter casas decimais.' },
      { term: 'Cliques (7d)', meaning: 'Cliques nos anúncios em 7 dias completos.' },
      { term: 'Atualizada', meaning: 'Há quanto tempo a Central buscou dados desta conta. Contas em gestão atualizam de hora em hora.' },
      { term: 'Gestão', meaning: 'Botão "Remover" (conta atendida) ou "Reativar" (conta já removida da gestão).' },
      {
        term: 'saldo crítico (etiqueta vermelha)',
        meaning: 'Conta pré-paga com saldo zerado ou com menos de 2 dias no ritmo atual. Passe o mouse para ver o saldo. Contas pós-pagas nunca recebem esta etiqueta.',
      },
      { term: 'Linha apagada (mais clara)', meaning: 'Conta removida da gestão, visível porque você pediu para mostrar.' },
      { term: 'CPA', meaning: 'Custo por conversão: o gasto dividido pelas conversões. Contas sem conversão ficam no fim dessa ordenação.' },
    ],
    tips: [
      '"Limitada pelo orçamento" aparece na tela Campanhas e não muda a cor da conta.',
      'O botão "Mostrar removidas da gestão" só aparece quando existe alguma conta removida.',
      'O contador à direita, "conta(s)", mostra quantas contas sobraram depois dos filtros.',
    ],
    problems: [
      {
        question: 'Não encontro a conta de um cliente.',
        answer: 'Limpe a busca e os filtros. Se ainda não aparecer, clique em "Mostrar removidas da gestão". Se a conta estiver lá, clique em "Reativar".',
      },
      {
        question: 'A conta está cinza, mas tem campanha ativa.',
        answer: 'Ela não veicula há mais de 14 dias. Confira no Google Ads o saldo, as palavras-chave e o lance.',
      },
      {
        question: 'Cliquei em "Remover" sem querer.',
        answer: 'Nada foi apagado. Clique em "Mostrar removidas da gestão", ache a linha mais clara e clique em "Reativar".',
      },
    ],
    shots: [
      {
        id: 'ordenacao',
        caption: 'As opções de ordenação da lista.',
        actions: [{ click: { role: 'combobox', nth: 1 } }, { wait: 500 }],
        marks: [
          { label: 'As mais urgentes primeiro', target: { css: '[data-slot="select-item"]', nth: 0 } },
          { label: 'Contas que mais investiram em 7 dias', target: { css: '[data-slot="select-item"]', nth: 2 } },
          { label: 'Contas com o custo por conversão mais alto', target: { css: '[data-slot="select-item"]', nth: 3 } },
        ],
      },
    ],
    related: ['google-campanhas', 'google-grupos', 'google-conta', 'clientes'],
    dataSource:
      'Dados do Google Ads das contas vinculadas pelo MCC da agência, já sincronizados para a Central. Números e situação atualizam de hora em hora nas contas em gestão.',
    access: 'Todos',
    keywords: ['google ads', 'contas', 'mcc', 'saldo', 'pré-pago', 'status', 'atenção', 'remover conta', 'reativar conta', 'cpa'],
  },

  // ------------------------------------------------------------------ Campanhas Google Ads
  {
    slug: 'google-campanhas',
    route: '/google-ads/campanhas',
    title: 'Campanhas — Google Ads',
    module: 'Google Ads',
    summary: 'Mostra em uma só lista as campanhas do Google Ads com a situação real, o resultado por tipo de conversão e a tag de cada uma.',
    whenToUse: [
      'Para comparar campanhas de contas diferentes no mesmo período.',
      'Para achar quais campanhas gastam mais ou convertem melhor.',
      'Para classificar campanhas com a tag da agência (Search, Display, Distribuição de Conteúdo ou Ecommerce).',
      'Para encontrar campanhas que ainda estão sem tag.',
    ],
    steps: [
      {
        title: 'Busque a campanha ou a conta',
        text: 'A busca procura no nome da campanha e no nome da conta ao mesmo tempo.',
        mark: { placeholder: 'Buscar campanha ou conta...' },
      },
      {
        title: 'Filtre por conta',
        text: 'Escolha uma conta para ver só as campanhas dela. A lista traz apenas contas com campanha no período.',
        mark: { role: 'combobox', nth: 0 },
      },
      {
        title: 'Olhe os totais',
        text: 'Campanhas, grupos e anúncios ativos e quantos estão rodando, só de contas em gestão.',
        mark: { css: 'main dl' },
      },
      {
        title: 'Filtre por tag',
        text: 'Escolha uma tag ou "Sem tag" para ver o que falta classificar.',
        mark: { role: 'combobox', nth: 1 },
      },
      {
        title: 'Filtre pela situação',
        text: 'A tela abre com as campanhas ligadas ou com gasto. Escolha uma situação, como "Ativo sem veicular", para ver só ela.',
        mark: { role: 'combobox', nth: 2 },
      },
      {
        title: 'Escolha a ordem',
        text: 'Ordene por conta, status, investimento, resultados ou custo por resultado. Por custo, o menor vem primeiro.',
        mark: { role: 'combobox', nth: 3 },
      },
      {
        title: 'Escolha o período',
        text: 'Vai de "Hoje" até "Este ano", além de "Personalizado". As datas reais aparecem ao lado. "Últimos 7, 14 e 30 dias" terminam ontem.',
        mark: { role: 'combobox', nth: 4 },
      },
      {
        title: 'Marque a tag da campanha',
        text: 'Na coluna "Tag", escolha a opção certa. A mudança é gravada na hora, sem botão de salvar. Para tirar, escolha "Sem tag".',
        mark: { role: 'columnheader', name: 'Tag' },
      },
      {
        title: 'Abra a conta da campanha',
        text: 'Clique na linha. Você vai para os detalhes da conta, não para uma página só da campanha.',
        mark: { role: 'columnheader', name: 'Campanha' },
      },
      { title: 'Compare com o período anterior', text: 'A comparação já vem ligada: embaixo de cada número aparecem a variação e o valor de antes. Clique em "Comparar com período anterior" para desligar.', mark: { role: 'button', name: 'Comparar com período anterior' } },
    ],
    glossary: [
      { term: '▲ e ▼ (comparação)', meaning: 'Variação contra o período anterior com a mesma quantidade de dias. Verde melhorou, vermelho piorou e cinza é neutro. "novo" quer dizer que antes era zero. O rodapé mostra as datas comparadas.' },
      { term: 'Campanha', meaning: 'Nome da campanha no Google Ads.' },
      { term: 'Conta', meaning: 'Conta do Google Ads dona da campanha.' },
      { term: 'Status', meaning: 'Situação real: Rodando, Ativo sem veicular, Com problema, Em análise, Programado, Encerrado, Sem grupo ativo ou Conta suspensa. Embaixo vem o motivo dado pelo Google, como "Limitada pelo orçamento".' },
      { term: 'Grupos e Anúncios', meaning: 'Grupos ativos de todos os grupos da campanha e anúncios ligados neles.' },
      { term: 'Orçamento', meaning: 'Valor por dia, ou total com a data de término quando a campanha usa orçamento total.' },
      { term: 'Tipo (embaixo do nome)', meaning: 'Tipo real da campanha: Pesquisa, YouTube / Vídeo, Shopping, Performance Max, Display, Demand Gen, App ou Outro. Vem do Google, não do nome.' },
      { term: 'Tag', meaning: 'Classificação feita pela equipe. Não vem do Google e não muda nada na campanha.' },
      { term: 'Cores das tags', meaning: 'Search é azul, Display é roxo, Distribuição de Conteúdo é âmbar e Ecommerce é rosa. Sem cor quer dizer sem tag.' },
      { term: 'Investimento', meaning: 'Total gasto no período escolhido, na moeda da conta.' },
      { term: 'Resultados', meaning: 'Conversões principais do Google Ads no período, separadas por tipo: WhatsApp, Ligações, Formulários, Conversas, Compras. Vídeo e alcance sem conversão mostram engajamentos ou impressões.' },
      { term: 'Custo/resultado', meaning: 'Quanto custou cada resultado. Para impressões, é o custo por mil. O traço (—) aparece quando não houve resultado.' },
      { term: 'Impressões', meaning: 'Quantas vezes os anúncios apareceram.' },
      { term: 'Cliques', meaning: 'Quantos cliques os anúncios receberam.' },
    ],
    tips: [
      'A tag é marcada só aqui. Nos detalhes da conta ela aparece como selo, sem edição.',
      'Nos detalhes da conta, as mesmas tags servem para trocar as colunas da tabela.',
      'O contador "campanha(s)" à direita mostra quantas linhas sobraram depois dos filtros.',
    ],
    problems: [
      {
        question: 'A campanha não aparece na lista.',
        answer: 'A tela abre com campanhas ligadas ou com gasto no período. Escolha "Todos os status", aumente o período e confira os outros filtros.',
      },
      {
        question: 'Mudei a tag e a linha sumiu.',
        answer: 'Você está com o filtro de tag ligado e a campanha deixou de combinar com ele. Volte para "Todas as tags".',
      },
      {
        question: 'Os números não batem com o Google Ads.',
        answer: 'Compare usando as mesmas datas mostradas ao lado do período. "Últimos 7 dias" termina ontem. Uma conversão pode entrar no dia do clique alguns dias depois, e a Central atualiza os últimos 30 dias de hora em hora.',
      },
    ],
    shots: [
      {
        id: 'periodo',
        caption: 'Os períodos disponíveis.',
        actions: [{ click: { role: 'combobox', nth: 4 } }, { wait: 500 }],
        marks: [
          { label: 'Termina ontem, não inclui hoje', target: { css: '[data-slot="select-item"]', nth: 2 } },
          { label: 'Do dia 1º até hoje', target: { css: '[data-slot="select-item"]', nth: 5 } },
          { label: 'Abre dois campos de data para você escolher', target: { css: '[data-slot="select-item"]', nth: 8 } },
        ],
      },
      {
        id: 'filtro-tag',
        caption: 'Opções do filtro de tag.',
        actions: [{ click: { role: 'combobox', nth: 1 } }, { wait: 500 }],
        marks: [
          { label: 'Campanhas que ainda faltam classificar', target: { css: '[data-slot="select-item"]', nth: 1 } },
          { label: 'As quatro tags da agência começam aqui', target: { css: '[data-slot="select-item"]', nth: 2 } },
        ],
      },
    ],
    related: ['google-ads', 'google-grupos', 'google-conta', 'relatorios'],
    dataSource: 'Dados diários de campanha do Google Ads, já sincronizados para a Central e somados no período escolhido. As tags são gravadas na própria Central.',
    access: 'Todos',
    keywords: ['campanhas', 'google ads', 'tag', 'classificar', 'custo por conversão', 'pesquisa', 'display', 'performance max'],
  },

  // ------------------------------------------------------------------ Grupos de anúncios Google Ads
  {
    slug: 'google-grupos',
    route: '/google-ads/grupos',
    title: 'Grupos de anúncios — Google Ads',
    module: 'Google Ads',
    summary: 'Lista os grupos de anúncios de todas as contas em gestão, com a situação real e as conversões de cada um.',
    whenToUse: [
      'Para achar grupos ligados que não estão aparecendo.',
      'Para ver anúncios reprovados ou limitados por política.',
      'Para comparar o custo por conversão entre grupos.',
    ],
    steps: [
      { title: 'Olhe os totais', text: 'Campanhas, grupos e anúncios ativos e quantos estão rodando.', mark: { css: 'main dl' } },
      { title: 'Use os cartões de situação', text: 'Clique em um para filtrar e clique de novo para voltar.', mark: { css: 'button:has-text("Rodando")' } },
      { title: 'Busque', text: 'Procura no nome do grupo, da campanha e da conta.', mark: { placeholder: 'Buscar grupo, campanha ou conta...' } },
      { title: 'Filtre por conta', text: 'Escolha uma conta para ver só os grupos dela.', mark: { role: 'combobox', nth: 0 } },
      { title: 'Filtre pela situação', text: 'A tela abre com os grupos ligados ou com gasto. Escolha "Todos os status" para ver também os pausados.', mark: { role: 'combobox', nth: 1 } },
      { title: 'Escolha o período', text: 'Vale para investimento, conversões, impressões e cliques. A situação é sempre a de agora.', mark: { role: 'combobox', nth: 4 } },
      { title: 'Abra a conta', text: 'Clique na linha para ir aos detalhes da conta.', mark: { role: 'columnheader', name: 'Grupo de anúncios' } },
      { title: 'Compare com o período anterior', text: 'A comparação já vem ligada: embaixo de cada número aparecem a variação e o valor de antes. Clique em "Comparar com período anterior" para desligar.', mark: { role: 'button', name: 'Comparar com período anterior' } },
    ],
    glossary: [
      { term: '▲ e ▼ (comparação)', meaning: 'Variação contra o período anterior com a mesma quantidade de dias. Verde melhorou, vermelho piorou e cinza é neutro. "novo" quer dizer que antes era zero. O rodapé mostra as datas comparadas.' },
      { term: 'Ativo sem veicular', meaning: 'Está ligado, mas não apareceu nenhuma vez nos últimos 2 dias completos nem hoje. A data é a última vez que apareceu.' },
      { term: 'Com problema', meaning: 'O Google não deixa veicular: anúncio reprovado, sem palavra-chave ou configuração errada.' },
      { term: 'Campanha pausada', meaning: 'O grupo está ligado, mas a campanha não.' },
      { term: 'Motivo (embaixo do status)', meaning: 'O que o próprio Google informa, como "Anúncio limitado por política".' },
      { term: 'Anúncios', meaning: 'Anúncios ligados de todos os anúncios do grupo.' },
      { term: 'Orçamento', meaning: 'No Google o orçamento é da campanha, então grupos da mesma campanha mostram o mesmo valor.' },
      { term: 'Conversões', meaning: 'Conversões principais do Google Ads, separadas por tipo.' },
    ],
    tips: ['Poucas impressões nem sempre é problema: pode ser pouca busca pelas palavras do grupo.', 'Performance Max não usa grupos de anúncios, por isso não aparece aqui.'],
    problems: [
      { question: 'Um grupo não aparece.', answer: 'Confira se a conta está em gestão e escolha "Todos os status". A lista atualiza de hora em hora, no minuto 15.' },
      { question: 'A soma dos grupos é diferente da campanha.', answer: 'Grupos removidos e conversões repartidas entre grupos podem dar pequenas diferenças.' },
    ],
    shots: [],
    related: ['google-campanhas', 'google-ads', 'google-conta', 'conjuntos'],
    dataSource: 'Situação, motivos e conversões vêm do Google Ads de hora em hora (minuto 15). Investimento e cliques, de hora em hora.',
    access: 'Todos',
    keywords: ['grupos de anúncios', 'grupo', 'google ads', 'reprovado', 'sem veicular', 'status'],
  },

  // ------------------------------------------------------------------ Detalhe da conta Google Ads
  {
    slug: 'google-conta',
    route: '/google-ads/:id',
    title: 'Detalhes da conta Google Ads',
    module: 'Google Ads',
    summary: 'Reúne tudo de uma conta do Google Ads: indicadores, campanhas, palavras-chave, anúncios, públicos, saldo, alertas e histórico de mudanças.',
    whenToUse: [
      'Para analisar o desempenho de um cliente no Google Ads.',
      'Para achar palavras-chave e termos de pesquisa que gastam sem converter.',
      'Para ver os alertas automáticos antes de uma reunião.',
      'Para conferir saldo, ritmo do orçamento e quem mexeu na conta.',
    ],
    steps: [
      {
        title: 'Escolha o período',
        text: 'Ele vale para a maior parte das abas. As datas reais aparecem ao lado. "Financeiro", "Performance Max" e "Histórico de Otimizações" não seguem este período.',
        mark: { role: 'combobox', nth: 0 },
      },
      {
        title: 'Compare com o período anterior',
        text: 'Clique em "Comparar com período anterior". Cada indicador passa a mostrar a variação contra o período anterior de mesma duração.',
        mark: { role: 'button', name: 'Comparar com período anterior' },
      },
      {
        title: 'Troque as colunas',
        text: 'Em "Colunas padrão" escolha Search, Display, Distribuição de Conteúdo ou Ecommerce. Isso só acrescenta colunas; nenhuma campanha some da lista.',
        mark: { role: 'combobox', nth: 1 },
      },
      {
        title: 'Leia a Visão Geral',
        text: 'Os cartões trazem os totais da conta. Abaixo fica a tabela com todas as campanhas, da que mais gastou para a que menos gastou.',
        mark: { role: 'tab', name: 'Visão Geral' },
      },
      {
        title: 'Abra o Diagnóstico',
        text: 'Mostra a tendência, os alertas por prioridade e o quadro "Melhores e piores". Os alertas apoiam a decisão; a Central não muda nada na conta.',
        mark: { role: 'tab', name: 'Diagnóstico' },
      },
      {
        title: 'Filtre por grupo de anúncios',
        text: 'Em "Grupos de anúncios", clique em uma linha. As abas Palavras-chave, Termos de pesquisa e Anúncios passam a mostrar só aquele grupo. Clique em "Filtrando por grupo selecionado" para desfazer.',
        mark: { role: 'tab', name: 'Grupos de anúncios' },
      },
      {
        title: 'Revise palavras e termos',
        text: 'Em "Palavras-chave" veja a classificação e o índice de qualidade. Em "Termos de pesquisa" veja o que as pessoas digitaram e a sinalização de cada termo.',
        mark: { role: 'tab', name: 'Termos de pesquisa' },
      },
      {
        title: 'Confira o Financeiro',
        text: 'Veja saldo, dias restantes e o ritmo do orçamento. Clique no valor ao lado de "Orçamento mensal:" para preencher ou mudar o orçamento.',
        mark: { role: 'tab', name: 'Financeiro' },
      },
      {
        title: 'Veja o Histórico de Otimizações',
        text: 'Mostra quem mudou o quê, quando e por onde. Filtre por 7, 14 ou 30 dias e pela origem da mudança.',
        mark: { role: 'tab', name: 'Histórico de Otimizações' },
      },
    ],
    glossary: [
      { term: 'Faixa do topo', meaning: 'Status da conta com o motivo, quantas campanhas, grupos e anúncios estão ativos, a moeda e a última atualização.' },
      { term: '🤖 Última análise da IA', meaning: 'Quadro lilás com resumo executivo, melhores resultados, pontos de atenção, oportunidades e prioridades. Só aparece quando existe uma análise salva; a data fica no título.' },
      { term: 'Investimento / Custo', meaning: 'Total gasto no período, na moeda da conta.' },
      { term: 'Cliques e Impr. (Impressões)', meaning: 'Quantos cliques os anúncios receberam e quantas vezes apareceram.' },
      { term: 'CTR', meaning: 'De cada 100 impressões, quantas viraram clique.' },
      { term: 'CPC / CPC Médio', meaning: 'Custo médio de cada clique.' },
      { term: 'CPM', meaning: 'Custo a cada mil impressões.' },
      { term: 'Conversões', meaning: 'Conversões principais do Google Ads. Na tabela de campanhas aparecem separadas por tipo.' },
      { term: 'Custo / conv. (CPA)', meaning: 'Gasto dividido pelas conversões.' },
      { term: 'Valor de conversão e ROAS', meaning: 'Valor somado das conversões e quanto voltou para cada 1 investido. Os cartões só aparecem quando a conta registra valor.' },
      { term: 'Cores da comparação', meaning: 'Verde: melhorou. Vermelho: piorou. Cinza: sem juízo ou variação menor que 0,5%. No CPC, CPM e custo por conversão, cair é bom. O investimento fica sempre cinza.' },
      { term: 'Orçamento', meaning: 'Orçamento diário da campanha.' },
      { term: 'Tipo e Estratégia de lances', meaning: 'Tipo da campanha e como o Google define os lances, como "Maximizar conversões" ou "CPA desejado".' },
      { term: 'Selo de objetivo', meaning: 'Ao lado do nome da campanha. Anil é conversão (leads, vendas, e-commerce), rosa é marca (alcance, vídeo) e cinza é "Objetivo não identificado". É calculado pelo tipo e pela estratégia de lances, nunca pelo nome.' },
      { term: 'Colunas Search', meaning: 'Taxa de conv. (cliques), parcela de impressões na parte superior (IS parte sup.) e na 1ª posição, e quanto se perdeu por classificação ou por orçamento. As colunas de IS só têm valor em campanhas de Pesquisa.' },
      { term: 'Colunas Display', meaning: 'Parcela de impressões na Rede de Display e o que se perdeu por classificação ou orçamento. Só para campanhas Display.' },
      { term: 'Colunas Distribuição de Conteúdo', meaning: 'CPM médio visível, frequência média por usuário, visualizações, CPV médio e vídeo assistido até o fim. Só para campanhas de vídeo.' },
      { term: 'Colunas Ecommerce', meaning: 'Valor de conversão e ROAS por campanha.' },
      { term: 'Diagnóstico: Tendência', meaning: 'Investimento, conversões, CTR e CPA contra o período anterior. Verde melhorou, vermelho piorou, "estável" variou menos de 0,5%. O "Ritmo diário" usa sempre os últimos 30 dias.' },
      { term: 'Alerta Urgente (vermelho)', meaning: 'Por exemplo: R$ 100 ou mais (e 2x o custo normal) sem nenhuma conversão, CPA que dobrou, ou conversões que pararam de registrar com volume de cliques parecido.' },
      { term: 'Alerta Atenção (âmbar)', meaning: 'Por exemplo: CPA ou CPC subiu mais de 30%, CTR caiu mais de 30%, termo gastando sem conversão, índice de qualidade baixo, campanha que parou de entregar ou orçamento acelerado.' },
      { term: 'Alerta Oportunidade (verde) e Positivo (azul)', meaning: 'Oportunidade: termo que converte bem ou campanha limitada por orçamento. Positivo: CPA caiu mais de 20% ou CTR subiu mais de 30%.' },
      { term: 'Melhores e piores', meaning: 'Destaques separados por objetivo. Texto vermelho é desperdício. O selo mostra a confiança: "Amostra confiável" pede 100 cliques e 10 conversões; "Amostra média", 30 cliques e 3 conversões; abaixo disso, "Amostra baixa".' },
      { term: 'Estrutura (Grupos de anúncios)', meaning: '"Temas dispersos": as palavras do grupo têm pouco em comum. "Baixa coerência c/ anúncio": menos de 25% das palavras do grupo aparecem nos anúncios.' },
      { term: 'Correspondência', meaning: 'EXATA é verde, FRASE é azul e AMPLA é âmbar.' },
      { term: 'Classificação (Palavras-chave)', meaning: 'Escalar: CPA pelo menos 15% abaixo da média em campanha de Pesquisa que perde mais de 20% do topo por orçamento. Manter: CPA até 1,3 vez a média. Revisar: entre 1,3 e 2 vezes, ou gasto sem conversão. Candidata a pausa: CPA acima do dobro, ou sem conversão com gasto de pelo menos 1,5 vez o CPA médio. Observar: pouco dado. A média considera as palavras que converteram na lista mostrada.' },
      { term: 'Índice de qualidade', meaning: 'Nota de 1 a 10. Verde: 8 a 10. Azul: 7. Âmbar: 5 e 6. Vermelho: 1 a 4. Passe o mouse para ver CTR esperado, relevância e página.' },
      { term: 'Sinalização (Termos)', meaning: 'Oportunidade: 2 ou mais conversões e ainda não é palavra exata. Relevante: já converteu. Possível negativa: 15 cliques e gasto de 30 ou mais sem conversão. Observar: pouco dado.' },
      { term: 'Força do anúncio', meaning: 'Excelente e Boa são verdes, Média é âmbar e Fraca é vermelha. Clique no título do anúncio para ver títulos, descrições e URL final.' },
      { term: 'Segmentação', meaning: 'Resultados por Dispositivos, Localização, Idade, Gênero, Renda familiar e Públicos. Em Públicos: "Segmentação" (anil) restringe quem vê; "Observação" (azul) só acompanha; "Modo misto" (âmbar) usa os dois; "Excluído" (cinza).' },
      { term: 'YouTube, Shopping e Performance Max', meaning: 'Estas abas só aparecem quando a conta tem campanhas desse tipo com dados no período. A de Performance Max mostra os recursos, sem desempenho individual.' },
      { term: 'Saldo e dias restantes', meaning: 'Só para contas pré-pagas. Vermelho: menos de 2 dias. Laranja: de 2 a menos de 4 dias. Contas pós-pagas mostram "Não se aplica (pós-pago)".' },
      { term: 'Ritmo do orçamento', meaning: 'Compara % do orçamento usado com % do mês passado. Até 5 pontos de diferença é "No ritmo esperado"; acima de 15 pontos é "Risco de ultrapassar o orçamento".' },
      { term: 'Operação (Histórico)', meaning: 'Criado é verde, Atualizado é azul e Removido é vermelho. Em "O que mudou", o valor antigo fica riscado e o novo em verde.' },
    ],
    tips: [
      'Passe o mouse no nome sublinhado de um indicador para ler a explicação.',
      'Nas abas Palavras-chave e Termos de pesquisa, os botões de CPA escondem as linhas sem conversão. Clique em outra opção para ver tudo.',
      'Classificação e sinalização são sugestões. A Central nunca pausa nem negativa nada sozinha.',
      'A tag das campanhas é marcada na tela Campanhas do Google Ads.',
    ],
    problems: [
      {
        question: 'Aparece "Sem campanhas com dados nesse período."',
        answer: 'Aumente o período e confira a "Última sincronização" no topo. Se ela estiver antiga ou "nunca", avise o responsável pelo sistema.',
      },
      {
        question: 'As abas Palavras-chave ou Anúncios mostram poucos itens.',
        answer: 'Deve haver um grupo selecionado. Vá em "Grupos de anúncios" e clique em "Filtrando por grupo selecionado" para tirar o filtro.',
      },
      {
        question: 'Não vejo a aba YouTube, Shopping ou Performance Max.',
        answer: 'Ela só aparece se a conta tiver campanhas desse tipo com dados no período. Tente um período maior.',
      },
    ],
    shots: [
      {
        id: 'diagnostico',
        caption: 'Aba Diagnóstico: tendência e alertas.',
        actions: [{ click: { role: 'tab', name: 'Diagnóstico' } }, { wait: 1200 }],
        marks: [
          { label: 'Variação contra o período anterior', target: { css: '[role="tabpanel"] h3', nth: 0 } },
          { label: 'Alertas em ordem de prioridade', target: { css: '[role="tabpanel"] h3', nth: 1 } },
        ],
      },
      {
        id: 'palavras-chave',
        caption: 'Aba Palavras-chave: classificação e índice de qualidade.',
        actions: [{ click: { role: 'tab', name: 'Palavras-chave' } }, { wait: 1000 }],
        marks: [
          { label: 'Filtra por grupo de anúncios', target: { css: '[role="tabpanel"] [data-slot="select-trigger"]', nth: 0 } },
          { label: 'Muda a ordem da lista', target: { role: 'button', name: 'Maior custo' } },
          { label: 'Sugestão para cada palavra', target: { role: 'columnheader', name: 'Classificação' } },
        ],
      },
      {
        id: 'termos',
        caption: 'Aba Termos de pesquisa: o que as pessoas digitaram.',
        actions: [{ click: { role: 'tab', name: 'Termos de pesquisa' } }, { wait: 1000 }],
        marks: [
          { label: 'Só termos que ainda não converteram', target: { role: 'button', name: 'Sem conversão' } },
          { label: 'Palavra-chave que ativou o anúncio', target: { role: 'columnheader', name: 'Palavra-chave relacionada' } },
          { label: 'Sugestão para cada termo', target: { role: 'columnheader', name: 'Sinalização' } },
        ],
      },
      {
        id: 'financeiro',
        caption: 'Aba Financeiro: saldo e ritmo do orçamento.',
        actions: [{ click: { role: 'tab', name: 'Financeiro' } }, { wait: 1000 }],
        marks: [
          { label: 'Conta de pagamento, saldo e dias restantes', target: { role: 'heading', name: 'Cobrança' } },
          { label: 'Clique no valor ao lado para mudar o orçamento', target: { text: 'Orçamento mensal:' } },
        ],
      },
    ],
    related: ['google-ads', 'google-campanhas', 'google-grupos', 'ga4-conta'],
    dataSource:
      'Dados do Google Ads já sincronizados para a Central. O saldo vem do orçamento aprovado da conta, com a data da checagem na aba Financeiro. O histórico vem do "Change History" do Google Ads e fica salvo na Central a cada sincronização.',
    access: 'Todos',
    keywords: ['google ads', 'conta', 'palavra-chave', 'termo de pesquisa', 'índice de qualidade', 'negativa', 'diagnóstico', 'alertas', 'saldo', 'orçamento', 'histórico', 'youtube', 'shopping', 'performance max'],
  },

  // ------------------------------------------------------------------ GA4
  {
    slug: 'ga4',
    route: '/ga4',
    title: 'Contas GA4',
    module: 'GA4',
    summary: 'Lista as propriedades do Google Analytics 4 conectadas, com o resumo dos últimos 7 dias e aviso de falta de dados.',
    whenToUse: [
      'Para ver rapidamente se os sites dos clientes estão enviando dados.',
      'Para achar uma propriedade e abrir a análise completa.',
      'Para descobrir quais sites têm mais sessões, usuários ou eventos-chave.',
    ],
    steps: [
      {
        title: 'Busque a propriedade',
        text: 'Digite parte do nome. A lista filtra enquanto você escreve.',
        mark: { placeholder: 'Buscar propriedade...' },
      },
      {
        title: 'Escolha a ordem',
        text: 'Ordene por "Nome", "Mais sessões (7d)", "Mais usuários (7d)" ou "Mais eventos-chave (7d)".',
        mark: { role: 'combobox', nth: 0 },
      },
      {
        title: 'Veja só as sem dados recentes',
        text: 'Clique em "Sem dados recentes". O número entre parênteses é a quantidade. Clique de novo para ver todas.',
        mark: { css: 'main button[title^="Propriedade sem dado"]' },
      },
      {
        title: 'Abra a propriedade',
        text: 'Clique na linha para abrir a análise completa.',
        mark: { role: 'columnheader', name: 'Propriedade' },
      },
      {
        title: 'Tire ou traga de volta uma propriedade',
        text: 'Na coluna "Gestão", clique em "Remover". Ela sai da lista e para de sincronizar, mas continua conectada. Use "Reativar" para voltar.',
        mark: { role: 'columnheader', name: 'Gestão' },
      },
    ],
    glossary: [
      { term: 'Propriedade', meaning: 'Nome da propriedade no GA4. Em geral, é um site ou aplicativo.' },
      { term: 'Conta GA4', meaning: 'Conta do Google Analytics à qual a propriedade pertence.' },
      { term: 'Sessões (7d)', meaning: 'Visitas ao site ou aplicativo nos últimos 7 dias.' },
      { term: 'Usuários (7d)', meaning: 'Pessoas ativas nos últimos 7 dias.' },
      { term: 'Eventos-chave (7d)', meaning: 'Ações marcadas como importantes no GA4, o equivalente a conversões.' },
      { term: 'Receita (7d)', meaning: 'Receita registrada no GA4. O traço (—) quer dizer sem receita.' },
      { term: 'Última sincronização', meaning: 'Há quanto tempo a Central buscou os dados. "nunca" quer dizer que ainda não buscou.' },
      { term: 'Gestão', meaning: 'Botão "Remover" ou "Reativar".' },
      { term: 'sem dados recentes (etiqueta amarela)', meaning: 'A propriedade está ativa, mas o último dado tem mais de 3 dias, ou nunca veio dado. Confira se o site ainda envia eventos.' },
      { term: 'Linha apagada (mais clara)', meaning: 'Propriedade removida da gestão.' },
    ],
    tips: [
      'O botão "Mostrar removidas da gestão" só aparece quando existe alguma propriedade removida.',
      'Um site sem dados recentes pode estar com a tag do Google fora do ar. Vale testar antes de falar em queda de visitas.',
    ],
    problems: [
      {
        question: 'A propriedade do cliente não aparece.',
        answer: 'Limpe a busca e clique em "Mostrar removidas da gestão". Se não estiver lá, ela ainda não foi conectada; fale com o responsável pelo sistema.',
      },
      {
        question: 'A propriedade está com "sem dados recentes".',
        answer: 'Se a "Última sincronização" for recente, o site provavelmente parou de enviar eventos. Se for antiga, a sincronização é que precisa ser conferida.',
      },
      {
        question: 'A receita aparece com um traço.',
        answer: 'O GA4 não registrou receita nos últimos 7 dias. É o normal em sites que não vendem online.',
      },
    ],
    shots: [
      {
        id: 'ordenacao',
        caption: 'As opções de ordenação da lista.',
        actions: [{ click: { role: 'combobox', nth: 0 } }, { wait: 500 }],
        marks: [
          { label: 'Sites com mais visitas', target: { css: '[data-slot="select-item"]', nth: 1 } },
          { label: 'Sites com mais ações importantes', target: { css: '[data-slot="select-item"]', nth: 3 } },
        ],
      },
    ],
    related: ['ga4-conta', 'google-ads', 'clientes', 'relatorios'],
    dataSource:
      'Google Analytics 4, lido pela Analytics Data API e já sincronizado para a Central. A tela não mostra o intervalo de sincronização; veja a coluna "Última sincronização".',
    access: 'Todos',
    keywords: ['ga4', 'analytics', 'propriedade', 'sessões', 'usuários', 'eventos-chave', 'site', 'sem dados'],
  },

  // ------------------------------------------------------------------ Detalhe GA4
  {
    slug: 'ga4-conta',
    route: '/ga4/:id',
    title: 'Detalhes da propriedade GA4',
    module: 'GA4',
    summary: 'Mostra de onde vêm as visitas do site, o que as pessoas fazem, quantos leads e vendas aparecem e o que merece atenção.',
    whenToUse: [
      'Para saber quais canais e campanhas trazem visitas e conversões.',
      'Para conferir se as UTMs das campanhas estão corretas.',
      'Para ver leads, vendas e o funil de compra do site.',
      'Para descobrir sinais de problema no rastreamento.',
    ],
    steps: [
      {
        title: 'Escolha o período',
        text: 'Vale para todas as abas. As datas reais aparecem ao lado. "Últimos 7, 14 e 30 dias" terminam ontem.',
        mark: { role: 'combobox', nth: 0 },
      },
      {
        title: 'Compare com o período anterior',
        text: 'Clique em "Comparar com período anterior" para ver a variação nos cartões da Visão Geral.',
        mark: { role: 'button', name: 'Comparar com período anterior' },
      },
      {
        title: 'Leia a Visão Geral',
        text: 'Sessões, usuários, engajamento e eventos-chave do período. O cartão de receita só aparece se houver receita.',
        mark: { role: 'tab', name: 'Visão Geral' },
      },
      {
        title: 'Veja de onde vêm as visitas',
        text: 'Em "Aquisição", alterne entre "Aquisição da sessão" e "Primeira aquisição do usuário". "Origem / Mídia", "Campanhas" e "Pago x Orgânico" detalham mais.',
        mark: { role: 'tab', name: 'Aquisição' },
      },
      {
        title: 'Confira as UTMs',
        text: 'A aba "UTMs" lista os parâmetros e avisa, em "Saúde de UTM", quando há muita sessão sem UTM ou nomes escritos de formas diferentes.',
        mark: { role: 'tab', name: 'UTMs' },
      },
      {
        title: 'Classifique os eventos principais',
        text: 'Em "Eventos principais", use "Classificar como" para dizer quais eventos são Lead ou Compra. A gravação é imediata. A aba "Leads" depende disso; a "Ecommerce" não.',
        mark: { role: 'tab', name: 'Eventos principais' },
      },
      {
        title: 'Analise leads e vendas',
        text: '"Leads" mostra quantidade, taxas e canais. "Ecommerce" mostra o funil de compra. "Produtos" mostra os itens vistos e vendidos.',
        mark: { role: 'tab', name: 'Ecommerce' },
      },
      {
        title: 'Conheça o visitante',
        text: 'Use "Localização", "Público" e "Tecnologia" para ver estado, cidade, idade, gênero, aparelho e navegador.',
        mark: { role: 'tab', name: 'Localização' },
      },
      {
        title: 'Feche com o Diagnóstico',
        text: 'Mostra os alertas por prioridade e os rankings por objetivo.',
        mark: { role: 'tab', name: 'Diagnóstico' },
      },
    ],
    glossary: [
      { term: 'Faixa do topo', meaning: '🟢 Ativa ou ⚪ Inativa, moeda, fuso horário e há quanto tempo a propriedade foi sincronizada.' },
      { term: '🤖 Última análise da IA', meaning: 'Quadro lilás com resumo, melhores resultados, pontos de atenção, oportunidades e prioridades. Só aparece quando existe uma análise salva.' },
      { term: 'Sessões', meaning: 'Visitas iniciadas no período.' },
      { term: 'Usuários ativos / Usuários', meaning: 'Pessoas ativas no período.' },
      { term: 'Novos usuários', meaning: 'Pessoas que interagiram pela primeira vez.' },
      { term: 'Sessões engajadas e Taxa de engajamento', meaning: 'Sessão engajada dura 10 segundos ou mais, ou tem conversão, ou tem 2 páginas vistas ou mais. A taxa é a parte das sessões que foi engajada.' },
      { term: 'Tempo médio de engajamento/sessão', meaning: 'Tempo total de engajamento dividido pelas sessões, em segundos.' },
      { term: 'Eventos e Eventos por sessão', meaning: 'Tudo o que o site registrou e a média por visita.' },
      { term: 'Eventos-chave / Eventos principais', meaning: 'São a mesma coisa: ações marcadas como importantes no GA4.' },
      { term: 'Taxa ev. principais / Taxa de conversão', meaning: 'Eventos principais divididos pelas sessões.' },
      { term: 'Receita', meaning: 'Receita registrada no GA4. O traço (—) quer dizer sem receita.' },
      { term: 'Cores da comparação', meaning: 'Verde melhorou, vermelho piorou, cinza é neutro. Sessões e usuários ficam sempre em cinza.' },
      { term: 'Aquisição da sessão', meaning: 'O que trouxe aquela visita específica.' },
      { term: 'Primeira aquisição do usuário', meaning: 'Como a pessoa conheceu o site pela primeira vez. Pode ser diferente da visita atual.' },
      { term: 'Origem, Mídia (Source, Medium)', meaning: 'De onde veio a visita e por qual meio. Em "Origem / Mídia", anil é mídia paga e verde é o restante.' },
      { term: 'Campaign, Content, Term', meaning: 'Os outros parâmetros de UTM colocados nos links.' },
      { term: '(not set)', meaning: 'O GA4 não recebeu essa informação.' },
      { term: 'Saúde de UTM', meaning: 'Amarelo: 40% ou mais das sessões sem UTM, ou nomes com grafias diferentes. Vermelho: 70% ou mais sem UTM. Só avalia com 30 sessões ou mais.' },
      { term: 'Pago, Orgânico e Outro / não atribuído', meaning: 'Anil é pago, verde é orgânico (inclui direto, referência e e-mail) e cinza é o que não deu para classificar.' },
      { term: 'Evento principal?', meaning: 'Na aba Eventos, "Sim" marca os eventos principais da propriedade.' },
      { term: 'Canal principal', meaning: 'Canal que mais gerou aquele evento principal.' },
      { term: 'Taxa sessão → lead e Taxa usuário → lead', meaning: 'Leads divididos pelas sessões e pelos usuários ativos.' },
      { term: 'Jornada de compra', meaning: 'View Item (viu o produto), Add To Cart (carrinho), Begin Checkout (checkout) e Purchase (compra). O percentual compara cada etapa com a anterior.' },
      { term: 'Ticket médio e Taxa de compra', meaning: 'Receita dividida pelas compras; compras divididas pelas visualizações de produto.' },
      { term: 'Taxa carrinho (Produtos)', meaning: 'De cada 100 visualizações do produto, quantas foram para o carrinho. "Muito visto, pouco carrinho" só considera produtos com 10 visualizações ou mais.' },
      { term: 'Cores dos alertas', meaning: 'Urgente é vermelho, Alta é laranja, Média é âmbar e Oportunidade é verde.' },
      { term: 'Rankings por objetivo', meaning: 'Melhor canal em tráfego, engajamento, receita, leads (aproximado) e compras, além da melhor página e cidade. As taxas exigem 20 sessões ou mais.' },
    ],
    tips: [
      'Classifique os eventos principais logo ao conectar um cliente. Sem isso a aba Leads fica vazia.',
      'Use sempre a mesma grafia nas UTMs. Maiúscula e minúscula diferentes dividem o relatório.',
      'Em "Melhor taxa" da Localização só entram locais com 10 sessões ou mais.',
      'A aba Público avisa quando menos de 20% dos usuários têm idade ou gênero identificados.',
    ],
    problems: [
      {
        question: 'A aba Leads pede para classificar um evento.',
        answer: 'Vá em "Eventos principais" e, na coluna "Classificar como", marque "Lead" no evento certo. O sistema nunca decide isso sozinho.',
      },
      {
        question: 'A aba Ecommerce diz que não há eventos.',
        answer: 'O site não enviou visualização de produto nem compra no período. Pode não ser uma loja, ou o rastreamento de ecommerce não está instalado.',
      },
      {
        question: 'A aba Campanhas está vazia, mas o site tem visitas.',
        answer: 'As visitas podem estar chegando sem campanha identificada. Confira a aba "UTMs" e os links usados nos anúncios.',
      },
      {
        question: 'Surgiu o alerta de queda abrupta de eventos principais.',
        answer: 'As sessões ficaram estáveis e os eventos caíram pela metade ou mais. É uma suspeita de rastreamento quebrado. Teste o formulário e a tag do site.',
      },
    ],
    shots: [
      {
        id: 'aquisicao',
        caption: 'Aba Aquisição: os dois jeitos de olhar a origem.',
        actions: [{ click: { role: 'tab', name: 'Aquisição' } }, { wait: 1000 }],
        marks: [
          { label: 'O que trouxe esta visita', target: { role: 'button', name: 'Aquisição da sessão' } },
          { label: 'Como a pessoa conheceu o site', target: { role: 'button', name: 'Primeira aquisição do usuário' } },
          { label: 'Grupo de canais', target: { role: 'columnheader', name: 'Grupo de canais' } },
        ],
      },
      {
        id: 'utms',
        caption: 'Aba UTMs: parâmetros dos links e avisos de saúde.',
        actions: [{ click: { role: 'tab', name: 'UTMs' } }, { wait: 1000 }],
        marks: [
          { label: 'Origem informada no link', target: { role: 'columnheader', name: 'Source' } },
          { label: 'Campanha informada no link', target: { role: 'columnheader', name: 'Campaign' } },
        ],
      },
      {
        id: 'eventos-principais',
        caption: 'Aba Eventos principais: onde se diz o que é Lead e o que é Compra.',
        actions: [{ click: { role: 'tab', name: 'Eventos principais' } }, { wait: 1000 }],
        marks: [
          { label: 'Escolha Lead, Compra ou Nenhum', target: { role: 'columnheader', name: 'Classificar como' } },
          { label: 'Canal que mais gerou o evento', target: { role: 'columnheader', name: 'Canal principal' } },
        ],
      },
      {
        id: 'diagnostico',
        caption: 'Aba Diagnóstico: alertas e rankings.',
        actions: [{ click: { role: 'tab', name: 'Diagnóstico' } }, { wait: 1200 }],
        marks: [
          { label: 'Alertas em ordem de prioridade', target: { css: '[role="tabpanel"] h3', nth: 0 } },
          { label: 'Destaques do período', target: { role: 'heading', name: 'Rankings por objetivo' } },
        ],
      },
    ],
    related: ['ga4', 'google-conta', 'relatorios', 'clientes'],
    dataSource:
      'Google Analytics 4, somente leitura, já sincronizado para a Central. O horário da última sincronização aparece no topo. A classificação de Lead e Compra é gravada na Central.',
    access: 'Todos',
    keywords: ['ga4', 'analytics', 'utm', 'canais', 'origem', 'mídia', 'leads', 'ecommerce', 'funil', 'landing page', 'eventos', 'rastreamento', 'produtos'],
  },

  // ------------------------------------------------------------------ Nova postagem
  {
    slug: 'nova-postagem',
    route: '/social/nova-postagem',
    title: 'Nova postagem',
    module: 'Social Media',
    summary: 'Publica ou agenda feed, reels e stories no Instagram e feed no Facebook dos clientes, direto da Central.',
    whenToUse: [
      'Para publicar na hora um post, reel ou story de um cliente.',
      'Para programar um conteúdo para outro dia e horário.',
      'Para postar o mesmo conteúdo em várias contas do mesmo cliente.',
      'Para acompanhar se uma publicação saiu, falhou ou está na fila.',
    ],
    steps: [
      {
        title: 'Escolha o cliente',
        text: 'A tela começa só com este campo. O resto do formulário aparece depois da escolha. Só aparecem clientes com Facebook ou Instagram vinculado.',
        mark: { role: 'combobox', nth: 0 },
      },
      {
        title: 'Marque as contas e as redes',
        text: 'Se o cliente tiver mais de uma conta, aparece "Contas (pode marcar mais de uma)". Em "Postar em (pode marcar os dois)", marque Instagram, Facebook ou ambos. Pelo menos um fica sempre marcado.',
      },
      {
        title: 'Escolha o tipo',
        text: 'Clique em "Criar post", "Criar reel" ou "Criar story". O Facebook só publica feed. Reel precisa de vídeo.',
      },
      {
        title: 'Escreva a legenda',
        text: 'Até 2.200 caracteres. O contador fica embaixo do campo. Em stories, a legenda é opcional.',
      },
      {
        title: 'Envie a imagem ou o vídeo',
        text: 'Clique em "Enviar imagem ou vídeo". É um arquivo por postagem. O texto abaixo do botão mostra o limite para a combinação escolhida.',
      },
      {
        title: 'Escolha a capa do vídeo',
        text: 'Em vídeos de feed ou reel aparece "Capa do vídeo". Arraste a barra e clique em "Usar este momento", ou clique em "Enviar imagem". Sem capa, a rede escolhe sozinha.',
      },
      {
        title: 'Confira a prévia',
        text: 'À direita, veja como fica em "Mobile" e "Desktop". Se marcou as duas redes ou várias contas, alterne entre elas na prévia.',
      },
      {
        title: 'Publique ou agende',
        text: 'Clique em "Publicar" para enviar agora. Para deixar para depois, marque "Programar para mais tarde", escolha data e hora no futuro e clique em "Agendar".',
      },
      {
        title: 'Acompanhe o resultado',
        text: 'A lista "Publicações recentes" traz as 40 últimas e se atualiza sozinha a cada 15 segundos. Ali você vê o link, cancela o que está na fila ou exclui o que já saiu.',
        mark: { role: 'heading', name: 'Publicações recentes' },
      },
    ],
    glossary: [
      { term: 'Imagem', meaning: 'JPEG ou PNG. Até 8 MB só no Instagram. Até 4 MB quando o Facebook está marcado.' },
      { term: 'Vídeo', meaning: 'MP4 (arquivos .MOV também são aceitos). Até 100 MB em stories, até 300 MB em feed ou reel com Instagram e até 380 MB só no Facebook.' },
      { term: 'Capa do vídeo', meaning: 'Só em vídeo de feed ou reel; stories não têm capa. Pode ser um momento do vídeo ou uma imagem JPEG, PNG ou WebP. Para reel, o ideal é 1080 × 1920.' },
      { term: 'Conta com (2 contas), (3 contas)...', meaning: 'Número de contas vinculadas àquele cliente.' },
      { term: 'Na fila (relógio âmbar)', meaning: 'A postagem foi pedida e ainda não começou a sair. Ainda dá para cancelar.' },
      { term: 'Data e hora (calendário azul)', meaning: 'Postagem agendada para aquele momento. Ainda dá para cancelar.' },
      { term: 'Publicando… (relógio âmbar)', meaning: 'O envio para a rede está em andamento.' },
      { term: 'Publicado (verde)', meaning: 'Já está na rede. "Ver publicação" abre o link.' },
      { term: 'Falhou (vermelho)', meaning: 'Não saiu. O motivo aparece em vermelho no cartão.' },
      { term: 'Publicado, mas a capa não foi aceita', meaning: 'Aviso âmbar: o vídeo saiu, mas sem a capa escolhida.' },
      { term: 'Excluindo… / Excluída', meaning: 'Pedido de exclusão em andamento, ou já concluído na rede.' },
      { term: 'Cancelar', meaning: 'Tira da fila uma postagem que ainda não saiu.' },
      { term: 'Excluir publicação', meaning: 'Apaga de verdade a publicação no Instagram ou Facebook. Não tem volta.' },
    ],
    tips: [
      'Escolha as redes e o tipo antes de enviar o arquivo. O limite de tamanho é conferido no envio e de novo quando você muda a rede ou o tipo.',
      'Ao trocar de cliente, a mídia e a legenda são limpas.',
      'Com Instagram e Facebook marcados em reel ou story, a publicação sai só no Instagram.',
      'Uma postagem em duas redes ou duas contas vira mais de um item na lista.',
    ],
    problems: [
      {
        question: 'O botão "Publicar" está apagado.',
        answer: 'Falta algo: mídia enviada, arquivo dentro do limite, vídeo no reel, Instagram marcado em reel ou story, ou data no futuro. Também fica apagado enquanto o arquivo ou a capa estão sendo enviados.',
      },
      {
        question: 'O cliente não aparece na lista.',
        answer: 'Ele ainda não tem Facebook ou Instagram vinculado na Central. Vincule a conta no cadastro do cliente ou peça ao responsável.',
      },
      {
        question: 'Apareceu "Esse formato aceita no máximo ... MB".',
        answer: 'O arquivo passou do limite da combinação escolhida. Reduza o arquivo ou mude a rede. Em imagens, o Facebook marcado baixa o limite para 4 MB.',
      },
      {
        question: 'Apareceu "Não foi possível enviar. Nada entrou na fila, pode tentar de novo."',
        answer: 'Pode clicar de novo. As contas e redes marcadas entram na fila todas juntas: ou todas, ou nenhuma. Assim, repetir não publica em dobro.',
      },
    ],
    shots: [
      {
        id: 'formulario',
        caption: 'O formulário depois de escolher o cliente.',
        actions: [
          { click: { role: 'combobox', nth: 0 } },
          { wait: 600 },
          { click: { css: '[data-slot="select-item"]', nth: 0 } },
          { wait: 700 },
        ],
        marks: [
          { label: 'Marque uma ou as duas redes', target: { css: 'main section button[aria-pressed]', nth: 0 } },
          { label: 'Escolha post, reel ou story', target: { css: '[role="radiogroup"]' } },
          { label: 'Legenda de até 2.200 caracteres', target: { placeholder: 'Legenda (opcional em stories)' } },
          { label: 'Envie o arquivo; o limite fica logo abaixo', target: { text: 'Enviar imagem ou vídeo' } },
          { label: 'Marque para agendar', target: { text: 'Programar para mais tarde' } },
          { label: 'Prévia em celular ou computador', target: { role: 'heading', name: 'Prévia' } },
          { label: 'Envia agora; só acende quando está tudo certo', target: { role: 'button', name: 'Publicar' } },
        ],
      },
      {
        id: 'agendar',
        caption: 'Com o agendamento ligado, o botão vira "Agendar".',
        actions: [
          { click: { role: 'combobox', nth: 0 } },
          { wait: 600 },
          { click: { css: '[data-slot="select-item"]', nth: 0 } },
          { wait: 700 },
          { click: { css: 'main section input[type="checkbox"]' } },
          { wait: 300 },
        ],
        marks: [
          { label: 'Data e hora; precisam estar no futuro', target: { css: 'main section input[type="datetime-local"]' } },
          { label: 'Coloca a postagem na fila para a data escolhida', target: { role: 'button', name: 'Agendar' } },
        ],
      },
      {
        id: 'reel',
        caption: 'Prévia vertical ao escolher reel.',
        actions: [
          { click: { role: 'combobox', nth: 0 } },
          { wait: 600 },
          { click: { css: '[data-slot="select-item"]', nth: 0 } },
          { wait: 700 },
          { click: { role: 'radio', name: 'Criar reel' } },
          { wait: 300 },
        ],
        marks: [
          { label: 'Tipo escolhido: precisa de um vídeo', target: { role: 'radio', name: 'Criar reel' } },
          { label: 'A prévia passa a ser vertical', target: { role: 'heading', name: 'Prévia' } },
        ],
      },
    ],
    related: ['planner', 'postagens-organicas', 'gmn-postagens', 'clientes'],
    dataSource:
      'A lista de clientes vem dos vínculos de Facebook e Instagram na Central. Cada postagem entra em uma fila que publica na rede; a tela avisa que a publicação imediata leva até 1 a 2 minutos. "Publicações recentes" se atualiza a cada 15 segundos.',
    access: 'Todos',
    keywords: ['postar', 'publicar', 'agendar', 'instagram', 'facebook', 'reels', 'stories', 'feed', 'capa', 'vídeo', 'legenda', 'limite de tamanho', 'excluir publicação'],
  },

  // ------------------------------------------------------------------ Planner
  {
    slug: 'planner',
    route: '/social/planner',
    title: 'Planner',
    module: 'Social Media',
    summary: 'Calendário com o conteúdo programado e publicado pela Central no Instagram e no Facebook dos clientes.',
    whenToUse: [
      'Para ver o que sai na semana ou no mês.',
      'Para conferir a prévia e o horário de uma postagem agendada.',
      'Para cancelar um agendamento ou excluir uma publicação.',
    ],
    steps: [
      {
        title: 'Escolha semana ou mês',
        text: 'Clique em "Semana" ou "Mês". A semana começa no domingo.',
        mark: { role: 'button', name: 'Semana' },
      },
      {
        title: 'Navegue pelas datas',
        text: 'Use as setas para voltar ou avançar. "Hoje" traz você para a data atual.',
        mark: { role: 'button', name: 'Hoje' },
      },
      {
        title: 'Filtre por cliente',
        text: 'Escolha um cliente ou deixe em "Todos os clientes".',
        mark: { role: 'combobox', nth: 0 },
      },
      {
        title: 'Clique em um conteúdo',
        text: 'A prévia abre à direita, com cliente, rede, tipo, quem pediu e o horário.',
        mark: { text: 'Selecione um conteúdo no calendário para ver a prévia.' },
      },
      {
        title: 'Cancele ou exclua',
        text: 'Se ainda não saiu, aparece "Cancelar". Se já foi publicada, aparece "Excluir publicação", que apaga de verdade na rede. Os dois pedem confirmação.',
      },
      {
        title: 'Crie um conteúdo novo',
        text: 'Clique em "Nova postagem", no topo da tela.',
        mark: { css: 'header a[href="/social/nova-postagem"]' },
      },
    ],
    glossary: [
      { term: 'Horário no cartão', meaning: 'Hora agendada. Se não houve agendamento, é a hora da publicação ou do pedido.' },
      { term: 'Calendário azul', meaning: 'Agendada para o futuro.' },
      { term: 'Relógio âmbar', meaning: 'Na fila ou sendo publicada.' },
      { term: 'Círculo verde', meaning: 'Publicada.' },
      { term: 'X vermelho', meaning: 'Falhou. Clique no conteúdo para ler o motivo.' },
      { term: 'Publicado, mas a capa não foi aceita', meaning: 'Aviso âmbar na prévia: o vídeo saiu, mas sem a capa escolhida.' },
      { term: 'Lixeira âmbar', meaning: 'Exclusão em andamento.' },
      { term: 'Lixeira cinza', meaning: 'Já excluída da rede.' },
      { term: 'Dia destacado', meaning: 'É o dia de hoje.' },
      { term: '+1, +2... (visão de mês)', meaning: 'No mês, cada dia mostra até 3 miniaturas. O número indica quantas ficaram de fora; clique nele para mostrar todas.' },
      { term: 'Fundo cinza (visão de mês)', meaning: 'Dia de outro mês.' },
      { term: 'Programado para...', meaning: 'Data e hora em que a postagem agendada vai sair.' },
    ],
    tips: [
      'O calendário se atualiza sozinho a cada 30 segundos.',
      'No mês, passe o mouse na miniatura para ver o cliente e o horário.',
      'O Planner não edita postagens. Para mudar algo agendado, cancele e crie de novo em "Nova postagem".',
    ],
    problems: [
      {
        question: 'Não vejo uma postagem que o cliente fez pelo celular.',
        answer: 'O Planner mostra só o que foi feito pela Central. Para ver o que já saiu no Instagram, use "Postagens Orgânicas".',
      },
      {
        question: 'Como vejo as postagens do "+2" na visão de mês?',
        answer: 'Clique no "+2": o dia abre e mostra todas as miniaturas. Clique em "−" para fechar.',
      },
      {
        question: 'Uma postagem está com X vermelho.',
        answer: 'Clique nela e leia o motivo em vermelho. Corrija o que for preciso e publique de novo em "Nova postagem".',
      },
    ],
    shots: [
      {
        id: 'mes',
        caption: 'Visão de mês.',
        actions: [{ click: { role: 'button', name: 'Mês' } }, { wait: 1000 }],
        marks: [
          { label: 'Visão escolhida', target: { role: 'button', name: 'Mês' } },
          { label: 'Volta um mês', target: { css: 'main button[aria-label="Período anterior"]' } },
          { label: 'Avança um mês', target: { css: 'main button[aria-label="Próximo período"]' } },
        ],
      },
      {
        id: 'previa',
        caption: 'Prévia de um conteúdo selecionado.',
        actions: [{ click: { css: 'main section .grid button', nth: 0 } }, { wait: 700 }],
        marks: [{ label: 'Prévia em celular ou computador', target: { role: 'heading', name: 'Prévia' } }],
      },
    ],
    related: ['nova-postagem', 'postagens-organicas', 'gmn-postagens'],
    dataSource: 'Postagens feitas ou agendadas pela tela "Nova postagem". O calendário busca os dados de novo a cada 30 segundos.',
    access: 'Todos',
    keywords: ['planner', 'calendário', 'agendamento', 'semana', 'mês', 'cancelar postagem', 'excluir postagem', 'programado'],
  },

  // ------------------------------------------------------------------ Postagens Orgânicas
  {
    slug: 'postagens-organicas',
    route: '/programacao-conteudo',
    title: 'Postagens Orgânicas',
    module: 'Social Media',
    summary: 'Mostra o que já foi publicado no Instagram dos clientes para você marcar se foi a equipe ou o cliente que postou.',
    whenToUse: [
      'Para revisar o que saiu no Instagram dos clientes nos últimos dias.',
      'Para separar o que foi feito pela equipe do que o cliente postou sozinho.',
      'Para ver quantas postagens cada funcionário fez pela Central.',
    ],
    steps: [
      {
        title: 'Veja a produção por funcionário',
        text: 'O primeiro quadro conta as postagens feitas pela tela "Nova postagem", por funcionário e cliente. Ele não depende dos filtros abaixo.',
        mark: { text: 'Publicado pelo sistema (por funcionário)' },
      },
      {
        title: 'Leia o resumo',
        text: 'Os quatro cartões contam tudo o que saiu no período. Eles mudam com as datas, mas não com os outros filtros.',
        mark: { text: 'Feito pela equipe' },
      },
      {
        title: 'Escolha as datas',
        text: 'A tela abre com os últimos 14 dias até hoje. Mude o início e o fim como quiser.',
        mark: { css: 'main input[type="date"]', nth: 0 },
      },
      {
        title: 'Filtre por conta',
        text: 'Escolha uma conta do Instagram ou deixe em "Todas as contas".',
        mark: { role: 'combobox', nth: 0 },
      },
      {
        title: 'Filtre por tipo',
        text: 'Escolha Feed, Reels, Stories ou "Todos os tipos".',
        mark: { role: 'combobox', nth: 1 },
      },
      {
        title: 'Filtre por quem publicou',
        text: 'A tela abre em "Não revisadas". Mude para "Da equipe", "Do cliente" ou "Todas".',
        mark: { role: 'combobox', nth: 2 },
      },
      {
        title: 'Marque quem publicou',
        text: 'Na coluna "Quem publicou?", clique em "Equipe" ou "Cliente". A marcação é gravada na hora.',
        mark: { role: 'columnheader', name: 'Quem publicou?' },
      },
    ],
    glossary: [
      { term: 'Funcionário e Cliente', meaning: 'Quem pediu a postagem pela Central e para qual cliente.' },
      { term: 'Postagens', meaning: 'Total de postagens pedidas pela Central.' },
      { term: 'Publicadas', meaning: 'Quantas dessas foram concluídas.' },
      { term: 'Última', meaning: 'Data e hora da postagem mais recente.' },
      { term: 'No período', meaning: 'Total de publicações encontradas entre as datas escolhidas.' },
      { term: 'Feito pela equipe (verde)', meaning: 'Publicações marcadas como da equipe.' },
      { term: 'Feito pelo cliente (azul)', meaning: 'Publicações marcadas como do cliente.' },
      { term: 'Não revisado (âmbar)', meaning: 'Publicações que ninguém marcou ainda.' },
      { term: 'Publicação', meaning: 'Miniatura e link "Ver no Instagram". O traço (—) quer dizer que não há link nem imagem.' },
      { term: 'Conta, Tipo e Data', meaning: 'Conta do Instagram, formato (Feed, Reels ou Stories) e quando saiu.' },
      { term: 'Interações', meaning: 'Total de interações da publicação.' },
      { term: 'Quem publicou?', meaning: '"Equipe" fica verde quando marcado; "Cliente" fica azul. Sem cor quer dizer não revisado.' },
    ],
    tips: [
      'Com o filtro "Não revisadas", a linha sai da lista assim que você marca. Isso ajuda a zerar a fila.',
      'Errou? Mude o filtro para "Todas" e clique no outro botão. Não dá para voltar para "não revisado".',
      'Esta tela não publica nada. Para postar, use "Nova postagem".',
    ],
    problems: [
      {
        question: 'Aparece "Nada por aqui nesse período/filtro."',
        answer: 'A tela abre em "Não revisadas". Se tudo já foi revisado, mude o filtro para "Todas" ou aumente as datas.',
      },
      {
        question: 'O total do cartão é maior que o número de linhas.',
        answer: 'É normal. Os cartões contam todo o período, e a tabela respeita os filtros de conta, tipo e quem publicou.',
      },
      {
        question: 'O quadro por funcionário está vazio.',
        answer: 'Ele só conta o que foi feito pela tela "Nova postagem". Postagens feitas pelo Meta Business Suite ou pelo celular não entram.',
      },
    ],
    shots: [
      {
        id: 'filtro-revisao',
        caption: 'O filtro de quem publicou.',
        actions: [{ click: { role: 'combobox', nth: 2 } }, { wait: 500 }],
        marks: [
          { label: 'O que falta revisar (abre assim)', target: { css: '[data-slot="select-item"]', nth: 0 } },
          { label: 'Tudo, revisado ou não', target: { css: '[data-slot="select-item"]', nth: 3 } },
        ],
      },
      {
        id: 'lista',
        caption: 'A lista de publicações e a marcação de autoria.',
        actions: [{ scroll: { role: 'columnheader', name: 'Quem publicou?' } }, { wait: 400 }],
        marks: [
          { label: 'Abre a publicação no Instagram', target: { role: 'columnheader', name: 'Publicação' } },
          { label: 'Total de interações da publicação', target: { role: 'columnheader', name: 'Interações' } },
          { label: 'Clique em Equipe ou Cliente', target: { role: 'columnheader', name: 'Quem publicou?' } },
        ],
      },
    ],
    related: ['nova-postagem', 'planner', 'relatorios', 'clientes'],
    dataSource:
      'Publicações e stories do Instagram já sincronizados para a Central. O quadro por funcionário usa as postagens feitas pela "Nova postagem". A tela não informa o intervalo de sincronização.',
    access: 'Todos',
    keywords: ['postagens orgânicas', 'instagram', 'equipe', 'cliente', 'revisar', 'produção', 'funcionário', 'programação de conteúdo'],
  },
]
