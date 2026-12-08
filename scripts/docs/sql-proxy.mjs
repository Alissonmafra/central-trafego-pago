// Traduz as chamadas da tela (PostgREST) para SQL SOMENTE LEITURA. Usado só por `npm run docs:dados`.
import { execFile } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const KEY = path.join(os.homedir(), '.ssh/vps_key')
const HOST = 'root@SEU_IP_DA_VPS'
const REMOTE = `docker exec -i $(docker ps --format '{{.Names}}' | grep '^portainer_postgres') psql -U postgres -d meta_ads_bi -v ON_ERROR_STOP=1 -qAt`
const CTRL = path.join(os.tmpdir(), 'central-docs-ssh-%r@%h')

let running = 0
const waiting = []
/** no máximo 4 consultas ao mesmo tempo, com nova tentativa se o SSH recusar a sessão */
export async function query(sql, opt) {
  while (running >= 4) await new Promise((r) => waiting.push(r))
  running++
  try {
    for (let i = 0; ; i++) { try { return await run(sql, opt) } catch (e) { if (i > 3 || !/mux|session|Connection/i.test(e.message)) throw e; await new Promise((r) => setTimeout(r, 1500)) } }
  } finally { running--; waiting.shift()?.() }
}
function run(sql, { limited = true } = {}) {
  const full = limited
    ? `BEGIN READ ONLY; SET LOCAL statement_timeout='40s'; SET LOCAL ROLE meta_ads_bi_writer; DO $x$ BEGIN PERFORM set_config('request.jwt.claims','{"employee_id":1,"is_admin":true,"role":"meta_ads_bi_writer"}',true); END $x$; ${sql}; ROLLBACK;`
    : `BEGIN READ ONLY; ${sql}; ROLLBACK;`
  return new Promise((resolve, reject) => {
    const p = execFile('ssh', ['-i', KEY, '-o', 'ControlMaster=auto', '-o', `ControlPath=${CTRL}`, '-o', 'ControlPersist=120', HOST, REMOTE], { maxBuffer: 256e6 }, (e, out, err) => (e ? reject(new Error(err.slice(0, 400))) : resolve(out)))
    p.stdin.end(full + '\n')
  })
}
let FK = null
async function fks() {
  if (!FK) FK = JSON.parse(await query(`select json_agg(json_build_object('t',c.conrelid::regclass::text,'c',a.attname,'r',c.confrelid::regclass::text,'rc',b.attname)) from pg_constraint c join pg_attribute a on a.attrelid=c.conrelid and a.attnum=c.conkey[1] join pg_attribute b on b.attrelid=c.confrelid and b.attnum=c.confkey[1] where c.contype='f' and array_length(c.conkey,1)=1`, { limited: false }))
  return FK
}
const id = (s) => { if (!/^[A-Za-z_][\w]*$/.test(s)) throw new Error('identificador inválido: ' + s); return `"${s}"` }
const lit = (s) => `'${String(s).replace(/'/g, "''")}'`
const col = (s, t) => { const parts = s.split(/(->>|->)/); let r = `${t}.${id(parts[0])}`; for (let i = 1; i < parts.length; i += 2) r += parts[i] + lit(parts[i + 1]); return r }
function splitTop(s) { const out = []; let d = 0, cur = ''; for (const ch of s) { if (ch === '(') d++; if (ch === ')') d--; if (ch === ',' && d === 0) { out.push(cur); cur = '' } else cur += ch } if (cur) out.push(cur); return out }
let n = 0
async function cols(select, table, t) {
  const out = []
  for (const raw of splitTop(select || '*')) {
    const m = raw.trim().match(/^(?:(\w+):)?(\w+)(?:!(\w+))?\((.*)\)$/s)
    if (!m) {
      const [alias, c] = raw.includes(':') && !raw.includes('::') ? raw.split(':') : [null, raw.trim()]
      out.push(c === '*' ? `${t}.*` : `${col(c, t)} AS ${id(alias ?? c.split(/->>?/).pop())}`)
      continue
    }
    const [, alias, rel, , inner] = m
    const a = `e${++n}`
    const all = await fks()
    const one = all.find((f) => f.t === table && f.r === rel)
    const many = all.find((f) => f.t === rel && f.r === table)
    const innerCols = await cols(inner, rel, a)
    if (one) out.push(`(SELECT row_to_json(z) FROM (SELECT ${innerCols} FROM ${id(rel)} ${a} WHERE ${a}.${id(one.rc)} = ${t}.${id(one.c)} LIMIT 1) z) AS ${id(alias ?? rel)}`)
    else if (many) out.push(`(SELECT coalesce(json_agg(z),'[]'::json) FROM (SELECT ${innerCols} FROM ${id(rel)} ${a} WHERE ${a}.${id(many.c)} = ${t}.${id(many.rc)}) z) AS ${id(alias ?? rel)}`)
    else throw new Error(`sem relação ${table} -> ${rel}`)
  }
  return out.join(', ')
}
function filter(k, v, t) {
  let neg = false
  if (v.startsWith('not.')) { neg = true; v = v.slice(4) }
  const i = v.indexOf('.'), op = v.slice(0, i), val = v.slice(i + 1), c = col(k, t)
  const OPS = { eq: '=', neq: '<>', gt: '>', gte: '>=', lt: '<', lte: '<=', like: 'LIKE', ilike: 'ILIKE' }
  let r
  if (OPS[op]) r = `${c} ${OPS[op]} ${lit(/like/.test(op) ? val.replace(/\*/g, '%') : val)}`
  else if (op === 'is') r = `${c} IS ${{ null: 'NULL', true: 'TRUE', false: 'FALSE' }[val]}`
  else if (op === 'in') { const items = val.slice(1, -1).match(/"[^"]*"|[^,]+/g) ?? []; r = items.length ? `${c}::text IN (${items.map((x) => lit(x.replace(/^"|"$/g, ''))).join(',')})` : 'FALSE' }
  else throw new Error('operador ' + op)
  return neg ? `NOT (${r})` : r
}
/** Devolve o JSON que a API devolveria. */
export async function answer(method, url, body) {
  const u = new URL(url)
  const p = u.pathname.replace(/^\/api\//, '')
  if (p.startsWith('rpc/')) {
    const fn = p.slice(4)
    const args = Object.entries(body ? JSON.parse(body) : {}).map(([k, v]) => `${id(k)} := ${v === null ? 'NULL' : typeof v === 'number' || typeof v === 'boolean' ? v : Array.isArray(v) ? lit('{' + v.join(',') + '}') : lit(typeof v === 'object' ? JSON.stringify(v) : v)}`)
    const kind = (await query(`select p.proretset::text||','||(t.typtype='c')::text||','||(p.provolatile)::text from pg_proc p join pg_type t on t.oid=p.prorettype where p.proname=${lit(fn)} limit 1`, { limited: false })).trim().split(',')
    const call = `${id(fn)}(${args.join(', ')})`
    const out = kind[0] === 'true' ? await query(`SELECT coalesce(json_agg(x),'[]'::json) FROM ${call} x`) : await query(`SELECT coalesce(to_json(${call}),'null'::json)`)
    return JSON.parse(out.trim() || 'null')
  }
  const q = u.searchParams
  const where = [], t = 't'
  for (const [k, v] of q) {
    if (['select', 'order', 'limit', 'offset', 'on_conflict', 'columns'].includes(k)) continue
    if (k === 'or') { where.push('(' + splitTop(v.slice(1, -1)).map((x) => { const i = x.indexOf('.'); return filter(x.slice(0, i), x.slice(i + 1), t) }).join(' OR ') + ')'); continue }
    if (k.includes('.')) {
      const [rel, c] = k.split('.')
      const m = (q.get('select') ?? '').match(new RegExp(`(?:^|,)(?:${rel}:)?(\\w+)(?:!\\w+)?\\(`))
      const f = (await fks()).find((x) => x.t === p && (x.r === rel || x.r === m?.[1] || x.r.startsWith(rel)))
      const target = (await fks()).find((x) => x.t === p && new RegExp(`${rel}:${x.r}`).test(q.get('select') ?? '')) ?? f
      if (target) where.push(`EXISTS (SELECT 1 FROM ${id(target.r)} w WHERE w.${id(target.rc)} = t.${id(target.c)} AND ${filter(c, v, 'w')})`)
      continue
    }
    where.push(filter(k, v, t))
  }
  const order = (q.get('order') ?? '').split(',').filter(Boolean).map((o) => { const [c, ...r] = o.split('.'); return `${col(c, t)} ${r.includes('desc') ? 'DESC' : 'ASC'}${r.includes('nullslast') ? ' NULLS LAST' : r.includes('nullsfirst') ? ' NULLS FIRST' : ''}` })
  const lim = Math.min(Number(q.get('limit') ?? 400), 400)
  const sql = `SELECT coalesce(json_agg(x),'[]'::json) FROM (SELECT ${await cols(q.get('select'), p, t)} FROM ${id(p)} t ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ${order.length ? 'ORDER BY ' + order.join(', ') : ''} LIMIT ${lim}) x`
  return JSON.parse((await query(sql)).trim())
}
