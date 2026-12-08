// Anonimiza as respostas da API antes de virarem dados de demonstração.
// Regra: nega por padrão. Todo texto é trocado, salvo datas, números e códigos técnicos conhecidos.
const hash = (s) => { let h = 2166136261; for (const ch of String(s)) h = Math.imul(h ^ ch.codePointAt(0), 16777619) >>> 0; return h }
const pick = (pool, s) => pool[hash(s) % pool.length]

const BIZ = ['Padaria Aurora', 'Academia Vértice', 'Clínica Bem Viver', 'Pizzaria Dona Lena', 'Ótica Horizonte', 'Loja Trilha Calçados', 'Imobiliária Porto Alto', 'Studio Flor de Lis', 'Auto Center Pioneiro', 'Restaurante Sabor da Serra', 'Moda Nogueira', 'Pet Shop Amigo Fiel', 'Contábil Exata', 'Hamburgueria Brasa 12', 'Escola Saber Mais', 'Turismo Rota Azul', 'Farmácia Vida Nova', 'Cafeteria Grão Nobre', 'Construtora Alicerce', 'Barbearia Navalha', 'Sorveteria Polar', 'Floricultura Jasmim', 'Mercado Bom Preço', 'Advocacia Prado', 'Joalheria Safira', 'Papelaria Arco-Íris', 'Laboratório Precisão', 'Hotel Vista Verde', 'Bicicletaria Pedal', 'Doceria Mel & Canela']
const SUFIXO = ['', '', ' Centro', ' Prime', ' Vila Nova', ' Express', ' Matriz']
const biz = (v) => pick(BIZ, v) + pick(SUFIXO, 's' + v)
const PEOPLE = ['Ana Ribeiro', 'Bruno Teles', 'Carla Mendes', 'Diego Farias', 'Elaine Prado', 'Fábio Rocha', 'Gisele Nunes', 'Hugo Martins', 'Íris Campos', 'João Batista', 'Karina Lopes', 'Lucas Vieira', 'Marta Siqueira', 'Nilo Castro', 'Olívia Pinto', 'Paulo Freitas', 'Renata Dias', 'Sérgio Alves', 'Tânia Moura', 'Vitor Leal']
const CAMP = ['[Engajamento] [WhatsApp] Captação', '[Leads] [Site] Formulário', '[Vendas] [Cardápio] Ofertas', '[Engajamento] [Seguidores] Perfil', '[Leads] [Formulário] Orçamento', '[Tráfego] [Site] Institucional', '[Remarketing] [WhatsApp] Interessados', '[Vendas] [Site] Promoção do mês']
const ADSET = ['Público aberto | 25-55', 'Interesses | região', 'Semelhante 1%', 'Remarketing 30 dias', 'Clientes | lista', 'Cidade + 15 km']
const AD = ['Vídeo depoimento 01', 'Imagem oferta 02', 'Carrossel produtos', 'Vídeo bastidores', 'Imagem institucional', 'Vídeo pergunta e resposta']
const CITY = ['Vila Serena', 'Campo Belo', 'Porto Claro', 'Monte Verde', 'Santa Aurora']
const KW = ['padaria perto de mim', 'academia no centro', 'pizzaria delivery', 'ótica em vila serena', 'loja de calçados', 'restaurante self service', 'clínica médica', 'imobiliária casas à venda', 'hamburgueria artesanal', 'pet shop banho e tosa', 'contador para mei', 'hotel com piscina']
const REVIEW = ['Atendimento excelente, voltarei com certeza!', 'Muito bom, ambiente agradável e equipe atenciosa.', 'Gostei bastante, só demorou um pouco para atender.', 'Produto de qualidade e preço justo.', 'A entrega atrasou, mas resolveram rápido.', 'Recomendo! Equipe nota 10.']
const REPLY = ['Muito obrigado pela avaliação! Ficamos felizes em atender você e esperamos a sua próxima visita.', 'Agradecemos o retorno. Vamos melhorar esse ponto, conte com a nossa equipe!']
const TEXT = ['Texto de exemplo usado apenas para ilustrar a documentação.', 'Conteúdo de demonstração: os dados desta tela são fictícios.', 'Exemplo de mensagem para mostrar como a informação aparece na tela.', 'Descrição fictícia do negócio, com serviços e área de atendimento.']
const POST = ['Novidade na loja! Venha conhecer a nova coleção e aproveite as condições especiais desta semana.', 'Bateu a fome? Temos pratos preparados na hora. Faça seu pedido e receba em casa.', 'Agende sua visita e conheça nossos serviços de perto. Esperamos por você!']
const CAT = ['Padaria', 'Academia', 'Restaurante', 'Ótica', 'Loja de calçados', 'Clínica médica', 'Pizzaria', 'Imobiliária']
const REASON = ['Saldo zerado', 'Custo por resultado 45% acima do normal (R$ 8,20 → R$ 11,90)', 'Período da campanha terminou em 20/11', 'Pagamento pendente na Meta', 'R$ 120 em 7 dias sem nenhum resultado']
const GREASON = ['Custo por conversão 45% acima do normal (R$ 18,20 → R$ 26,40)', 'Gasto do mês passou do orçamento (112%)', '1 campanha ativa sem veicular', 'Saldo para cerca de 2,4 dias']
const RECO = ['Aumentar em 20% o orçamento da campanha com menor custo por resultado.', 'Renovar os criativos com frequência acima de 3.', 'Pausar o conjunto com custo acima do normal e testar novo público.', 'Conferir o saldo da conta antes do fim de semana.']

// textos técnicos que podem aparecer como estão
const SAFE_KEY = /(^|_)(status|type|state|objective|channel|network|severity|metric|currency|currency_code|date|day|month|week|hour|time|level|goal|tag|band|tone|language|locale|color|platform|gender|age|age_range|device|position|bidding|bidding_strategy|mode|indicator|result_label|result_source|source|medium|period|category|criterion_key|topic_type|media_type|content_type|job_type|action_type|band|role|model|funding_type|audience|event_type|time_zone|unit|freq|frequency|kind|weekday|match_type|star_rating|plan|stage|etapa|origem|canal|grupo|situacao|nivel|health|plataforma|situacao_motivos)$|_at$|_date$|^(key|band|status)$/i
const TECH = /^(\d{4}-\d{2}(-\d{2})?([T ].*)?|-?\d+(\.\d+)?|#[0-9a-f]{3,8}|true|false|pt-BR|BRL|USD|-?\d{1,2}:\d{2}.*|\d{1,2}-\d{1,2}|\d{2}\+)$/
// nome próprio nunca é tratado como código técnico, mesmo em MAIÚSCULAS ou com _
const NAMEKEY = /(^|_|[a-z])(name|username|title|handle|label|instance|page|author|actor|business|owner|caption|keyword|text|summary|body|subject|client|cliente)$|_name$|^nome/i
// código em maiúsculas/snake_case só passa em chave técnica; sem isso, nome de campanha escaparia
const CODE = /^([A-Z0-9]+(_[A-Z0-9]+)*|[a-z]+(_[a-z0-9]+)*)$/
const TECHKEY = /(goal|objective|type|status|state|destination|format|placement|position|category|level|indicator|event|metric|key|channel|network|tag|band|severity|source|medium|mode|unit|canal|role|platform|device|gender|stage|kind|tone|objetivo)$/i
const MONEY = /(orcamento|restante|media_dia|necessario_dia|spend|cost|cpc|cpm|cpr|cpa|cpl|value|budget|balance|revenue|price|valor|gasto|custo|amount|investimento|receita|venda_valor|ticket)/i
const IMG = /(image|thumb|photo|picture|avatar|logo|media_url|preview|video|cover|full_picture|url_img|foto)/i

const cache = new Map()
export const reverse = new Map()
const rev = (fake, real) => { reverse.set(fake, real); return fake }
function fakeString(key, v, ctx) {
  const k = key.toLowerCase()
  if (v === '') return v
  if (/reason/.test(k)) return pick(/google/.test(ctx) ? GREASON : REASON, v)
  if (/^https?:|^data:|^\/\//.test(v)) return IMG.test(k) || /\.(jpe?g|png|webp|gif|mp4)/i.test(v) ? `/help/demo/foto-${1 + (hash(v) % 6)}.svg` : 'https://exemplo.com.br/'
  if (/^[\w.-]+\.(com|com\.br|net|org|app|br)(\/.*)?$/i.test(v) && !/google|facebook|instagram|youtube|bing|whatsapp/i.test(v)) return 'site-exemplo.com.br'
  if (/^utm_/.test(k)) return k === 'utm_source' || k === 'utm_medium' ? v : 'campanha_demo_' + (hash(v) % 9)
  if (/token|secret|password|hash|apikey|api_key/.test(k)) return 'demo' + (hash(v) % 9999)
  if (/e-?mail/.test(k) || /@[\w-]+\./.test(v)) return pick(PEOPLE, v).split(' ')[0].toLowerCase().normalize('NFD').replace(/[^a-z]/g, '') + '@exemplo.com.br'
  if (/phone|whats|telefone|celular|jid|destination_id|remote/.test(k)) return '(00) 90000-' + String(1000 + (hash(v) % 8999))
  if (/(^|_)(id|ids|name_id)$|place_id|external|google_.*name|google_review|resource/.test(k) && !/ /.test(v)) return rev(/^\d+$/.test(v) ? String(hash(v)).padStart(v.length, '7').slice(0, v.length) : 'demo-' + hash(v).toString(36), v)
  if (/^\d{8,}$/.test(v)) return String(hash(v)).padStart(v.length, '7').slice(0, v.length)
  if (NAMEKEY.test(k) ? /^\d{4}-\d{2}/.test(v) : (SAFE_KEY.test(k) && v.length < 60 && !/@/.test(v)) || TECH.test(v) || (CODE.test(v) && TECHKEY.test(k) && !/campaign|adset|ad_?name/.test(k))) return v
  const m = k + '|' + v
  if (cache.has(m)) return cache.get(m)
  let out
  if (/^campanha$/.test(k) || /campaign/.test(k) || (k === 'name' && /campaign/.test(ctx))) out = pick(CAMP, v)
  else if (/adset|ad_group|conjunto/.test(k) || (k === 'nome' && /ad_schedules/.test(ctx))) out = pick(ADSET, v)
  else if (/(^|_)ad_name|creative|anuncio/.test(k)) out = pick(AD, v)
  else if (/username|handle/.test(k)) out = biz(v).toLowerCase().normalize('NFD').replace(/[^a-z]+/g, '.').replace(/\.$/, '')
  else if (/reviewer|employee|author|actor|lead|person|contact|requested_by|owner|assigned|nome|user/.test(k) || (k === 'name' && /employee|lead|review/.test(ctx))) out = pick(PEOPLE, v)
  else if (/keyword|query|term|palavra|busca|search/.test(k)) out = pick(KW, v)
  else if (/city|locality|cidade|region|bairro|neighborhood|administrative/.test(k)) out = pick(CITY, v)
  else if (/address|street|endereco|logradouro/.test(k)) out = 'Rua das Acácias, ' + (10 + (hash(v) % 900))
  else if (/categor/.test(k)) out = pick(CAT, v)
  else if (/reply|resposta|draft/.test(k)) out = pick(REPLY, v)
  else if (/comment|review|avaliacao|quote/.test(k)) out = pick(REVIEW, v)
  else if (/caption|summary|post|legenda/.test(k) && v.length > 30) out = pick(POST, v)
  else if (/recommend|action|acao|items|priorit|insight|highlight/.test(k)) out = pick(RECO, v)
  else if (/^(title|name)$|_title$|_name$/.test(k)) out = biz(v)
  else if (v.length > 60) out = pick(TEXT, v)
  else out = biz(v)
  cache.set(m, out)
  return out
}
// limpeza de arquivos já gravados: código em chave que não é técnica
export const cleanName = (k, v, ctx) => (CODE.test(v) && /_/.test(v) && v.length > 8 && !TECHKEY.test(k) && !SAFE_KEY.test(k) && !/(^|_)id$/.test(k) && !/^utm_|^demo/.test(k) && !REFERENCE.test(ctx) ? fakeString(/campaign|secondary/i.test(k) ? 'campaign_name' : k + '_name', v, ctx) : v)
// tabelas de referência do próprio sistema: não têm dado de cliente
const REFERENCE = /gbp_criteria|gbp_category_catalog|criteria/
export function anon(v, key = '', ctx = '') {
  if (v === null && /^(lat|latitude)$/i.test(key)) return -22.9
  if (v === null && /^(lng|longitude)$/i.test(key)) return -47.06
  // nome do resultado (Conversas iniciadas, Leads…): sem o evento personalizado do cliente
  if (((/official|other_results|conversion_breakdown/.test(ctx) && key === 'label') || key === 'result_label') && typeof v === 'string') return v.startsWith('Leads (') ? 'Leads' : v.startsWith('Evento ') ? 'Conversões' : v
  if (REFERENCE.test(ctx) && /^(key|name|why|category|gcid|display_name|criterion_key)$/.test(key)) return v
  if (v === null || typeof v === 'boolean') return v
  if (typeof v === 'number') {
    if (/(^|_)(lat|lng|latitude|longitude|lon)$/i.test(key)) return /lat/i.test(key) ? -22.9 + (hash(v) % 400) / 10000 : -47.06 + (hash(v) % 400) / 10000
    if (MONEY.test(key) && !/_count|_id$|count$|^pct/.test(key)) return Math.round(v * 73.7) / 100
    return v
  }
  if (typeof v === 'string') return fakeString(key, v, ctx)
  // listas de frases (análises da IA) ficam curtas para a foto mostrar o resto da tela
  if (Array.isArray(v) && v.length > 3 && v.every((x) => typeof x === 'string' && x.length > 30)) v = v.slice(0, 3)
  if (Array.isArray(v)) return v.map((x) => anon(x, key, ctx))
  const out = {}
  for (const [k, x] of Object.entries(v)) {
    const nk = /^[\w.$-]{1,60}$/.test(k) ? k : fakeString('keyword', k, ctx)
    out[nk] = anon(x, k, ctx + ' ' + key)
  }
  return out
}
