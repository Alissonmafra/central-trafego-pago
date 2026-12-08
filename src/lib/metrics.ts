/**
 * Camada central de métricas — seções 46-48 do briefing.
 * Toda métrica exibida no sistema deve ser descrita aqui: nome, formato e
 * direção (se subir é bom ou ruim). Nenhum componente deve decidir isso
 * por conta própria.
 */

export type MetricFormat = 'currency' | 'percentage' | 'integer' | 'decimal'
export type MetricDirection = 'higherIsBetter' | 'lowerIsBetter' | 'neutral'

export interface MetricDefinition {
  key: string
  label: string
  description: string
  format: MetricFormat
  direction: MetricDirection
}

export const METRICS: Record<string, MetricDefinition> = {
  spend: {
    key: 'spend',
    label: 'Investimento',
    description: 'Total investido em mídia no período.',
    format: 'currency',
    direction: 'neutral',
  },
  results: {
    key: 'results',
    label: 'Resultados',
    description: 'Soma dos resultados (leads, conversas, compras etc.) reportados pela Meta no período.',
    format: 'decimal',
    direction: 'higherIsBetter',
  },
  cost_per_result: {
    key: 'cost_per_result',
    label: 'Custo por resultado',
    description: 'Investimento dividido pelos resultados do período.',
    format: 'currency',
    direction: 'lowerIsBetter',
  },
  ctr: {
    key: 'ctr',
    label: 'CTR',
    description: 'Percentual de impressões que geraram clique no link (não conta curtida/comentário/reação — auditoria de 2026-08-31 definiu cliques no link como padrão do sistema).',
    format: 'percentage',
    direction: 'higherIsBetter',
  },
  cpc: {
    key: 'cpc',
    label: 'CPC',
    description: 'Custo médio por clique no link (mesma base do CTR — não cliques totais).',
    format: 'currency',
    direction: 'lowerIsBetter',
  },
  cpm: {
    key: 'cpm',
    label: 'CPM',
    description: 'Custo médio a cada 1.000 impressões.',
    format: 'currency',
    direction: 'lowerIsBetter',
  },
  impressions: {
    key: 'impressions',
    label: 'Impressões',
    description: 'Número de vezes que os anúncios foram exibidos.',
    format: 'integer',
    direction: 'neutral',
  },
  clicks: {
    key: 'clicks',
    label: 'Cliques',
    description: 'Número de cliques nos anúncios.',
    format: 'integer',
    direction: 'higherIsBetter',
  },
  reach: {
    key: 'reach',
    label: 'Alcance',
    description: 'Número de pessoas únicas alcançadas.',
    format: 'integer',
    direction: 'neutral',
  },
  hookRate: {
    key: 'hookRate',
    label: 'Hook Rate',
    description:
      'Percentual estimado de impressões que geraram uma visualização mínima de 3 segundos do vídeo. Fórmula: reproduções de vídeo ÷ impressões. Indica se os primeiros segundos do criativo chamam atenção.',
    format: 'percentage',
    direction: 'higherIsBetter',
  },
  holdRate: {
    key: 'holdRate',
    label: 'Hold Rate',
    description:
      'Percentual das visualizações iniciais que continuaram até o ThruPlay (15s ou o vídeo inteiro, o que for menor). Fórmula: ThruPlay ÷ reproduções de vídeo. Indica retenção após o gancho inicial.',
    format: 'percentage',
    direction: 'higherIsBetter',
  },
  frequency: {
    key: 'frequency',
    label: 'Frequência',
    description: 'Média de vezes que cada pessoa alcançada viu o anúncio. Valores altos (acima de ~3,5) podem indicar fadiga de criativo.',
    format: 'decimal',
    direction: 'lowerIsBetter',
  },
  landing_page_views: {
    key: 'landing_page_views',
    label: 'Visualizações da página de destino',
    description: 'Número de vezes que o site de destino carregou após o clique no anúncio (só se aplica a anúncios com link para site).',
    format: 'integer',
    direction: 'higherIsBetter',
  },
  cost_per_lpv: {
    key: 'cost_per_lpv',
    label: 'Custo por visualização da página',
    description: 'Investimento dividido pelas visualizações da página de destino no período.',
    format: 'currency',
    direction: 'lowerIsBetter',
  },
  connectRate: {
    key: 'connectRate',
    label: 'Connect Rate',
    description:
      'Visualizações da página de destino ÷ cliques ÚNICOS no link × 100 (não cliques totais). Mede quantas das pessoas que clicaram de fato chegaram na página. Nunca válido acima de 100% — se passar, indica dado de origem, período ou nível de entidade inconsistente entre numerador e denominador.',
    format: 'percentage',
    direction: 'higherIsBetter',
  },
  // Google Ads — seção 8 do briefing do módulo Google Ads
  google_conversions: {
    key: 'google_conversions',
    label: 'Conversões',
    description: 'Conversões configuradas e atribuídas no Google Ads no período.',
    format: 'decimal',
    direction: 'higherIsBetter',
  },
  google_conversion_rate: {
    key: 'google_conversion_rate',
    label: 'Taxa de conv. (cliques)',
    description: 'Conversões dividido por cliques × 100. Não confundir com taxa de conversão por interação.',
    format: 'percentage',
    direction: 'higherIsBetter',
  },
  google_cost_per_conversion: {
    key: 'google_cost_per_conversion',
    label: 'Custo / conv.',
    description: 'Investimento dividido pelas conversões do período.',
    format: 'currency',
    direction: 'lowerIsBetter',
  },
  google_conversions_value: {
    key: 'google_conversions_value',
    label: 'Valor de conversão',
    description: 'Soma do valor atribuído às conversões no período, quando o cliente rastreia valor.',
    format: 'currency',
    direction: 'higherIsBetter',
  },
  google_roas: {
    key: 'google_roas',
    label: 'ROAS',
    description: 'Valor de conversão dividido pelo investimento. Só se aplica a contas com valor de conversão rastreado.',
    format: 'decimal',
    direction: 'higherIsBetter',
  },
  search_top_impression_share: {
    key: 'search_top_impression_share',
    label: 'IS parte sup. pesq.',
    description: 'Parcela de impressões na parte superior da Pesquisa (Search).',
    format: 'percentage',
    direction: 'higherIsBetter',
  },
  search_absolute_top_impression_share: {
    key: 'search_absolute_top_impression_share',
    label: 'IS 1ª posição pesq.',
    description: 'Parcela de impressões na primeira posição absoluta da Pesquisa.',
    format: 'percentage',
    direction: 'higherIsBetter',
  },
  search_rank_lost_top_impression_share: {
    key: 'search_rank_lost_top_impression_share',
    label: 'IS perd. parte sup. pesq. (class.)',
    description:
      'Percentual estimado de oportunidades de exibição na parte superior da Pesquisa perdidas por fatores relacionados à classificação do anúncio (Ad Rank).',
    format: 'percentage',
    direction: 'lowerIsBetter',
  },
  google_views: {
    key: 'google_views',
    label: 'Visualizações',
    description: 'Número de visualizações do vídeo (métrica "Interações" do Google Ads, que para campanhas de vídeo representa a visualização).',
    format: 'integer',
    direction: 'higherIsBetter',
  },
  google_view_rate: {
    key: 'google_view_rate',
    label: 'Taxa de visualização',
    description: 'Visualizações dividido por impressões.',
    format: 'percentage',
    direction: 'higherIsBetter',
  },
  google_cpv: {
    key: 'google_cpv',
    label: 'CPV médio',
    description: 'Custo médio por visualização do vídeo.',
    format: 'currency',
    direction: 'lowerIsBetter',
  },
  google_active_view_cpm: {
    key: 'google_active_view_cpm',
    label: 'CPM médio visível',
    description: 'Custo por mil impressões visíveis (Active View), quando mensurável.',
    format: 'currency',
    direction: 'lowerIsBetter',
  },
  google_unique_users: {
    key: 'google_unique_users',
    label: 'Usuários exclusivos',
    description: 'Número estimado de pessoas únicas alcançadas no período.',
    format: 'integer',
    direction: 'neutral',
  },
  google_avg_frequency: {
    key: 'google_avg_frequency',
    label: 'Freq. méd. impr. / usuário',
    description: 'Média de vezes que cada usuário único viu o anúncio no período.',
    format: 'decimal',
    direction: 'neutral',
  },
  search_budget_lost_top_impression_share: {
    key: 'search_budget_lost_top_impression_share',
    label: 'IS perd. parte sup. pesq. (orçam.)',
    description: 'Percentual estimado de oportunidades de exibição na parte superior da Pesquisa perdidas por limitação de orçamento.',
    format: 'percentage',
    direction: 'lowerIsBetter',
  },
  ga4_sessions: {
    key: 'ga4_sessions',
    label: 'Sessões',
    description: 'Total de sessões iniciadas no site/app no período (GA4).',
    format: 'integer',
    direction: 'neutral',
  },
  ga4_users: {
    key: 'ga4_users',
    label: 'Usuários ativos',
    description: 'Usuários únicos ativos no período (GA4).',
    format: 'integer',
    direction: 'neutral',
  },
  ga4_new_users: {
    key: 'ga4_new_users',
    label: 'Novos usuários',
    description: 'Usuários que interagiram com o site/app pela primeira vez no período (GA4).',
    format: 'integer',
    direction: 'neutral',
  },
  ga4_engagement_rate: {
    key: 'ga4_engagement_rate',
    label: 'Taxa de engajamento',
    description: 'Percentual de sessões engajadas (duração ≥10s, ≥1 conversão, ou ≥2 visualizações de página) — GA4.',
    format: 'percentage',
    direction: 'higherIsBetter',
  },
  ga4_key_events: {
    key: 'ga4_key_events',
    label: 'Eventos-chave',
    description: 'Total de eventos marcados como chave (equivalente a conversões) no GA4 no período.',
    format: 'decimal',
    direction: 'higherIsBetter',
  },
  ga4_revenue: {
    key: 'ga4_revenue',
    label: 'Receita',
    description: 'Receita total atribuída no GA4 no período, quando o site rastreia transações de e-commerce.',
    format: 'currency',
    direction: 'higherIsBetter',
  },
  ga4_avg_session_duration: {
    key: 'ga4_avg_session_duration',
    label: 'Tempo médio de engajamento/sessão',
    description: 'Soma do tempo de engajamento dividida pela soma de sessões do período (nunca a média das médias diárias) — segundos (GA4).',
    format: 'decimal',
    direction: 'higherIsBetter',
  },
  ga4_events_per_session: {
    key: 'ga4_events_per_session',
    label: 'Eventos por sessão',
    description: 'Contagem total de eventos dividida pela soma de sessões do período — mede profundidade de comportamento (GA4).',
    format: 'decimal',
    direction: 'higherIsBetter',
  },
  ga4_screen_page_views: {
    key: 'ga4_screen_page_views',
    label: 'Visualizações',
    description: 'Total de visualizações de página/tela no período (GA4).',
    format: 'integer',
    direction: 'higherIsBetter',
  },
  ga4_views_per_session: {
    key: 'ga4_views_per_session',
    label: 'Visualizações por sessão',
    description: 'Visualizações de página dividida pela soma de sessões do período (GA4).',
    format: 'decimal',
    direction: 'higherIsBetter',
  },
  ga4_event_count: {
    key: 'ga4_event_count',
    label: 'Contagem de eventos',
    description: 'Total de eventos disparados no período, de todos os tipos (GA4).',
    format: 'integer',
    direction: 'neutral',
  },
  gmb_total_views: {
    key: 'gmb_total_views',
    label: 'Total de visualizações',
    description: 'Impressões do perfil no Google Pesquisa + Google Maps, desktop e móvel somados (Perfil de Empresa).',
    format: 'integer',
    direction: 'higherIsBetter',
  },
  gmb_search_views: {
    key: 'gmb_search_views',
    label: 'Visualizações de pesquisa',
    description: 'Impressões do perfil no Google Pesquisa (Perfil de Empresa).',
    format: 'integer',
    direction: 'higherIsBetter',
  },
  gmb_maps_views: {
    key: 'gmb_maps_views',
    label: 'Visualizações no Maps',
    description: 'Impressões do perfil no Google Maps (Perfil de Empresa).',
    format: 'integer',
    direction: 'higherIsBetter',
  },
  gmb_total_actions: {
    key: 'gmb_total_actions',
    label: 'Total de ações',
    description: 'Ligações + cliques no site + solicitações de rota + agendamentos, somados (Perfil de Empresa).',
    format: 'integer',
    direction: 'higherIsBetter',
  },
  gmb_website_clicks: {
    key: 'gmb_website_clicks',
    label: 'Cliques em website',
    description: 'Vezes que o botão de site do perfil foi clicado (Perfil de Empresa).',
    format: 'integer',
    direction: 'higherIsBetter',
  },
  gmb_call_clicks: {
    key: 'gmb_call_clicks',
    label: 'Ligações',
    description: 'Vezes que o botão de ligar do perfil foi clicado (Perfil de Empresa).',
    format: 'integer',
    direction: 'higherIsBetter',
  },
  gmb_direction_requests: {
    key: 'gmb_direction_requests',
    label: 'Solicitações de rotas',
    description: 'Vezes que alguém pediu rotas até o endereço pelo perfil (Perfil de Empresa).',
    format: 'integer',
    direction: 'higherIsBetter',
  },
  gmb_bookings: {
    key: 'gmb_bookings',
    label: 'Agendamentos',
    description: 'Reservas feitas direto pelo perfil via "Reservar com o Google" (Perfil de Empresa).',
    format: 'integer',
    direction: 'higherIsBetter',
  },
}

export function formatMetricValue(value: number | null | undefined, format: MetricFormat, currency = 'BRL'): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—'
  switch (format) {
    case 'currency':
      return value.toLocaleString('pt-BR', { style: 'currency', currency: currency || 'BRL' })
    case 'percentage':
      return value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '%'
    case 'integer':
      return Math.round(value).toLocaleString('pt-BR')
    case 'decimal':
      return value.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 2 })
  }
}

/** Retorna 'good' | 'bad' | 'neutral' dado a variação percentual e a direção da métrica. */
export function evaluateChange(deltaPct: number | null, direction: MetricDirection): 'good' | 'bad' | 'neutral' {
  if (deltaPct === null || deltaPct === undefined || direction === 'neutral') return 'neutral'
  if (Math.abs(deltaPct) < 0.5) return 'neutral'
  const isUp = deltaPct > 0
  if (direction === 'higherIsBetter') return isUp ? 'good' : 'bad'
  return isUp ? 'bad' : 'good'
}

/**
 * Validador central de percentual — auditoria de métricas Meta Ads de 2026-08-31.
 *
 * Antes, Hook Rate/Hold Rate/Retenção eram "clampados" em [0,100] com Math.min/max quando o
 * cálculo bruto passava de 100% — isso ESCONDIA o problema real (dado de origem errado, período
 * errado ou nível de entidade errado) em vez de sinalizar. Essa função nunca inventa um valor:
 * se o percentual bruto está fora de [0,100], `valid` vem `false` e `value` vem `null` — quem
 * consome decide se mostra "—" ou registra a inconsistência, mas nunca herda um número mentiroso.
 */
export type PercentageReason = 'MISSING_DATA' | 'ZERO_OR_NEGATIVE_DENOMINATOR' | 'PERCENTAGE_BELOW_0' | 'PERCENTAGE_ABOVE_100'

export interface ValidatedPercentage {
  value: number | null
  rawValue: number | null
  valid: boolean
  reason: PercentageReason | null
}

export function calculatePercentage(
  numerator: number | null | undefined,
  denominator: number | null | undefined,
): ValidatedPercentage {
  const num = numerator ?? null
  const den = denominator ?? null
  if (num == null || den == null) {
    return { value: null, rawValue: null, valid: false, reason: 'MISSING_DATA' }
  }
  if (den <= 0) {
    return { value: null, rawValue: null, valid: false, reason: 'ZERO_OR_NEGATIVE_DENOMINATOR' }
  }
  const raw = (num / den) * 100
  if (raw < 0) {
    return { value: null, rawValue: raw, valid: false, reason: 'PERCENTAGE_BELOW_0' }
  }
  if (raw > 100) {
    return { value: null, rawValue: raw, valid: false, reason: 'PERCENTAGE_ABOVE_100' }
  }
  return { value: raw, rawValue: raw, valid: true, reason: null }
}

/**
 * Hook Rate, Hold Rate, Taxa de Retenção e Connect Rate — fórmulas centralizadas aqui (seções
 * 24-26 do briefing original + auditoria de 2026-08-31), não espalhadas pelos componentes.
 * Retornam `number | null` (não o objeto `ValidatedPercentage` completo) pra manter compatível
 * com todo componente existente que já trata `null` como "—" — mas o `null` agora significa
 * "dado inconsistente ou insuficiente", nunca mais um número clampado escondendo o problema.
 * Use `calculatePercentage` diretamente quando precisar do motivo (`reason`) pra exibir/logar.
 */

/** Hook Rate = reprodução do vídeo por no mínimo 3s (action_type `video_view`) ÷ impressões. */
export function computeHookRate(videoPlays: number | null, impressions: number | null): number | null {
  return calculatePercentage(videoPlays, impressions).value
}

/** Hold Rate = ThruPlay (15s ou vídeo completo, se mais curto) ÷ reproduções de 3s. */
export function computeHoldRate(videoThruplay: number | null, videoPlays: number | null): number | null {
  return calculatePercentage(videoThruplay, videoPlays).value
}

/** Taxa de retenção = reproduções de 100% do vídeo ÷ reproduções de no mínimo 3s. */
export function computeRetentionRate(videoP100: number | null, videoPlays: number | null): number | null {
  return calculatePercentage(videoP100, videoPlays).value
}

/** Connect Rate ("Taxa de Conexão") = visualizações da página de destino ÷ cliques ÚNICOS no
 * link. Definição oficial do sistema (auditoria de 2026-08-31) — nunca usar cliques totais no
 * link aqui, só o clique único (deduplicado por pessoa). */
export function computeConnectRate(landingPageViews: number | null, uniqueLinkClicks: number | null): number | null {
  return calculatePercentage(landingPageViews, uniqueLinkClicks).value
}

export function pctChange(current: number | null | undefined, previous: number | null | undefined): number | null {
  if (current === null || current === undefined || previous === null || previous === undefined) return null
  if (previous === 0) return current === 0 ? 0 : null
  return ((current - previous) / previous) * 100
}
