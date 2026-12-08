export type AdSituation = 'rodando' | 'sem_gasto' | 'com_problema' | 'conta_bloqueada' | 'em_analise' | 'programado' | 'encerrado' | 'campanha_pausada' | 'pausado' | 'sem_conjunto' | 'arquivado'

/** Situação real de veiculação (não é o “Ativo” da Meta). Regra em sql/adsets_period_summary.sql. */
export const AD_SITUATION: Record<AdSituation, { label: string; hint: string; className: string; order: number }> = {
  conta_bloqueada: { label: 'Conta bloqueada', hint: 'A Meta bloqueou a conta ou há pagamento pendente: nada veicula.', className: 'border-red-200 bg-red-50 text-red-700', order: 0 },
  com_problema: { label: 'Com problema', hint: 'A Meta apontou um problema na entrega, como anúncio reprovado.', className: 'border-red-200 bg-red-50 text-red-700', order: 1 },
  sem_gasto: { label: 'Ativo sem gastar', hint: 'Está ligado, mas não gasta há pelo menos 2 dias.', className: 'border-amber-200 bg-amber-50 text-amber-700', order: 2 },
  rodando: { label: 'Rodando', hint: 'Está veiculando.', className: 'border-emerald-200 bg-emerald-50 text-emerald-700', order: 3 },
  em_analise: { label: 'Em análise', hint: 'A Meta ainda está analisando.', className: 'border-sky-200 bg-sky-50 text-sky-700', order: 4 },
  programado: { label: 'Programado', hint: 'Começa em uma data futura.', className: 'border-sky-200 bg-sky-50 text-sky-700', order: 5 },
  encerrado: { label: 'Encerrado', hint: 'Passou da data de término e parou de veicular.', className: 'border-zinc-300 bg-zinc-100 text-zinc-700', order: 6 },
  sem_conjunto: { label: 'Sem conjunto ativo', hint: 'A campanha está ligada, mas nenhum conjunto dela está.', className: 'border-amber-200 bg-amber-50 text-amber-700', order: 7 },
  campanha_pausada: { label: 'Campanha pausada', hint: 'O conjunto está ligado, mas a campanha está pausada.', className: 'border-gray-200 bg-gray-50 text-gray-600', order: 8 },
  pausado: { label: 'Pausado', hint: 'Foi pausado na Meta.', className: 'border-gray-200 bg-gray-50 text-gray-600', order: 9 },
  arquivado: { label: 'Arquivado', hint: 'Foi arquivado ou excluído na Meta.', className: 'border-gray-200 bg-gray-50 text-gray-500', order: 10 },
}

/** Ligado hoje, ou que teve gasto no período: é o que interessa ver primeiro. */
export function isRelevant(s: { situacao: AdSituation; spend: number }): boolean {
  return s.spend > 0 || ['rodando', 'sem_gasto', 'com_problema', 'conta_bloqueada', 'em_analise', 'programado'].includes(s.situacao)
}

// Unidade do custo, no singular, a partir do nome do resultado
const COST_UNIT: Record<string, string> = {
  'Conversas iniciadas': 'conversa',
  'Novos contatos por mensagem': 'contato',
  Compras: 'compra',
  Cadastros: 'cadastro',
  Contatos: 'contato',
  Inscrições: 'inscrição',
  'Visitas ao perfil': 'visita ao perfil',
  Seguidores: 'seguidor',
  'Cliques no WhatsApp': 'clique no WhatsApp',
  'Cliques no link': 'clique',
  Engajamentos: 'engajamento',
  'Visualizações de vídeo': 'visualização',
  'Visualizações da página': 'visualização',
  Alcance: 'pessoa',
}
export function costUnit(label: string): string {
  if (label.startsWith('Leads')) return 'lead'
  return COST_UNIT[label] ?? 'resultado'
}
