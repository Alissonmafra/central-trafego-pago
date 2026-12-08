// Confere se algum nome, contato ou identificador REAL sobrou nos dados de demonstração.
import fs from 'node:fs'
import path from 'node:path'
import { query } from './sql-proxy.mjs'
const FIX = path.resolve(import.meta.dirname, '../../docs/fixtures')
const sql = `select json_agg(distinct v) from (
 select name v from report_clients union select name from ad_accounts union select title from gmb_locations union select username from instagram_accounts
 union select name from employees union select email from employees union select facebook_page_name from report_client_instagram
 union select name from google_ads_accounts union select property_name from ga4_properties union select ga_account_name from ga4_properties
 union select meta_account_id from ad_accounts union select customer_id from google_ads_accounts union select property_id::text from ga4_properties
 union select place_id from gmb_locations union select google_location_id from gmb_locations union select primary_phone from gmb_locations
 union select website_uri from gmb_locations union select name from campaigns union select name from google_campaigns union select name from ads
 union select reviewer_display_name from gmb_reviews union select report_token from report_clients union select token from gbp_share_links union select token from report_shares
 union select email from funnel_leads union select name from funnel_leads union select group_name from evolution_groups union select instance_name from evolution_instances
 union select keyword from gmb_search_keywords
) x where v is not null and length(trim(v)) >= 6`
let vals
try { vals = JSON.parse((await query(sql, { limited: false })).trim()) } catch (e) { console.log('ERRO na consulta:', e.message); process.exit(2) }
const real = new Set(vals.map((v) => v.trim().toLowerCase()))
// palavras genéricas que também são valores de demonstração
const generic = new Set(['oportunidades', 'vendas', 'stories', 'longitude', 'hamburgueria', 'churrascaria', 'loja de roupa', 'joalheria', 'proctologista', 'restaurante', 'pizzaria', 'padaria', 'academia', 'imobiliária', 'ótica', 'instagram', 'facebook', 'whatsapp', 'restaurant', 'clínica médica'])
const hits = new Map()
const walk = (v, k, f) => {
  if (typeof v === 'string') { const s = v.trim().toLowerCase(); if (s.length >= 6 && real.has(s) && !generic.has(s)) hits.set(`${k}=${v}`, f); return }
  if (Array.isArray(v)) return v.forEach((x) => walk(x, k, f))
  if (v && typeof v === 'object') for (const [a, b] of Object.entries(v)) { walk(b, a, f); if (real.has(a.toLowerCase()) && !generic.has(a.toLowerCase())) hits.set('chave ' + a, f) }
}
let all = ''
for (const f of fs.readdirSync(FIX)) { if (f.startsWith('_')) continue; const t = fs.readFileSync(path.join(FIX, f), 'utf8'); all += t.toLowerCase() + '\n'; walk(JSON.parse(t), '', f) }
// trechos: nomes de clientes/contas dentro de textos maiores
const names = JSON.parse((await query(`select json_agg(distinct v) from (select name v from report_clients union select name from ad_accounts union select title from gmb_locations union select username from instagram_accounts union select email from employees union select name from employees) x where length(trim(v))>=7`, { limited: false })).trim())
for (const n of names) if (all.includes(n.trim().toLowerCase())) hits.set('trecho ' + n, '')
for (const m of all.match(/\b55\d{10,11}\b|\(\d{2}\)\s?9?\d{4}-\d{4}/g) ?? []) if (!m.startsWith('(00)')) hits.set('telefone ' + m, '')
for (const m of all.match(/https?:\/\/[^"\s]+/g) ?? []) if (!m.startsWith('https://exemplo.com.br')) hits.set('link ' + m.slice(0, 60), '')
console.log(hits.size ? [...hits].slice(0, 80).map(([k, f]) => `VAZOU ${k} ${f}`).join('\n') : `Nenhum dado real encontrado (${real.size} valores conferidos).`)
process.exit(hits.size ? 1 : 0)
