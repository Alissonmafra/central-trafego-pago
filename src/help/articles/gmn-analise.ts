import type { HelpArticle } from '../types'

const MODULE = 'Google Meu Negócio' as const

// Botão de coleta dos concorrentes: o texto muda conforme o estado, o ícone não.
const REFRESH_BUTTON_CSS = 'main button:has(svg.lucide-refresh-cw)'
// Seletor de local (pílula no topo): o texto é o nome do perfil escolhido.
const PILL_CSS = 'main button.rounded-full[aria-expanded]'

export const articles: HelpArticle[] = [
  // ------------------------------------------------------------------ /gbp
  {
    slug: 'gmn-localizacoes',
    route: '/gbp',
    title: 'Localizações do Google Meu Negócio',
    module: MODULE,
    summary: 'Lista todos os perfis do Google que a agência gerencia, com saúde, nota e avaliações sem resposta.',
    whenToUse: [
      'Para ver de uma vez quais perfis precisam de atenção.',
      'Para achar avaliações sem resposta, principalmente as negativas.',
      'Para abrir a ficha completa de um perfil.',
      'Para tirar da lista um perfil que a agência não gerencia mais.',
    ],
    steps: [
      {
        title: 'Procure o perfil',
        text: 'Digite parte do nome em "Buscar localização...". A lista filtra enquanto você digita.',
        mark: { placeholder: 'Buscar localização...' },
      },
      {
        title: 'Confira quantos perfis aparecem',
        text: 'O contador à direita mostra o total de localizações da lista. Ele muda quando você usa a busca.',
        mark: { text: 'localização(ões)' },
      },
      {
        title: 'Olhe a saúde do perfil',
        text: 'A etiqueta colorida mostra o quanto o perfil está completo. Vermelho e amarelo pedem ação.',
        mark: { role: 'columnheader', name: 'Saúde do perfil' },
      },
      {
        title: 'Veja o que está sem resposta',
        text: 'A coluna mostra quantas avaliações ainda não foram respondidas. Número vermelho quer dizer que há avaliação negativa sem resposta.',
        mark: { role: 'columnheader', name: 'Sem resposta' },
      },
      {
        title: 'Confira a data dos dados',
        text: 'Esta coluna diz há quanto tempo o perfil foi sincronizado com o Google.',
        mark: { role: 'columnheader', name: 'Última sincronização' },
      },
      {
        title: 'Abra um perfil',
        text: 'Clique em qualquer lugar da linha. Você vai para a ficha da localização.',
        mark: { css: 'main tbody tr td', nth: 0 },
      },
      {
        title: 'Tire um perfil da lista, se precisar',
        text: 'Clique em "Tirar da lista" e confirme. O perfil continua existindo no Google e pode ser reativado.',
        mark: { role: 'button', name: 'Tirar da lista', nth: 0 },
      },
      {
        title: 'Traga um perfil de volta',
        text: 'Clique em "Mostrar removidas" e depois em "Reativar" ao lado do nome.',
        mark: { role: 'button', name: 'Mostrar removidas' },
      },
    ],
    glossary: [
      { term: 'Saúde do perfil', meaning: 'Porcentagem de itens do perfil em ordem. Verde: 90% ou mais. Amarelo: de 60% a 89%. Vermelho: abaixo de 60%.' },
      { term: 'Nota média', meaning: 'Média das estrelas das avaliações. Traço quer dizer que não há avaliações.' },
      { term: 'Avaliações', meaning: 'Total de avaliações do perfil.' },
      { term: 'Sem resposta', meaning: 'Avaliações que ainda não têm resposta do negócio. Fica vermelho quando alguma delas é negativa.' },
      { term: 'Taxa de resposta', meaning: 'Porcentagem das avaliações que já foram respondidas.' },
      { term: 'Última sincronização', meaning: 'Última vez que a Central buscou os dados desse perfil no Google. "nunca" quer dizer que ainda não buscou.' },
    ],
    tips: [
      'Comece pelos números vermelhos da coluna "Sem resposta".',
      'A porcentagem desta lista e a nota da "Análise completa" usam contas diferentes. É normal que os números não sejam iguais.',
    ],
    problems: [
      { question: 'Aparece "Nenhuma localização encontrada."', answer: 'Apague o texto da busca. Se continuar, não há perfil gerenciado e ativo para mostrar.' },
      { question: 'Um cliente não está na lista. Por quê?', answer: 'A lista só mostra perfis ativos e marcados como gerenciados. Perfis analisados só com dados públicos ficam em "Pré-análise de perfil".' },
      { question: 'Tirei um perfil da lista sem querer. E agora?', answer: 'O perfil não foi apagado do Google. Clique em "Mostrar removidas" e depois em "Reativar".' },
    ],
    related: ['gmn-localizacao', 'gmn-analise-completa', 'gmn-pendencias', 'gmn-avaliacoes', 'gmn-gestao-locais'],
    dataSource: 'Dados sincronizados do Google Meu Negócio uma vez por dia, pela manhã. A coluna "Última sincronização" mostra a data de cada perfil.',
    access: 'Todos',
    keywords: ['gmn', 'gbp', 'perfil', 'localização', 'saúde', 'sem resposta', 'lista', 'google meu negócio'],
  },

  // ------------------------------------------------------------------ /gbp/:id
  {
    slug: 'gmn-localizacao',
    route: '/gbp/:id',
    title: 'Ficha da localização',
    module: MODULE,
    summary: 'Reúne em abas tudo sobre um perfil: análise, avaliações, insights, palavras-chave, evolução, postagens e edição.',
    whenToUse: [
      'Para entender o que falta melhorar em um perfil específico.',
      'Para responder uma avaliação ou publicar uma postagem desse perfil.',
      'Para corrigir descrição, site ou telefone.',
      'Para salvar uma análise no histórico e abrir o relatório do cliente.',
    ],
    steps: [
      {
        title: 'Confira o resumo do perfil',
        text: 'O quadro do topo mostra categoria, última sincronização, saúde do perfil, nota e total de avaliações.',
        mark: { text: 'Última sincronização:' },
      },
      {
        title: 'Aba "Análise do perfil"',
        text: 'Mostra a pontuação geral e um cartão por critério. Os mais fracos vêm primeiro. Leia "Como melhorar" em cada um.',
        mark: { role: 'tab', name: 'Análise do perfil' },
      },
      {
        title: 'Aba "Avaliações"',
        text: 'Filtre por "Sem resposta" ou "Notas 1 e 2". Escreva a resposta e clique em "Publicar resposta". A Central pede confirmação antes de enviar.',
        mark: { role: 'tab', name: 'Avaliações' },
      },
      {
        title: 'Abas "Insights" e "Palavras-chave"',
        text: 'Em "Insights", escolha o período e veja visualizações, ligações, rotas e cliques. Em "Palavras-chave", veja os termos que fizeram o perfil aparecer no Google.',
        mark: { role: 'tab', name: 'Insights' },
      },
      {
        title: 'Aba "Evolução"',
        text: 'Compare os meses do último ano: visualizações, ligações, rotas, cliques no site e nota média.',
        mark: { role: 'tab', name: 'Evolução' },
      },
      {
        title: 'Aba "Postagens"',
        text: 'Escreva o texto, envie uma imagem e clique em "Publicar no Google". A IA pode ajudar com texto, ideias e arte.',
        mark: { role: 'tab', name: 'Postagens' },
      },
      {
        title: 'Aba "Atualizar perfil"',
        text: 'Altere descrição, site ou telefone e clique em "Atualizar no Google". Só os campos alterados são enviados.',
        mark: { role: 'tab', name: 'Atualizar perfil' },
      },
      {
        title: 'Aba "Ferramentas"',
        text: 'Clique em "Salvar análise agora" para guardar uma foto do momento. Aqui também fica o link "Abrir relatório de…".',
        mark: { role: 'tab', name: 'Ferramentas' },
      },
      {
        title: 'Volte para a lista',
        text: 'Use "Voltar para Google Meu Negócio".',
        mark: { role: 'button', name: 'Voltar para Google Meu Negócio' },
      },
    ],
    glossary: [
      { term: 'Pontuação geral', meaning: 'Média dos critérios do perfil. Itens sem dado contam como 50%. Vermelho: abaixo de 60. Amarelo: de 60 a 79. Verde: 80 ou mais.' },
      { term: 'Fraco / Razoável / Bom', meaning: 'Situação de cada critério. Fraco (vermelho) tem maior impacto. Razoável (amarelo) pode melhorar. Bom (verde) está em ordem.' },
      { term: 'Não disponível', meaning: 'O Google não informa esse dado para a Central. Na contagem, entra junto com "Razoável".' },
      { term: 'Alterações no perfil ainda não reconhecidas', meaning: 'Mudanças detectadas no perfil. "Feita por terceiro/Google" é externa. "Feita pela gestão" saiu da equipe. Clique em "Reconhecer" depois de conferir.' },
      { term: 'Visualizações (total)', meaning: 'Soma das vezes que o perfil apareceu na Pesquisa Google e no Google Maps.' },
      { term: 'Rotas pedidas', meaning: 'Quantas vezes alguém pediu o caminho até o negócio.' },
      { term: 'menos de 15', meaning: 'Palavra-chave com tão poucas impressões que o Google não informa o número exato.' },
      { term: 'Na fila / Enviando… / Publicado / Erro', meaning: 'Situação de cada resposta, postagem ou edição enviada ao Google.' },
    ],
    tips: [
      'Salve uma análise todo mês. O relatório só compara evolução com pelo menos duas análises salvas.',
      'A postagem entra na fila e é enviada em até 1 minuto.',
      'Edições no perfil podem levar algumas horas para aparecer no Maps.',
    ],
    problems: [
      { question: 'Aparece "Localização não encontrada."', answer: 'O endereço aponta para um perfil que não existe. Volte para a lista e abra de novo.' },
      { question: 'A aba "Palavras-chave" está vazia.', answer: 'O Google publica o mês fechado com alguns dias de atraso. Espere e tente de novo.' },
      { question: 'A resposta ou postagem ficou com "Erro".', answer: 'Leia o motivo ao lado do erro no "Histórico de ações" ou abaixo da avaliação. Corrija e envie outra vez.' },
      { question: 'O botão "Publicar no Google" está apagado.', answer: 'Escreva o texto (até 1.500 caracteres). Se você preencheu o botão da postagem, o link precisa começar com http.' },
    ],
    shots: [
      {
        id: 'avaliacoes',
        caption: 'Aba "Avaliações", com resumo e filtro.',
        actions: [{ click: { role: 'tab', name: 'Avaliações' } }, { wait: 500 }],
        marks: [
          { label: 'Resumo das avaliações', target: { text: 'Taxa de resposta' } },
          { label: 'Filtro: todas, sem resposta ou notas 1 e 2', target: { css: 'main [role="tabpanel"] [role="combobox"]' } },
        ],
      },
      {
        id: 'postagens',
        caption: 'Aba "Postagens", para criar e acompanhar postagens.',
        actions: [{ click: { role: 'tab', name: 'Postagens' } }, { wait: 500 }],
        marks: [
          { label: 'Pedir uma arte para a IA', target: { role: 'button', name: 'Gerar arte' } },
          { label: 'Pedir um texto para a IA', target: { role: 'button', name: 'Criar texto com IA' } },
          { label: 'Texto da postagem', target: { placeholder: 'Texto da postagem (até 1.500 caracteres)' } },
          { label: 'Publicar (pede confirmação)', target: { role: 'button', name: 'Publicar no Google' } },
        ],
      },
      {
        id: 'perfil',
        caption: 'Aba "Atualizar perfil", para editar descrição, site e telefone.',
        actions: [{ click: { role: 'tab', name: 'Atualizar perfil' } }, { wait: 500 }],
        marks: [
          { label: 'Campos que você pode editar', target: { role: 'heading', name: 'Informações do perfil' } },
          { label: 'Enviar ao Google (pede confirmação)', target: { role: 'button', name: 'Atualizar no Google' } },
        ],
      },
      {
        id: 'ferramentas',
        caption: 'Aba "Ferramentas", com histórico de análises e relatório.',
        actions: [{ click: { role: 'tab', name: 'Ferramentas' } }, { wait: 500 }],
        marks: [
          { label: 'Guardar a situação de hoje', target: { role: 'button', name: 'Salvar análise agora' } },
          { label: 'Abrir o relatório do cliente', target: { role: 'link', name: 'Abrir relatório de' } },
          { label: 'Análises já salvas', target: { role: 'heading', name: 'Histórico de análises' } },
        ],
      },
    ],
    related: ['gmn-localizacoes', 'gmn-relatorio-local', 'gmn-analise-completa', 'gmn-avaliacoes', 'gmn-postagens', 'gmn-insights'],
    dataSource: 'Dados sincronizados do Google Meu Negócio uma vez por dia. A aba "Avaliações" carrega as últimas 500. A aba "Evolução" usa o último ano.',
    access: 'Todos',
    keywords: ['ficha', 'perfil', 'responder avaliação', 'postar', 'descrição', 'telefone', 'site', 'palavras-chave', 'insights'],
  },

  // ------------------------------------------------------------------ /gbp/:id/relatorio
  {
    slug: 'gmn-relatorio-local',
    route: '/gbp/:id/relatorio',
    title: 'Relatório da localização',
    module: MODULE,
    summary: 'Versão limpa, pronta para imprimir ou salvar em PDF, com a situação de um perfil.',
    whenToUse: [
      'Para entregar ao cliente um resumo do perfil em PDF.',
      'Para mostrar a evolução desde a análise anterior.',
      'Para levar os números dos últimos 30 dias a uma reunião.',
    ],
    steps: [
      {
        title: 'Chegue ao relatório',
        text: 'Abra a ficha da localização, vá na aba "Ferramentas" e clique em "Abrir relatório de…".',
      },
      {
        title: 'Confira o topo',
        text: 'Os quatro quadros mostram saúde do perfil, nota média, avaliações e avaliações sem resposta.',
        mark: { text: 'Nota média' },
      },
      {
        title: 'Leia o desempenho',
        text: 'São as somas dos últimos 30 dias: visualizações, ligações, rotas, cliques no site e conversas.',
        mark: { role: 'heading', name: 'Desempenho nos últimos 30 dias' },
      },
      {
        title: 'Veja o que está certo e o que falta',
        text: 'O sinal verde indica item em ordem. O vermelho indica pendência, com a dica do que fazer.',
        mark: { role: 'heading', name: 'Saúde do perfil' },
      },
      {
        title: 'Veja as palavras mais buscadas',
        text: 'Mostra até 15 palavras do último mês disponível.',
        mark: { role: 'heading', name: 'Palavras-chave mais buscadas' },
      },
      {
        title: 'Compare com a análise anterior',
        text: 'Compara as duas últimas análises salvas. A seta mostra se subiu ou desceu.',
        mark: { role: 'heading', name: 'Evolução desde a última análise' },
      },
      {
        title: 'Imprima ou salve em PDF',
        text: 'Clique em "Imprimir / salvar PDF". Na janela do navegador, escolha salvar como PDF.',
        mark: { role: 'button', name: 'Imprimir / salvar PDF' },
      },
    ],
    glossary: [
      { term: '✔ e ✘', meaning: 'Verde com ✔: item em ordem. Vermelho com ✘: item pendente.' },
      { term: '↑, ↓ e =', meaning: 'O número subiu, desceu ou ficou igual em relação à análise anterior.' },
      { term: 'Rotas pedidas', meaning: 'Pedidos de caminho até o negócio no Google.' },
      { term: 'Impressões', meaning: 'Vezes que o perfil apareceu para aquela palavra-chave.' },
    ],
    tips: [
      'Salve uma análise na aba "Ferramentas" antes de gerar o relatório do mês.',
      'Os botões do topo não saem no PDF.',
    ],
    problems: [
      { question: 'A parte de evolução pede para salvar análises.', answer: 'É preciso ter pelo menos duas análises salvas na aba "Ferramentas" da localização.' },
      { question: 'Aparece "Sem dados de palavras-chave ainda."', answer: 'O Google ainda não publicou as palavras desse perfil. O mês fechado sai com alguns dias de atraso.' },
      { question: 'Posso mandar o endereço desta página para o cliente?', answer: 'Não. Ela exige login. Envie o PDF, ou gere um link público em "Análise completa", menu "Ações", opção "Compartilhar".' },
    ],
    related: ['gmn-localizacao', 'gmn-analise-completa', 'gmn-publico-saude', 'gmn-relatorio-avancado'],
    dataSource: 'Dados já sincronizados do Google Meu Negócio. Desempenho: últimos 30 dias. Evolução: as duas últimas análises salvas.',
    access: 'Todos',
    keywords: ['pdf', 'imprimir', 'relatório', 'cliente', 'evolução'],
  },

  // ------------------------------------------------------------------ /gbp-check
  {
    slug: 'gmn-analise-completa',
    route: '/gbp-check',
    title: 'Análise completa (GBP Check)',
    module: MODULE,
    summary: 'Dá uma nota de 0 a 100 ao perfil e mostra, critério por critério, o que corrigir.',
    whenToUse: [
      'Para fazer o diagnóstico de um cliente novo.',
      'Para conferir se as melhorias feitas aumentaram a nota.',
      'Para gerar PDF ou link do diagnóstico para o cliente.',
      'Para abrir o relatório de um perfil externo feito na pré-análise.',
    ],
    steps: [
      {
        title: 'Escolha o perfil',
        text: 'Clique na caixa com o nome do perfil. Filtre por "Tudo", "Clientes" ou "Externos" e pesquise pelo nome.',
        mark: { css: PILL_CSS, nth: 0 },
      },
      {
        title: 'Analise de novo',
        text: 'Clique em "Analisar agora". A Central busca o perfil atualizado no Google e recalcula a nota. O botão mostra "Analisando…" até terminar.',
        mark: { role: 'button', name: 'Analisar agora', nth: 0 },
      },
      {
        title: 'Veja a nota',
        text: 'O velocímetro mostra a pontuação geral e a faixa: Fraco, Razoável ou Bom.',
        mark: { role: 'heading', name: 'Pontuação geral' },
      },
      {
        title: 'Veja quantos critérios estão em cada faixa',
        text: 'Comece pelos fracos. Depois vá para os razoáveis.',
        mark: { role: 'heading', name: 'Pontuação detalhada' },
      },
      {
        title: 'Abra o menu "Ações"',
        text: 'Ali ficam PDF, simulador, compartilhamento, proteção do perfil, opções e a exclusão da análise.',
        mark: { role: 'button', name: 'Ações' },
      },
      {
        title: 'Abra cada critério',
        text: 'Clique na linha para ver por que importa, a situação atual e a "Ação sugerida".',
        mark: { role: 'heading', name: 'Critérios' },
      },
      {
        title: 'Acompanhe a evolução',
        text: 'O gráfico mostra a nota das análises anteriores. Arraste os controles para escolher o período.',
        mark: { role: 'heading', name: 'Evolução da nota' },
      },
      {
        title: 'Calcule a meta de avaliações',
        text: 'Digite a nota desejada em "Meta de nota". A Central diz quantas avaliações de 5 estrelas faltam.',
        mark: { role: 'heading', name: 'Quantas avaliações faltam?' },
      },
      {
        title: 'Melhore a descrição',
        text: 'Use "Sugerir ou melhorar descrição". A IA sugere um texto e ele só é publicado depois da sua confirmação.',
        mark: { role: 'button', name: 'Sugerir ou melhorar descrição' },
      },
    ],
    glossary: [
      { term: 'Fraco', meaning: 'Nota abaixo de 60. Cor vermelha.' },
      { term: 'Razoável', meaning: 'Nota de 60 a 79. Cor amarela.' },
      { term: 'Bom', meaning: 'Nota 80 ou mais. Cor verde.' },
      { term: 'Alerta de nota', meaning: 'Aviso verde ou vermelho quando a nota mudou em relação à análise anterior.' },
      { term: 'Sem dado público (fora da nota)', meaning: 'Só em perfis externos: o dado não é público e não entra na média.' },
      { term: 'Recalcular com a regra atual', meaning: 'Refaz a nota com os dados já coletados, sem buscar de novo no Google.' },
      { term: 'Embaçar itens incompletos', meaning: 'Deixa borrados os critérios que não estão bons. A escolha fica salva para o seu usuário.' },
      { term: 'Proteção do perfil', meaning: 'Liga o acompanhamento de nome, endereço, telefone, categoria principal, horário e website.' },
      { term: 'Número mágico', meaning: 'No simulador: quantas avaliações 5 estrelas são necessárias para chegar à meta.' },
    ],
    tips: [
      'Depois de corrigir algo no Google, clique em "Analisar agora" para a melhoria entrar na nota.',
      'Use "Expandir tudo" no menu "Ações" antes de "Baixar PDF para impressão".',
      'Em "Opções de localização", você pode ligar a reanálise automática do perfil.',
      'A estrela de favorito do seletor fica salva só no seu navegador.',
    ],
    problems: [
      { question: 'Aparece "Este perfil ainda não foi analisado."', answer: 'Clique em "Analisar agora" e espere terminar.' },
      { question: 'A análise demora.', answer: 'Ela espera a atualização do Google. Se a atualização travar por mais de 4 minutos, a análise segue com os dados já salvos.' },
      { question: 'Não vejo "Analisar agora", e sim "Atualizar dados (tem custo)".', answer: 'O perfil escolhido é externo. Essa atualização usa uma consulta paga. Clique só quando precisar de dado novo.' },
      { question: 'Apaguei uma análise. Dá para recuperar?', answer: 'Não. A exclusão não pode ser desfeita. Faça uma nova análise.' },
    ],
    shots: [
      {
        id: 'seletor',
        caption: 'Seletor de perfil aberto.',
        actions: [{ click: { css: PILL_CSS, nth: 0 } }, { wait: 600 }],
        marks: [
          { label: 'Filtrar clientes ou perfis externos', target: { role: 'button', name: 'Externos' } },
          { label: 'Pesquisar pelo nome', target: { label: 'Pesquisar seus locais' } },
        ],
      },
      {
        id: 'acoes',
        caption: 'Menu "Ações" aberto.',
        actions: [{ click: { role: 'button', name: 'Ações' } }, { wait: 400 }],
        marks: [
          { label: 'PDF só das avaliações', target: { text: 'Baixar PDF de avaliações' } },
          { label: 'Simular a nota', target: { text: 'Simulador de avaliações' } },
          { label: 'Gerar link para o cliente', target: { text: 'Compartilhar' } },
          { label: 'Apagar (não dá para desfazer)', target: { text: 'Apagar análise' } },
        ],
      },
      {
        id: 'compartilhar',
        caption: 'Janela de compartilhamento, com os links já criados.',
        actions: [{ click: { role: 'button', name: 'Ações' } }, { wait: 400 }, { click: { text: 'Compartilhar' } }, { wait: 600 }],
        marks: [
          { label: 'Cria e copia um link válido por 30 dias', target: { role: 'button', name: 'Gerar novo link' } },
          { label: 'Links criados: copie ou revogue aqui', target: { role: 'heading', name: 'Links compartilhados' } },
        ],
      },
      {
        id: 'opcoes',
        caption: 'Janela "Opções de localização".',
        actions: [{ click: { role: 'button', name: 'Ações' } }, { wait: 400 }, { click: { text: 'Opções de localização' } }, { wait: 600 }],
        marks: [
          { label: 'Refaz a análise quando a última tem mais de 7 dias', target: { role: 'checkbox', name: 'Atualizar análise de saúde automaticamente' } },
          { label: 'Inclui o perfil em Gestão de Locais', target: { role: 'checkbox', name: 'Mostrar em Gestão de Locais' } },
          { label: 'Postagens a partir do Instagram e meta mensal', target: { role: 'checkbox', name: 'Postar automaticamente do Instagram' } },
        ],
      },
    ],
    related: ['gmn-analise-manual', 'gmn-pendencias', 'gmn-publico-saude', 'gmn-evolucao', 'gmn-pre-analise', 'gmn-aprovar-postagens'],
    dataSource: 'Clientes: Google Meu Negócio, atualizado quando você clica em "Analisar agora". Perfis externos: dados públicos do Google, na data mostrada na tela.',
    access: 'Todos',
    keywords: ['diagnóstico', 'nota', 'score', 'critérios', 'gbp check', 'pdf', 'compartilhar', 'simulador', 'proteção'],
  },

  // ------------------------------------------------------------------ /gbp-check/manual
  {
    slug: 'gmn-analise-manual',
    route: '/gbp-check/manual',
    title: 'Análise manual',
    module: MODULE,
    summary: 'Checklist de oito itens que o Google não informa bem e que a equipe confere à mão.',
    whenToUse: [
      'Para completar o diagnóstico automático.',
      'Na entrada de um cliente novo, para conferir tour virtual, fotos 360°, chat e posição no mapa.',
      'Para registrar o que já foi conferido e quando.',
    ],
    steps: [
      {
        title: 'Escolha a origem',
        text: 'Deixe em "Meus perfis" para conferir um cliente.',
        mark: { role: 'radio', name: 'Meus perfis' },
      },
      {
        title: 'Escolha o perfil',
        text: 'Clique no campo e busque por nome, cidade ou telefone.',
        mark: { role: 'combobox', name: 'Buscar localização' },
      },
      {
        title: 'Abra um item',
        text: 'Clique na linha para ver por que o item importa.',
        mark: { role: 'button', name: 'Tour virtual' },
      },
      {
        title: 'Responda "Sim" ou "Não"',
        text: 'Confira no Google e clique na resposta. Ela é salva na hora.',
      },
      {
        title: 'Acompanhe o resultado',
        text: 'Os círculos mostram quantos itens estão verificados e quantos não estão.',
        mark: { role: 'heading', name: 'Pontuação detalhada' },
      },
      {
        title: 'Use o menu "Ações"',
        text: 'Você pode baixar o PDF, expandir tudo ou usar "Marcar tudo", que responde "Sim" em todos os itens de uma vez.',
        mark: { role: 'button', name: 'Ações' },
      },
    ],
    glossary: [
      { term: 'Verificado', meaning: 'Item respondido com "Sim". Anel e ícone verdes.' },
      { term: 'Não verificado', meaning: 'No contador: itens com "Não" somados aos sem resposta. No gráfico, só o "Não" fica vermelho.' },
      { term: 'Anel cinza tracejado', meaning: 'Item ainda sem resposta.' },
      { term: 'Conferido', meaning: 'Quando a resposta foi registrada. Aparece com o item aberto.' },
    ],
    tips: [
      'Os itens são: tour virtual, fotos 360°, chat, categoria principal, categorias adicionais, link de agendamento, atributos e posição do pin.',
      'Só use "Marcar tudo" depois de conferir tudo de verdade. Ele grava as oito respostas sem pedir confirmação.',
    ],
    problems: [
      { question: 'Aparece "Nenhuma localização gerenciada para conferir."', answer: 'Não há perfil gerenciado ativo. Confira a tela "Localizações".' },
      { question: 'Aparece "Não foi possível salvar a resposta."', answer: 'Clique de novo. Se repetir, atualize a página e confira sua conexão.' },
      { question: 'Em "Perfis externos" não há checklist.', answer: 'É o esperado. Perfis externos usam só dados públicos e não têm conferência manual.' },
    ],
    shots: [
      {
        id: 'item-aberto',
        caption: 'Um item aberto, com as respostas.',
        actions: [{ click: { role: 'button', name: 'Tour virtual' } }, { wait: 300 }],
        marks: [
          { label: 'Marca como verificado', target: { role: 'button', name: 'Sim' } },
          { label: 'Marca como não verificado', target: { role: 'button', name: 'Não' } },
        ],
      },
      {
        id: 'acoes',
        caption: 'Menu "Ações" aberto.',
        actions: [{ click: { role: 'button', name: 'Ações' } }, { wait: 400 }],
        marks: [
          { label: 'Abre a impressão do navegador', target: { text: 'Baixar PDF' } },
          { label: 'Abre todos os itens', target: { text: 'Expandir tudo' } },
          { label: 'Responde "Sim" em tudo, sem confirmar', target: { text: 'Marcar tudo' } },
        ],
      },
      {
        id: 'externos',
        caption: 'Opção "Perfis externos".',
        actions: [{ click: { role: 'radio', name: 'Perfis externos' } }, { wait: 500 }],
        marks: [
          { label: 'Nome do negócio e cidade', target: { role: 'textbox', name: 'Negócio para analisar' } },
          { label: 'Pede a busca dos dados públicos', target: { role: 'button', name: 'Analisar perfil externo' } },
        ],
      },
    ],
    related: ['gmn-analise-completa', 'gmn-pendencias', 'gmn-pre-analise', 'gmn-categorias'],
    dataSource: 'Respostas gravadas pela equipe na Central. O cartão do perfil usa os dados sincronizados do Google.',
    access: 'Todos',
    keywords: ['checklist', 'manual', 'conferir', 'tour virtual', 'fotos 360', 'chat', 'pin'],
  },

  // ------------------------------------------------------------------ /gbp/pendencias
  {
    slug: 'gmn-pendencias',
    route: '/gbp/pendencias',
    title: 'Pendências por cliente',
    module: MODULE,
    summary: 'Mostra, em uma tabela só, o que falta em cada perfil e quantas postagens o mês ainda pede.',
    whenToUse: [
      'No começo da semana, para dividir o trabalho da equipe.',
      'Para achar clientes com postagens atrasadas no mês.',
      'Para pedir à IA um plano de postagens para um cliente.',
    ],
    steps: [
      {
        title: 'Veja os totais',
        text: 'Os quadros somam pendências, postagens que faltam no mês e clientes com menos de 10 etiquetas.',
        mark: { text: 'Pendências somadas' },
      },
      {
        title: 'Confira as pendências de cada cliente',
        text: 'O número conta os critérios do perfil que ainda não estão em "Bom".',
        mark: { role: 'columnheader', name: 'Pendências', nth: 0 },
      },
      {
        title: 'Confira as postagens do mês',
        text: 'A meta desta tela é 2 postagens por mês. O que falta aparece em vermelho.',
        mark: { role: 'columnheader', name: 'Postagens no mês' },
      },
      {
        title: 'Confira as etiquetas',
        text: 'Mostra quantas categorias o perfil tem, de um total de 10. Amarelo quer dizer que faltam.',
        mark: { role: 'columnheader', name: 'Etiquetas' },
      },
      {
        title: 'Peça um plano à IA',
        text: 'Clique em "Planejar com IA". O plano aparece abaixo da tabela, com prioridades e ideias de postagem.',
        mark: { role: 'button', name: 'Planejar com IA', nth: 0 },
      },
      {
        title: 'Leia as principais pendências',
        text: 'A última coluna mostra até quatro itens. Clique no nome do cliente para ver todos na ficha.',
        mark: { role: 'columnheader', name: 'Principais pendências' },
      },
      {
        title: 'Confira o que o Google não informa',
        text: 'A lista no fim da página é um lembrete. Esses itens não entram na conta.',
        mark: { role: 'heading', name: 'Conferir manualmente (a API do Google não informa)' },
      },
    ],
    glossary: [
      { term: 'Pendências', meaning: 'Critérios do perfil que não estão em "Bom". Critérios marcados como "Não disponível" também entram na conta.' },
      { term: 'Postagens no mês', meaning: 'Postagens publicadas desde o dia 1º do mês, comparadas com a meta de 2.' },
      { term: 'Etiquetas', meaning: 'Categorias do perfil: a principal mais as adicionais. A meta é 10.' },
      { term: 'Plano', meaning: 'Sugestão da IA: quantas postagens fazer, de que tipo, em que ordem e com quais ideias.' },
    ],
    tips: [
      'O plano da IA é uma sugestão. Nada é publicado a partir desta tela.',
      'Use a "Análise manual" para registrar os itens que o Google não informa.',
    ],
    problems: [
      { question: 'Aparece "Nenhum cliente gerenciado."', answer: 'Não há perfil ativo e gerenciado. Confira a tela "Localizações".' },
      { question: 'O plano mostra "Falhou".', answer: 'A IA não conseguiu responder. Leia o motivo e clique em "Planejar com IA" de novo.' },
      { question: 'Publiquei hoje e a contagem não mudou.', answer: 'A conta usa as postagens já sincronizadas do Google. Ela muda depois da próxima sincronização.' },
    ],
    related: ['gmn-localizacoes', 'gmn-analise-manual', 'gmn-postagens', 'gmn-postagens-mes', 'gmn-categorias'],
    dataSource: 'Critérios, categorias e postagens já sincronizados do Google Meu Negócio (uma vez por dia).',
    access: 'Todos',
    keywords: ['pendência', 'tarefas', 'checklist', 'plano', 'ia', 'etiquetas', 'categorias', 'postagens do mês'],
  },

  // ------------------------------------------------------------------ /gbp/pre-analise
  {
    slug: 'gmn-pre-analise',
    route: '/gbp/pre-analise',
    title: 'Pré-análise de perfil',
    module: MODULE,
    summary: 'Analisa qualquer perfil público do Google, mesmo de quem ainda não é cliente, e compara com o segmento.',
    whenToUse: [
      'Antes de uma reunião comercial, para conhecer o perfil do possível cliente.',
      'Para gerar um relatório com dados públicos.',
      'Para salvar concorrentes e comparar com um cliente.',
      'Para liberar o perfil nas telas de categorias, concorrentes, avaliações e postagens.',
    ],
    steps: [
      {
        title: 'Abra o seletor',
        text: 'Clique em "Selecionar local".',
        mark: { role: 'button', name: 'Selecionar local' },
      },
      {
        title: 'Busque o negócio',
        text: 'Clique em "Buscar novo local" e digite o nome do negócio e a cidade. A busca no Google começa a partir de 3 letras.',
      },
      {
        title: 'Escolha o resultado certo',
        text: 'Clique no nome da lista ou no ponto do mapa. A análise do negócio e do segmento começa sozinha.',
      },
      {
        title: 'Gere o relatório',
        text: 'Clique em "Gerar relatório completo". Tem um custo pequeno. Os dados de postagens ficam guardados por 7 dias.',
      },
      {
        title: 'Salve concorrentes',
        text: 'Em "Outros locais encontrados", use "Salvar concorrente". Para analisar um deles, use "Analisar este".',
      },
      {
        title: 'Reabra relatórios antigos',
        text: 'Em "Relatórios salvos", clique em "Abrir relatório".',
        mark: { role: 'heading', name: 'Relatórios salvos' },
      },
      {
        title: 'Cuide da lista de concorrentes',
        text: 'Veja nota e avaliações de cada um. Use "Remover" para tirar da lista.',
        mark: { role: 'heading', name: 'Concorrentes salvos' },
      },
      {
        title: 'Compare com um cliente',
        text: 'Escolha um cliente na caixa ao lado do título. A tabela mostra nota e avaliações de todos.',
        mark: { role: 'heading', name: 'Comparação com meus clientes' },
      },
    ],
    glossary: [
      { term: 'Cliente / Externo', meaning: 'Etiqueta do seletor. Cliente é gerenciado pela agência. Externo foi analisado só com dados públicos.' },
      { term: 'Comparação com o segmento', meaning: 'Negócios do mesmo tipo e cidade, com nota média, avaliações por concorrente e a posição do perfil.' },
      { term: '(Você)', meaning: 'Linha verde com o perfil que você está analisando.' },
      { term: 'Gerando análise…', meaning: 'O relatório foi pedido e a nota ainda não ficou pronta.' },
    ],
    tips: [
      'Digite nome e cidade juntos. A busca é por texto e o Google pode trazer outro local.',
      'Escolher um perfil "Externo" no seletor abre direto o relatório dele.',
      'Se o segmento aparecer em inglês, não é erro: o termo vem assim da busca.',
    ],
    problems: [
      { question: 'A busca mostra "Não foi possível buscar agora. Tente de novo."', answer: 'Espere um pouco e digite novamente. Se continuar, avise o administrador.' },
      { question: 'Fica em "Analisando o segmento…" por muito tempo.', answer: 'A tela se atualiza sozinha a cada 10 segundos enquanto houver busca em andamento. Se a busca falhar, aparece um aviso em vermelho. O restante da análise continua valendo.' },
      { question: 'Por que só aparecem 5 avaliações?', answer: 'O dado público do Google traz no máximo 5. Para ver mais, use "Análise de avaliações" no modo "Perfil externo" (tem custo).' },
      { question: 'Escolhi um cliente e apareceu um aviso de que falta o identificador do Google Maps.', answer: 'Esse perfil ainda não tem a identificação do Google Maps na Central. Busque o negócio em "Buscar novo local".' },
    ],
    shots: [
      {
        id: 'seus-locais',
        caption: 'Seletor aberto em "Seus locais".',
        actions: [{ click: { role: 'button', name: 'Selecionar local' } }, { wait: 600 }],
        marks: [
          { label: 'Perfis já conhecidos', target: { role: 'button', name: 'Seus locais' } },
          { label: 'Procurar um negócio no Google', target: { role: 'button', name: 'Buscar novo local' } },
          { label: 'Clientes, externos ou tudo', target: { role: 'button', name: 'Clientes' } },
          { label: 'Pesquisar pelo nome', target: { label: 'Pesquisar seus locais' } },
        ],
      },
      {
        id: 'novo-local',
        caption: 'Busca de um negócio novo no Google.',
        actions: [
          { click: { role: 'button', name: 'Selecionar local' } },
          { wait: 400 },
          { click: { role: 'button', name: 'Buscar novo local' } },
          { wait: 400 },
        ],
        marks: [{ label: 'Nome do negócio e cidade', target: { label: 'Buscar negócio no Google' } }],
      },
    ],
    related: ['gmn-analise-completa', 'gmn-analise-concorrentes', 'gmn-analise-categorias', 'gmn-explorar', 'gmn-propostas'],
    dataSource: 'Dados públicos do Google. A lista de pesquisas usa as 200 mais recentes e se atualiza a cada 10 segundos enquanto houver pesquisa em andamento.',
    access: 'Todos',
    keywords: ['prospecção', 'perfil externo', 'concorrente', 'lead', 'segmento', 'diagnóstico', 'relatório'],
  },

  // ------------------------------------------------------------------ /gbp/analise-categorias
  {
    slug: 'gmn-analise-categorias',
    route: '/gbp/analise-categorias',
    title: 'Análise de categorias',
    module: MODULE,
    summary: 'Compara as categorias de um perfil com as dos concorrentes e mostra quais ele ainda não usa.',
    whenToUse: [
      'Para escolher categorias novas para um cliente.',
      'Para conferir se a categoria principal é a mais usada no segmento.',
      'Para ver no mapa onde estão os concorrentes analisados.',
    ],
    steps: [
      {
        title: 'Escolha o tipo de perfil',
        text: '"Cliente" usa os perfis gerenciados.',
        mark: { role: 'tab', name: 'Cliente' },
      },
      {
        title: 'Ou use um perfil externo',
        text: '"Perfil externo" lista os negócios pesquisados na pré-análise.',
        mark: { role: 'tab', name: 'Perfil externo' },
      },
      {
        title: 'Escolha o perfil',
        text: 'Selecione o nome na caixa ao lado.',
        mark: { role: 'combobox', name: 'Cliente' },
      },
      {
        title: 'Rode a análise',
        text: 'Clique em "Analisar categorias". O botão só funciona se houver localização e busca de concorrentes do segmento.',
        mark: { role: 'button', name: 'Analisar categorias' },
      },
      {
        title: 'Leia os cartões',
        text: 'Eles mostram as categorias do perfil, as usadas pelos concorrentes e as que faltam. As que faltam aparecem em vermelho.',
        mark: { text: 'Categorias não configuradas no perfil' },
      },
      {
        title: 'Compare com os concorrentes',
        text: 'As barras mostram quantos concorrentes usam cada categoria principal e adicional.',
        mark: { text: 'Categoria adicional' },
      },
      {
        title: 'Veja a lista de locais',
        text: 'Pesquise por nome ou categoria e escolha quantos resultados ver por página.',
        mark: { placeholder: 'Pesquisar' },
      },
      {
        title: 'Gere o mapa de calor, se precisar',
        text: 'O botão "Gerar mapa de calor" usa 25 consultas de ranking em um raio de 5 km. Use com critério.',
        mark: { role: 'button', name: 'Gerar mapa de calor' },
      },
    ],
    glossary: [
      { term: 'Categoria principal', meaning: 'A categoria que define em quais buscas o negócio aparece primeiro.' },
      { term: 'Categorias adicionais', meaning: 'Categorias extras do perfil.' },
      { term: 'Concorrentes analisados', meaning: 'Quantos locais já têm categorias coletadas, do total encontrado na busca do segmento.' },
      { term: 'Categorias não configuradas no perfil', meaning: 'Categorias que os concorrentes usam e o perfil não. Nem todas servem: confira antes.' },
      { term: 'Mapa de calor', meaning: 'Posição do perfil em cada ponto da região. Verde: no topo. Vermelho: fora do ranking.' },
      { term: '• Você', meaning: 'Marca o perfil analisado na distribuição por quantidade de categorias.' },
    ],
    tips: [
      'Faça primeiro a busca do segmento em "Pré-análise de perfil". Sem ela, não há concorrentes para comparar.',
      'Sugira só categorias que o negócio realmente atende.',
    ],
    problems: [
      { question: 'Aparece "Este cliente não aparece em nenhuma busca de concorrentes."', answer: 'Abra "Pré-análise de perfil" e ache o negócio em "Buscar novo local". Assim a busca do segmento é feita junto. Escolher o cliente em "Seus locais" não faz a busca do segmento.' },
      { question: 'Aparece "Este cliente ainda não tem localização no sistema."', answer: 'Clique em "Buscar localização", espere um minuto e atualize a página.' },
      { question: 'Um perfil externo sumiu da lista.', answer: 'A lista considera as 200 pesquisas mais recentes da pré-análise. Pesquise o negócio de novo.' },
      { question: 'Pedi o mapa de calor e ele não apareceu.', answer: 'Ele é gerado em segundo plano. Espere um pouco e atualize a página.' },
    ],
    related: ['gmn-pre-analise', 'gmn-analise-concorrentes', 'gmn-categorias', 'gmn-ranking'],
    dataSource: 'Categorias do cliente: Google Meu Negócio. Concorrentes: buscas da pré-análise e coleta feita ao clicar em "Analisar categorias".',
    access: 'Todos',
    keywords: ['categoria', 'etiqueta', 'concorrentes', 'mapa de calor', 'segmento'],
  },

  // ------------------------------------------------------------------ /gbp/analise-concorrentes
  {
    slug: 'gmn-analise-concorrentes',
    route: '/gbp/analise-concorrentes',
    title: 'Análise de concorrentes',
    module: MODULE,
    summary: 'Coloca um perfil lado a lado com os concorrentes da região: nota, avaliações, categorias, atributos e distância.',
    whenToUse: [
      'Para mostrar ao cliente onde ele perde para os concorrentes.',
      'Para descobrir atributos que os concorrentes têm e o cliente não.',
      'Para ver quem são os concorrentes mais próximos.',
    ],
    steps: [
      {
        title: 'Escolha o tipo de perfil',
        text: 'Use "Cliente" para um perfil gerenciado ou "Perfil externo" para um negócio da pré-análise.',
        mark: { role: 'tab', name: 'Cliente' },
      },
      {
        title: 'Escolha o perfil',
        text: 'Selecione o nome na caixa.',
        mark: { role: 'combobox', name: 'Cliente' },
      },
      {
        title: 'Colete os concorrentes',
        text: 'Clique em "Analisar concorrentes". Se já houver dados, o botão vira "Atualizar concorrentes" e faz uma coleta nova.',
        mark: { css: REFRESH_BUTTON_CSS, nth: 0 },
      },
      {
        title: 'Compare três negócios',
        text: 'O "LOCAL ATUAL" aparece ao lado de dois concorrentes. Troque os concorrentes nas caixas de seleção.',
        mark: { role: 'heading', name: 'Comparativo de concorrentes' },
      },
      {
        title: 'Filtre por raio',
        text: 'Use "Filtrar por raio" para olhar só os mais próximos. "Reverter seleção" volta aos concorrentes sugeridos.',
        mark: { text: 'Filtrar por raio' },
      },
      {
        title: 'Veja avaliações e rankings',
        text: 'As réguas mostram mínimo, mediana, média e máximo do grupo. Os rankings mostram a posição do perfil.',
        mark: { role: 'heading', name: 'Avaliações', nth: 0 },
      },
      {
        title: 'Procure oportunidades em "Atributos"',
        text: 'A etiqueta "Oportunidade" marca o que muitos concorrentes têm e o perfil não.',
        mark: { role: 'heading', name: 'Atributos' },
      },
      {
        title: 'Veja o mapa',
        text: 'Azul é o perfil analisado. Vermelho são os concorrentes. Abaixo ficam os mais próximos e os mais distantes.',
        mark: { role: 'heading', name: 'Mapa de concorrentes' },
      },
    ],
    glossary: [
      { term: 'Score de completude', meaning: 'Nota de 0 a 100 feita com avaliações, nota, fotos, postagens, site, verificação e categorias adicionais.' },
      { term: 'Cores do score', meaning: 'Verde-escuro: 80 ou mais. Verde: 60 a 79. Amarelo: 40 a 59. Laranja: 20 a 39. Vermelho: abaixo de 20.' },
      { term: 'Fundo amarelo em um item', meaning: 'O perfil analisado está pior que pelo menos um dos concorrentes naquele item.' },
      { term: 'Borda amarela na coluna', meaning: 'O perfil tem o menor score entre os três comparados.' },
      { term: 'Selo da nota', meaning: 'Excelente: 4,5 ou mais. Bom: a partir de 4,0. Regular: a partir de 3,5. Atenção: abaixo disso.' },
      { term: 'Oportunidade', meaning: 'Atributo que o perfil não tem e que pelo menos 30% dos concorrentes têm.' },
      { term: '• Você', meaning: 'Linha verde com o perfil analisado.' },
    ],
    tips: [
      'A Central sugere os dois concorrentes com mais avaliações dentro do raio escolhido.',
      'Só clique em "Atualizar concorrentes" quando precisar de dados novos. O botão força uma coleta nova no Google.',
    ],
    problems: [
      { question: 'Aparece "Este perfil não tem coordenadas salvas."', answer: 'Sem a localização não dá para buscar concorrentes. Em "Análise de categorias", use "Buscar localização", se o botão aparecer, ou pesquise o negócio na pré-análise.' },
      { question: 'Aparece "Escolha um cliente ou um perfil pesquisado na pré-análise."', answer: 'O perfil não tem identificação do Google Maps na Central. Pesquise o negócio em "Pré-análise de perfil".' },
      { question: 'A coleta deu erro.', answer: 'Clique em "Tentar de novo". Se repetir, avise o administrador com a mensagem exibida.' },
      { question: 'A coleta terminou, mas a tela ficou vazia.', answer: 'O próprio negócio pode não ter vindo na coleta. Clique em "Atualizar concorrentes".' },
    ],
    shots: [
      {
        id: 'externo',
        caption: 'Modo "Perfil externo".',
        actions: [{ click: { role: 'tab', name: 'Perfil externo' } }, { wait: 500 }],
        marks: [
          { label: 'Modo ativo', target: { role: 'tab', name: 'Perfil externo' } },
          { label: 'Negócios pesquisados na pré-análise', target: { role: 'combobox', name: 'Perfil pesquisado' } },
        ],
      },
    ],
    related: ['gmn-pre-analise', 'gmn-analise-categorias', 'gmn-ranking', 'gmn-propostas'],
    dataSource: 'Coleta de dados públicos do Google em um raio de 5 km, feita quando você clica no botão. A data da análise aparece no rodapé das distribuições.',
    access: 'Todos',
    keywords: ['concorrência', 'comparativo', 'ranking', 'atributos', 'mapa', 'completude', 'raio'],
  },

  // ------------------------------------------------------------------ /gbp/explorar
  {
    slug: 'gmn-explorar',
    route: '/gbp/explorar',
    title: 'Explorar negócios (buscas da pré-análise)',
    module: MODULE,
    summary: 'Junta em uma tabela os negócios que apareceram nas buscas da pré-análise, com filtros e exportação.',
    whenToUse: [
      'Para montar uma lista de negócios de um segmento já pesquisado.',
      'Para achar negócios com nota mínima ou categoria específica.',
      'Para exportar a lista em planilha.',
    ],
    steps: [
      {
        title: 'Busque por nome ou endereço',
        text: 'A tabela filtra enquanto você digita.',
        mark: { role: 'textbox', name: 'Buscar negócio' },
      },
      {
        title: 'Filtre por categoria',
        text: 'A lista mostra só as categorias que existem nos resultados.',
        mark: { role: 'combobox', name: 'Categoria' },
      },
      {
        title: 'Defina a nota mínima',
        text: 'Digite um número, como 4,5. Negócios sem nota saem da lista.',
        mark: { role: 'textbox', name: 'Nota mínima' },
      },
      {
        title: 'Ordene',
        text: 'Escolha por avaliações, nota ou nome.',
        mark: { role: 'combobox', name: 'Ordenar por' },
      },
      {
        title: 'Exporte',
        text: 'Clique em "Exportar CSV". O arquivo leva só o que está filtrado na tela.',
        mark: { role: 'button', name: 'Exportar CSV' },
      },
    ],
    glossary: [
      { term: 'Nota', meaning: 'Média de estrelas do negócio no Google no momento da busca.' },
      { term: 'Avaliações', meaning: 'Quantidade de avaliações no momento da busca.' },
      { term: 'Busca', meaning: 'A pesquisa da pré-análise em que o negócio apareceu.' },
    ],
    tips: [
      'Esta tela não faz consulta nova. Para trazer mais negócios, faça uma busca em "Pré-análise de perfil".',
      'Se precisa de telefone e site, use "Explorar por palavra-chave", no menu.',
    ],
    problems: [
      { question: 'Aparece "Ainda não há negócios."', answer: 'Faça uma busca em "Pré-análise de perfil". Os negócios encontrados passam a aparecer aqui.' },
      { question: 'Por que não há telefone nem site?', answer: 'A busca da pré-análise não devolve esses dados.' },
      { question: 'Um negócio sumiu da lista.', answer: 'A tela usa as 200 pesquisas mais recentes. Buscas antigas saem da lista.' },
    ],
    related: ['gmn-pre-analise', 'gmn-explorar-negocios', 'gmn-buscar-leads'],
    dataSource: 'Resultados já guardados das 200 pesquisas mais recentes da pré-análise.',
    access: 'Todos',
    keywords: ['explorar', 'negócios', 'lista', 'csv', 'exportar', 'segmento', 'prospecção'],
  },

  // ------------------------------------------------------------------ /gbp/explorar-negocios
  {
    slug: 'gmn-explorar-negocios',
    route: '/gbp/explorar-negocios',
    title: 'Explorar por palavra-chave',
    module: MODULE,
    summary: 'Busca negócios no Google por palavra-chave e região, com telefone, site e filtros avançados.',
    whenToUse: [
      'Para mapear um segmento em uma cidade sem depender de um cliente.',
      'Para achar negócios sem site, sem telefone ou sem perfil verificado.',
      'Para exportar uma lista com telefone e site.',
    ],
    steps: [
      {
        title: 'Abra a tela',
        text: 'No menu lateral, em "Extensão GBP Check", clique em "Explorar por palavra-chave".',
      },
      {
        title: 'Escolha uma exploração salva',
        text: 'A caixa mostra palavra-chave, região e quantidade de resultados das buscas anteriores.',
        mark: { role: 'combobox', name: 'Exploração salva' },
      },
      {
        title: 'Ou faça uma nova',
        text: 'Clique em "Nova exploração", informe a palavra-chave e a região e clique em "Buscar".',
        mark: { role: 'button', name: 'Nova exploração', nth: 0 },
      },
      {
        title: 'Use os filtros avançados',
        text: 'Filtre por telefone, website, perfil verificado, categorias, S.A.B., nota e avaliações. "Limpar filtros" desfaz tudo.',
        mark: { role: 'heading', name: 'Filtros avançados' },
      },
      {
        title: 'Procure dentro do resultado',
        text: 'Digite parte do nome ou do endereço.',
        mark: { placeholder: 'Buscar negócio…' },
      },
      {
        title: 'Troque a visualização',
        text: 'Alterne entre cartões e tabela pelos ícones.',
        mark: { role: 'button', name: 'Ver em tabela' },
      },
      {
        title: 'Copie a lista',
        text: '"Copiar" leva nome, endereço e telefone para a área de transferência.',
        mark: { role: 'button', name: 'Copiar' },
      },
      {
        title: 'Exporte para planilha',
        text: '"Exportar CSV" baixa tudo o que está filtrado.',
        mark: { role: 'button', name: 'Exportar CSV' },
      },
    ],
    glossary: [
      { term: 'Possui / Não possui', meaning: 'Mostra só negócios que têm, ou que não têm, aquele dado.' },
      { term: 'S.A.B.', meaning: 'Negócio que atende na região, sem loja física. A Central considera S.A.B. quem não mostra endereço.' },
      { term: 'Patrocinado', meaning: 'O resultado veio como anúncio.' },
      { term: 'Verificado', meaning: 'O perfil foi verificado pelo dono no Google.' },
      { term: 'Exibindo X de Y', meaning: 'Quantos negócios passam nos filtros, do total da exploração.' },
    ],
    tips: [
      'Cada busca traz até 20 negócios.',
      'Buscas iguais ficam guardadas por 7 dias. Reabra a exploração salva em vez de repetir.',
      'Para ter mais resultados, divida a cidade em bairros e faça uma busca por bairro.',
    ],
    problems: [
      { question: 'Fica em "Coletando negócios no Google…".', answer: 'A tela confere sozinha a cada 4 segundos e mostra o resultado quando terminar. Se passar de alguns minutos, faça uma nova exploração.' },
      { question: 'Aparece "Não foi possível concluir esta busca."', answer: 'Leia o motivo ao lado e faça uma nova exploração.' },
      { question: 'Aparece "Nenhum negócio com os filtros atuais."', answer: 'Clique em "Limpar filtros" e apague o texto da busca.' },
      { question: 'Cliquei na lixeira. Perdi a busca?', answer: 'Sim, depois de confirmar a exploração é apagada. Para ter de novo, refaça a busca.' },
    ],
    shots: [
      {
        id: 'nova',
        caption: 'Janela "Buscar negócios no Google".',
        actions: [{ click: { role: 'button', name: 'Nova exploração', nth: 0 } }, { wait: 500 }],
        marks: [
          { label: 'O que procurar', target: { placeholder: 'Ex.: pizzaria, dentista, loja de roupas' } },
          { label: 'Cidade, bairro ou endereço', target: { placeholder: 'Ex.: Cidade Exemplo MG' } },
        ],
      },
      {
        id: 'tabela',
        caption: 'Resultado em tabela.',
        actions: [{ click: { role: 'button', name: 'Ver em tabela' } }, { wait: 400 }],
        marks: [
          { label: 'Telefone do negócio', target: { role: 'columnheader', name: 'Telefone' } },
          { label: 'Site do negócio', target: { role: 'columnheader', name: 'Website' } },
        ],
      },
    ],
    related: ['gmn-buscar-leads', 'gmn-explorar', 'gmn-pre-analise'],
    dataSource: 'Google Places e DataForSEO, consultados a cada nova busca. Buscas iguais ficam guardadas por 7 dias. A caixa mostra as 50 explorações mais recentes.',
    access: 'Todos',
    keywords: ['explorar', 'prospecção', 'telefone', 'site', 'sab', 'csv', 'palavra-chave', 'região'],
  },

  // ------------------------------------------------------------------ /gbp/analise-avaliacoes
  {
    slug: 'gmn-analise-avaliacoes',
    route: '/gbp/analise-avaliacoes',
    title: 'Análise de avaliações',
    module: MODULE,
    summary: 'Transforma as avaliações de um perfil em gráficos, palavras mais citadas e insights com IA.',
    whenToUse: [
      'Para entender o que os clientes elogiam e do que reclamam.',
      'Para montar um PDF de avaliações para o cliente.',
      'Para estudar as avaliações de um concorrente ou possível cliente.',
    ],
    steps: [
      {
        title: 'Escolha o tipo de perfil',
        text: '"Cliente" usa as avaliações já sincronizadas, sem custo de coleta.',
        mark: { role: 'tab', name: 'Cliente' },
      },
      {
        title: 'Ou use um perfil externo',
        text: 'Escolha o negócio e clique em "Analisar avaliações". A coleta tem custo e fica guardada por 7 dias.',
        mark: { role: 'tab', name: 'Perfil externo' },
      },
      {
        title: 'Escolha o cliente',
        text: 'Selecione o nome na caixa.',
        mark: { role: 'combobox', name: 'Cliente' },
      },
      {
        title: 'Leia os cartões',
        text: 'Eles resumem total, média, taxa de resposta, comentários e curtidas.',
        mark: { text: 'Total de avaliações do perfil' },
      },
      {
        title: 'Veja os gráficos',
        text: 'Há evolução no último ano, distribuição de notas, média por período e proporção de respondidas.',
        mark: { role: 'heading', name: 'Evolução da quantidade de avaliações no último ano' },
      },
      {
        title: 'Peça explicações à IA',
        text: 'Clique em "Gerar explicações dos gráficos com IA". Depois, use "Explique" em cada gráfico.',
        mark: { role: 'button', name: 'Gerar explicações dos gráficos com IA' },
      },
      {
        title: 'Clique nas palavras',
        text: 'Cada palavra abre as avaliações em que ela aparece. Verde vem das positivas. Vermelho vem das negativas.',
        mark: { role: 'heading', name: 'Palavras mais repetidas em avaliações positivas (4 a 5 estrelas)' },
      },
      {
        title: 'Gere os insights',
        text: 'Em "Insights com IA", clique em "Gerar análise" para ver temas com trechos das avaliações.',
        mark: { role: 'heading', name: 'Insights com IA' },
      },
      {
        title: 'Baixe o PDF',
        text: 'Use "Baixar PDF" para o arquivo pronto ou "PDF para impressão" para imprimir pelo navegador.',
        mark: { role: 'button', name: 'Baixar PDF' },
      },
    ],
    glossary: [
      { term: 'Avaliações analisadas', meaning: 'Quantas avaliações entraram na conta. São as mais recentes, até 500.' },
      { term: 'Taxa de resposta', meaning: 'Porcentagem de avaliações com resposta do negócio.' },
      { term: 'Positivas e negativas', meaning: 'Positivas: 4 e 5 estrelas. Negativas: 1, 2 e 3 estrelas.' },
      { term: 'Local Guides', meaning: 'Avaliações de pessoas que participam do programa Local Guides do Google.' },
      { term: 'Não disponível', meaning: 'O dado não vem para esse perfil. Em clientes, Local Guides, imagens e curtidas ficam assim.' },
      { term: 'Principais avaliações', meaning: 'Até 10 com texto, ordenadas por curtidas, depois tamanho do texto e data.' },
    ],
    tips: [
      'Avaliações em outro idioma usam a tradução em português, quando ela existe.',
      'Leia os textos originais antes de levar uma conclusão da IA para o cliente.',
    ],
    problems: [
      { question: 'Aparece "Este cliente ainda não tem avaliações sincronizadas."', answer: 'O perfil não tem avaliações ou ainda não foi sincronizado. Confira na tela "Localizações".' },
      { question: 'Fica em "Coletando as avaliações no Google."', answer: 'A coleta de perfil externo leva alguns minutos. A tela confere sozinha a cada 10 segundos.' },
      { question: 'O botão mostra "Atualizar dados (tem custo)".', answer: 'O perfil externo já foi analisado. Só clique se precisar de avaliações novas.' },
      { question: 'O perfil externo aparece sem foto de capa.', answer: 'A foto é uma consulta paga e só é buscada quando você clica em "Buscar foto (tem custo)". Depois de buscada, fica guardada.' },
      { question: 'A parte de IA não aparece no perfil externo.', answer: 'Gere antes o relatório completo desse perfil em "Pré-análise de perfil".' },
    ],
    related: ['gmn-avaliacoes', 'gmn-respostas', 'gmn-cartoes', 'gmn-pre-analise', 'gmn-analise-completa'],
    dataSource: 'Clientes: até 500 avaliações mais recentes já sincronizadas. Perfis externos: até 500 avaliações coletadas sob demanda, com custo e 7 dias guardadas.',
    access: 'Todos',
    keywords: ['avaliações', 'reviews', 'estrelas', 'palavras', 'reclamação', 'elogio', 'ia', 'pdf'],
  },

  // ------------------------------------------------------------------ /gbp/analise-postagens
  {
    slug: 'gmn-analise-postagens',
    route: '/gbp/analise-postagens',
    title: 'Análise de postagens',
    module: MODULE,
    summary: 'Mostra frequência, mídia, botões e tipos das postagens de um perfil no Google, com recomendações da IA.',
    whenToUse: [
      'Para ver se o cliente está postando com regularidade.',
      'Para conferir se as postagens usam imagem e botão de ação.',
      'Para estudar as postagens de um concorrente.',
    ],
    steps: [
      {
        title: 'Escolha o tipo de perfil',
        text: '"Cliente" usa as postagens já sincronizadas.',
        mark: { role: 'tab', name: 'Cliente' },
      },
      {
        title: 'Ou use um perfil externo',
        text: 'Escolha um negócio da pré-análise e clique em "Buscar postagens públicas". A busca tem um custo pequeno.',
        mark: { role: 'tab', name: 'Perfil externo' },
      },
      {
        title: 'Escolha o cliente',
        text: 'Selecione o nome na caixa.',
        mark: { role: 'combobox', name: 'Cliente' },
      },
      {
        title: 'Leia os cartões',
        text: 'Veja quantidade, mídia, tamanho do texto, frequência e dias desde a última postagem.',
        mark: { text: 'Postagens analisadas' },
      },
      {
        title: 'Veja a evolução',
        text: 'Cada barra é um mês, com a quantidade de postagens.',
        mark: { role: 'heading', name: 'Evolução das postagens' },
      },
      {
        title: 'Confira botões e tipos',
        text: 'Veja quais chamadas para ação e tipos de postagem são usados.',
        mark: { role: 'heading', name: 'Chamada para ação' },
      },
      {
        title: 'Peça recomendações',
        text: 'Clique em "Gerar recomendações" para receber ações práticas da IA.',
        mark: { role: 'button', name: 'Gerar recomendações' },
      },
    ],
    glossary: [
      { term: 'Frequência', meaning: 'Para clientes: postagens por semana, em média. Para perfis externos: dias entre uma postagem e outra.' },
      { term: 'Com botão de ação', meaning: 'Porcentagem de postagens com botão, como "Saiba mais" ou "Ligar".' },
      { term: 'Status do perfil', meaning: 'Só em externos. Muito ativo: postou nos últimos 7 dias. Ativo: até 30 dias. Baixa atividade: mais de 30. Inativo: sem data de postagem.' },
      { term: 'Qualidade do conteúdo', meaning: 'Só em externos. Nota feita com texto, mídia e botão. Sem informação de botão, conta só texto e mídia.' },
      { term: 'Consistência', meaning: 'Só em externos. Nota do ritmo de postagem, de "Muito inconsistente" a "Muito consistente".' },
    ],
    tips: [
      'Perfil externo sem nenhuma postagem também é um bom argumento comercial.',
      'Use as recomendações da IA como ideia, e crie a postagem em "Gerenciar postagens".',
    ],
    problems: [
      { question: 'Aparece "Este cliente ainda não publicou postagens."', answer: 'Não há postagens sincronizadas para esse perfil. Se publicou hoje, espere a próxima sincronização.' },
      { question: 'Aparece "O provedor não devolveu as postagens a tempo."', answer: 'Espere alguns minutos e clique em "Pedir de novo (tem custo)". A Central não repete sozinha porque cada pedido é uma nova consulta paga.' },
      { question: 'Por que não há gráfico de tipos no perfil externo?', answer: 'O tipo da postagem não vem para perfis externos. O botão de ação também pode não vir.' },
      { question: '"Gerar recomendações" está apagado no perfil externo.', answer: 'Esse perfil ainda não tem relatório. Gere o relatório completo em "Pré-análise de perfil".' },
    ],
    shots: [
      {
        id: 'externo',
        caption: 'Modo "Perfil externo", antes da busca.',
        actions: [{ click: { role: 'tab', name: 'Perfil externo' } }, { wait: 500 }],
        marks: [
          { label: 'Negócios da pré-análise', target: { role: 'combobox', name: 'Negócio pesquisado na pré-análise' } },
          { label: 'Faz a consulta (tem custo)', target: { role: 'button', name: 'Buscar postagens públicas' } },
        ],
      },
    ],
    related: ['gmn-postagens', 'gmn-postagens-mes', 'gmn-aprovar-postagens', 'gmn-pre-analise'],
    dataSource: 'Clientes: até 500 postagens sincronizadas do Google. Perfis externos: DataForSEO, com custo pequeno por consulta e 7 dias guardadas.',
    access: 'Todos',
    keywords: ['postagens', 'posts', 'frequência', 'cta', 'botão', 'ia', 'recomendações'],
  },

  // ------------------------------------------------------------------ /gbp/buscar-leads
  {
    slug: 'gmn-buscar-leads',
    route: '/gbp/buscar-leads',
    title: 'Buscar leads',
    module: MODULE,
    summary: 'Busca negócios no Google e estima a qualidade do perfil de cada um, para achar bons contatos comerciais.',
    whenToUse: [
      'Para montar uma lista de prospecção por segmento e cidade.',
      'Para achar negócios com perfil fraco, que podem precisar da agência.',
      'Para marcar favoritos e anotar o andamento de cada contato.',
    ],
    steps: [
      {
        title: 'Abra a tela',
        text: 'No menu lateral, em "Extensão GBP Check", clique em "Buscar leads".',
      },
      {
        title: 'Escolha uma busca salva',
        text: 'A lista é a mesma de "Explorar por palavra-chave".',
        mark: { role: 'combobox', name: 'Busca salva' },
      },
      {
        title: 'Ou faça uma nova',
        text: 'Clique em "Nova busca", informe palavra-chave e região e clique em "Buscar".',
        mark: { role: 'button', name: 'Nova busca' },
      },
      {
        title: 'Filtre',
        text: 'Use a caixa "Buscar leads" e os filtros de telefone, website, verificado e categorias.',
        mark: { placeholder: 'Buscar leads' },
      },
      {
        title: 'Veja só os favoritos',
        text: 'Marque "Leads favoritos". Para ver os que têm anotação, marque "Com notas".',
        mark: { role: 'checkbox', name: 'Leads favoritos' },
      },
      {
        title: 'Ordene',
        text: 'Escolha o critério e use a seta para inverter a ordem. Para prospectar, deixe a menor qualidade primeiro.',
        mark: { role: 'button', name: '↓' },
      },
      {
        title: 'Trabalhe cada lead',
        text: 'No cartão, clique na estrela para favoritar. Em "Adicionar notas", escreva e clique em "Salvar".',
        mark: { role: 'button', name: 'Favoritar', nth: 0 },
      },
      {
        title: 'Baixe a planilha',
        text: 'Leva os leads filtrados, com qualidade estimada, favorito e nota interna.',
        mark: { role: 'button', name: 'Baixar planilha' },
      },
    ],
    glossary: [
      { term: 'Total de leads', meaning: 'Todos os negócios da busca, sem filtro.' },
      { term: 'Qualidade estimada do perfil GBP', meaning: 'Estimativa feita só com o que a busca traz: nome, telefone, site, horário, logotipo, verificação e avaliações.' },
      { term: 'Cores da qualidade', meaning: 'Vermelho: até 50%. Amarelo: de 51% a 85%. Verde: acima de 85%. Cinza: sem dado.' },
      { term: 'Verificado', meaning: 'O perfil foi verificado pelo dono no Google.' },
      { term: 'Nota interna', meaning: 'A anotação da equipe. Não aparece para o negócio.' },
    ],
    tips: [
      'Qualidade baixa costuma indicar uma boa oportunidade de venda.',
      'A descrição e a tendência das avaliações não vêm na busca e ficam fora da conta. A nota usa só os critérios com dado.',
      'Antes de abordar, faça a "Pré-análise de perfil" do lead.',
    ],
    problems: [
      { question: 'Fica em "Coletando leads no Google…".', answer: 'A tela confere sozinha a cada 4 segundos e mostra o resultado quando terminar. Se passar de alguns minutos, faça uma nova busca.' },
      { question: 'Aparece "Não foi possível concluir esta busca."', answer: 'Faça uma nova busca. Se repetir, avise o administrador.' },
      { question: 'Só vieram 20 leads.', answer: 'É o limite de cada busca. Divida por bairro ou troque a palavra-chave.' },
      { question: 'Aparece "Nenhum lead com os filtros atuais."', answer: 'Desmarque as caixas, volte os filtros para "Todos" e apague o texto da busca.' },
    ],
    shots: [
      {
        id: 'nova',
        caption: 'Janela de nova busca.',
        actions: [{ click: { role: 'button', name: 'Nova busca' } }, { wait: 500 }],
        marks: [
          { label: 'O que procurar', target: { placeholder: 'Ex.: pizzaria, dentista, loja de roupas' } },
          { label: 'Cidade, bairro ou endereço', target: { placeholder: 'Ex.: Cidade Exemplo MG' } },
        ],
      },
      {
        id: 'tabela',
        caption: 'Leads em tabela.',
        actions: [{ click: { role: 'button', name: 'Ver em tabela' } }, { wait: 400 }],
        marks: [
          { label: 'Qualidade estimada', target: { role: 'columnheader', name: 'Qualidade' } },
          { label: 'Marcar como favorito', target: { role: 'columnheader', name: 'Favorito' } },
        ],
      },
    ],
    related: ['gmn-explorar-negocios', 'gmn-pre-analise', 'gmn-propostas'],
    dataSource: 'Google Places e DataForSEO, consultados a cada nova busca (até 20 negócios). Buscas iguais ficam guardadas por 7 dias. Favoritos e notas ficam na Central.',
    access: 'Todos',
    keywords: ['leads', 'prospecção', 'vendas', 'favoritos', 'notas', 'qualidade', 'planilha'],
  },

  // ------------------------------------------------------------------ /gbp-report/:token
  {
    slug: 'gmn-publico-saude',
    route: '/gbp-report/:token',
    title: 'Relatório público de saúde do perfil',
    module: MODULE,
    summary: 'Página somente leitura que o cliente abre por link, sem login, com a nota e os critérios do perfil.',
    whenToUse: [
      'Para o cliente acompanhar o diagnóstico sem ter acesso à Central.',
      'Para enviar o diagnóstico a um possível cliente.',
      'Para o cliente baixar o PDF por conta própria.',
    ],
    steps: [
      {
        title: 'Crie o link',
        text: 'Em "Análise completa", abra "Ações", clique em "Compartilhar" e depois em "Gerar novo link". Ele é copiado na hora.',
      },
      {
        title: 'Envie ao cliente',
        text: 'Cole o link na conversa. Quem tiver o link consegue ver o relatório.',
      },
      {
        title: 'O cliente confere o negócio',
        text: 'O topo mostra nome, categoria, cidade, nota e total de avaliações.',
        mark: { css: 'main h1' },
      },
      {
        title: 'O cliente vê a nota',
        text: 'O velocímetro mostra a pontuação e a faixa. Ao lado, ficam as contagens de Fraco, Razoável e Bom.',
        mark: { css: '[role="img"][aria-label^="Nota"]' },
      },
      {
        title: 'O cliente abre os critérios',
        text: 'Cada linha abre com a explicação e a "Ação sugerida".',
        mark: { role: 'heading', name: 'Critérios' },
      },
      {
        title: 'O cliente vê a evolução',
        text: 'O gráfico aparece quando há mais de uma análise.',
        mark: { role: 'heading', name: 'Evolução da nota' },
      },
      {
        title: 'O cliente baixa o PDF',
        text: '"Baixar PDF" abre a impressão do navegador. É só escolher salvar como PDF.',
        mark: { role: 'button', name: 'Baixar PDF' },
      },
    ],
    glossary: [
      { term: 'Faixa atual', meaning: 'Fraco: abaixo de 60. Razoável: de 60 a 79. Bom: 80 ou mais.' },
      { term: 'Fraco / Razoável / Bom', meaning: 'Quantos critérios estão com menos de 50 pontos, de 50 a 79 e com 80 ou mais.' },
      { term: 'Análise de', meaning: 'Data da análise mostrada no relatório.' },
      { term: 'Este link expira em', meaning: 'Último dia de validade do link. Depois disso, é preciso gerar outro.' },
    ],
    tips: [
      'O link vale 30 dias. Anote para renovar com o cliente.',
      'Faça uma análise nova antes de enviar o link.',
      'Para cortar o acesso antes do prazo, use "Revogar" na janela de compartilhamento.',
    ],
    problems: [
      { question: 'O cliente vê "Link indisponível".', answer: 'O link expirou, foi revogado ou está incompleto. Gere um novo em "Compartilhar".' },
      { question: 'A nota não aparece no relatório.', answer: 'O perfil ainda não tem análise. Rode "Analisar agora" em "Análise completa".' },
      { question: 'O link tem senha?', answer: 'Não. Quem tiver o endereço vê o relatório. Envie só para quem deve ver.' },
    ],
    shots: [
      {
        id: 'criterio',
        caption: 'Um critério aberto pelo cliente.',
        actions: [{ click: { css: 'section[aria-labelledby="criteria-title"] li button', nth: 0 } }, { wait: 300 }],
        marks: [{ label: 'Explicação e situação do item', target: { css: 'section[aria-labelledby="criteria-title"] li', nth: 0 } }],
      },
    ],
    related: ['gmn-analise-completa', 'gmn-relatorio-local', 'gmn-relatorio-avancado'],
    dataSource: 'Última análise de saúde feita na Central. O relatório não busca dados novos quando o cliente abre.',
    access: 'Cliente (link público)',
    keywords: ['link público', 'cliente', 'compartilhar', 'expirado', 'pdf', 'diagnóstico'],
  },
]
