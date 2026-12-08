import { AD_SITUATION, type AdSituation } from '@/lib/adSituation'

/** Mesmas situações da Meta, com os textos do Google Ads. Regra em sql/google_status.sql. */
export const GOOGLE_SITUATION: typeof AD_SITUATION = {
  conta_bloqueada: { ...AD_SITUATION.conta_bloqueada, label: 'Conta suspensa', hint: 'O Google suspendeu ou cancelou a conta: nada veicula.' },
  com_problema: { ...AD_SITUATION.com_problema, hint: 'O Google não deixa veicular: anúncio reprovado, sem palavra-chave ou configuração errada.' },
  sem_gasto: { ...AD_SITUATION.sem_gasto, label: 'Ativo sem veicular', hint: 'Está ligado, mas não apareceu nenhuma vez nos últimos 2 dias completos nem hoje.' },
  rodando: { ...AD_SITUATION.rodando, hint: 'Está veiculando.' },
  em_analise: { ...AD_SITUATION.em_analise, hint: 'O Google ainda está analisando.' },
  programado: { ...AD_SITUATION.programado },
  encerrado: { ...AD_SITUATION.encerrado },
  sem_conjunto: { ...AD_SITUATION.sem_conjunto, label: 'Sem grupo ativo', hint: 'A campanha está ligada, mas nenhum grupo de anúncios dela está.' },
  campanha_pausada: { ...AD_SITUATION.campanha_pausada, hint: 'O grupo está ligado, mas a campanha está pausada.' },
  pausado: { ...AD_SITUATION.pausado, hint: 'Pausado no Google Ads.' },
  arquivado: { ...AD_SITUATION.arquivado, label: 'Removido', hint: 'Removido no Google Ads.' },
}

/** Ligado no Google e dentro do prazo. */
export const GOOGLE_ACTIVE: AdSituation[] = ['rodando', 'sem_gasto', 'com_problema', 'em_analise', 'conta_bloqueada']

const UNIT: Record<string, string> = {
  WhatsApp: 'WhatsApp', 'Conversas por mensagem': 'conversa', Ligações: 'ligação', Formulários: 'formulário', Leads: 'lead', Compras: 'compra', Carrinhos: 'carrinho',
  'Inícios de compra': 'início de compra', Cadastros: 'cadastro', Agendamentos: 'agendamento', 'Pedidos de orçamento': 'pedido', Rotas: 'rota', 'Visitas à página': 'visita',
  Engajamentos: 'engajamento', Contatos: 'contato', Impressões: 'mil impressões',
}
/** "por conversa", "por formulário"… */
export function googleCostUnit(label: string | null): string {
  return (label && UNIT[label]) || 'conversão'
}

/** Regra de cada cor — fonte: view v_google_account_status. */
export const GOOGLE_STATUS_RULES: { status: 'red' | 'yellow' | 'green' | 'gray'; rules: string[] }[] = [
  {
    status: 'red',
    rules: [
      'Conta suspensa ou cancelada pelo Google',
      'Saldo zerado ou menor que 1 dia de gasto, com campanha ativa',
      'Campanha ativa sem gastar há 2 dias completos',
      'O Google não deixa a campanha veicular, ou todos os anúncios estão reprovados',
      'R$ 100 ou mais em 7 dias (e 2x o custo normal) sem nenhuma conversão',
      'Custo por conversão 2x ou mais que o normal',
      'Todas as campanhas ativas terminam em menos de 24 horas',
    ],
  },
  {
    status: 'yellow',
    rules: [
      'Saldo para menos de 3 dias',
      'Custo por conversão de 30% a 99% acima do normal',
      'Algum anúncio reprovado',
      'Alguma campanha ativa com problema ou sem veicular enquanto outras rodam',
      'Campanha termina em até 3 dias ou terminou nos últimos 7',
      'Gasto do mês passou do orçamento mensal',
    ],
  },
  { status: 'green', rules: ['Está veiculando e nenhuma regra acima disparou'] },
  { status: 'gray', rules: ['Nenhuma campanha ativa ou sem veicular há mais de 14 dias'] },
]
