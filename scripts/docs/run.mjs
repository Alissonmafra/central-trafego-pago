// Documentação automática da Central.
//   npm run docs         → fotografa todas as telas com os dados fictícios e atualiza src/help/generated.json
//   npm run docs:dados   → renova os dados fictícios (lê o banco em modo somente leitura e anonimiza)
//   npm run docs:check   → confere se toda tela tem guia e se os itens numerados ainda existem
// Opções: --so=slug1,slug2 limita as telas.
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { spawn } from 'node:child_process'
import { pathToFileURL } from 'node:url'

const ROOT = path.resolve(import.meta.dirname, '../..')
const FIX = path.join(ROOT, 'docs/fixtures')
const IMG = path.join(ROOT, 'public/help/img')
const OUT = path.join(ROOT, 'src/help/generated.json')
const mode = process.argv[2] ?? 'capturar'
const only = (process.argv.find((a) => a.startsWith('--so=')) ?? '').slice(5).split(',').filter(Boolean)

// ---- inventário: rotas do App.tsx, menu e artigos
const appSrc = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf8')
const routes = [...appSrc.matchAll(/<Route path="([^"]+)"/g)].map((m) => m[1]).filter((r) => r !== '*' && !r.startsWith('/ajuda'))
const files = fs.readdirSync(path.join(ROOT, 'src/help/articles')).filter((f) => f.endsWith('.ts'))
let articles = []
for (const f of files) articles.push(...(await import(pathToFileURL(path.join(ROOT, 'src/help/articles', f)))).articles)
const bySlug = new Map(articles.map((a) => [a.slug, a]))
const problems = []
for (const r of routes) if (!articles.some((a) => a.route === r)) problems.push(`Tela sem guia: ${r}`)
for (const a of articles) {
  if (!routes.includes(a.route)) problems.push(`Guia de tela que não existe mais: ${a.slug} (${a.route})`)
  for (const r of a.related ?? []) if (!bySlug.has(r)) problems.push(`Guia "${a.slug}" cita "${r}", que não existe`)
}
if (bySlug.size !== articles.length) problems.push('Há guias com o mesmo slug')
if (mode === 'conferir') {
  const gen = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : { articles: {} }
  for (const a of articles) if (!gen.articles[a.slug]) problems.push(`Guia sem imagem: ${a.slug} (rode npm run docs)`)
  problems.push(...(gen.warnings ?? []))
  console.log(problems.length ? problems.map((p) => '- ' + p).join('\n') : 'Documentação em dia.')
  process.exit(problems.some((p) => /^Tela sem guia|^Guia/.test(p)) ? 1 : 0)
}

const { chromium } = await import('playwright-core')
fs.mkdirSync(FIX, { recursive: true }); fs.mkdirSync(IMG, { recursive: true })
const metaFile = path.join(FIX, '_meta.json')
const collect = mode === 'dados'
let live = null, anonLib = null, meta = fs.existsSync(metaFile) ? JSON.parse(fs.readFileSync(metaFile, 'utf8')) : {}
const realTokens = new Map()
if (collect) {
  live = await import('./sql-proxy.mjs'); anonLib = await import('./anon.mjs')
  const one = async (sql) => (await live.query(sql, { limited: false })).trim()
  if (!only.length && !process.argv.includes('--faltam')) for (const f of fs.readdirSync(FIX)) fs.rmSync(path.join(FIX, f))
  meta = {
    date: (only.length || process.argv.includes('--faltam')) && meta.date ? meta.date : new Date().toISOString(),
    params: {
      '/clientes/:id': await one(`select c.ad_account_id from campaign_insights_daily i join campaigns c on c.id=i.campaign_id join ad_accounts a on a.id=c.ad_account_id where i.date>current_date-8 and i.spend>0 and a.is_managed and a.is_active group by 1 having sum(i.spend)>150 order by count(distinct c.id) desc, count(*) desc limit 1`),
      '/google-ads/:id': await one(`select c.google_ads_account_id from google_campaign_insights_daily i join google_campaigns c on c.id=i.campaign_id where i.date>current_date-30 group by 1 order by sum(i.spend) desc limit 1`),
      '/ga4/:id': await one(`select ga4_property_id from ga4_daily_metrics where date>current_date-30 group by 1 order by sum(sessions) desc limit 1`),
      '/gbp/:id': await one(`select l.id from gmb_locations l where l.is_managed and l.latitude is not null and exists(select 1 from gmb_local_posts p where p.gmb_location_id=l.id) order by (select count(*) from gmb_reviews r where r.gmb_location_id=l.id) desc limit 1`),
      '/gbp/ranking/:id': await one(`select a.id from ranking_analyses a order by a.id desc limit 1`).catch(() => '1'),
    },
  }
  meta.params['/gbp/:id/relatorio'] = meta.params['/gbp/:id']
  const tok = async (name, sql) => { const t = await one(sql).catch(() => ''); if (t) realTokens.set(name, t) }
  await tok('demorelatorio', `select report_token from report_clients where is_active and report_token is not null order by (select coalesce(sum(i.spend),0) from report_client_ad_accounts x join campaigns c on c.ad_account_id=x.ad_account_id join campaign_insights_daily i on i.campaign_id=c.id where x.report_client_id=report_clients.id and i.date>current_date-14) desc, id limit 1`)
  await tok('demosaude', `select token from gbp_share_links where revoked_at is null and expires_at>now() order by id desc limit 1`)
  await tok('demoavancado', `select token from report_shares where revoked_at is null and expires_at>now() and access_code is null and show_data order by id desc limit 1`)
  fs.writeFileSync(metaFile, JSON.stringify(meta, null, 1))
}
const TOKENS = { '/r/:token': 'demorelatorio', '/gbp-report/:token': 'demosaude', '/relatorio-publico/:token': 'demoavancado', '/relatorio-avaliacoes-publico/:token': 'demoavancado', '/relatorio-insights-publico/:token': 'demoavancado' }
const urlOf = (r) => (TOKENS[r] ? r.replace(':token', TOKENS[r]) : r.replace(':id', meta.params?.[r] ?? '1'))

const keyOf = (method, url, body) => {
  const u = new URL(url)
  const q = [...u.searchParams].map(([k, v]) => `${k}=${v}`).sort().join('&')
  return crypto.createHash('sha1').update([method, u.pathname, q, body ?? ''].join('|')).digest('hex').slice(0, 20)
}
const missing = new Set()
// a tela de redes sociais ainda não tem histórico: exemplos inteiramente fictícios
function demoPosts() {
  const base = new Date(meta.date).getTime()
  const mk = (id, days, network, content_type, media_type, status, client, caption) => {
    const at = new Date(base + days * 864e5).toISOString()
    return { id, report_client_id: id, client_name: client, network, content_type, caption, media_url: `/help/demo/foto-${(id % 6) + 1}.svg`, media_type, status, meta_media_id: null, permalink: status === 'done' ? 'https://exemplo.com.br/' : null, error: null, employee_id: 1, employee_name: 'Ana Ribeiro', created_at: at, executed_at: status === 'done' ? at : null, instagram_username: 'padaria.aurora', facebook_page_name: client, scheduled_at: status === 'pending' ? at : null, display_at: at, delete_error: null, deleted_at: null, cover_url: null, cover_error: null }
  }
  return [
    mk(1, 0.1, 'instagram', 'feed', 'image', 'pending', 'Padaria Aurora', 'Pão quentinho a partir das 7h. Passe aqui!'),
    mk(2, 1, 'instagram', 'reels', 'image', 'pending', 'Academia Vértice', 'Treino rápido para fazer em casa.'),
    mk(3, 3, 'facebook', 'feed', 'image', 'pending', 'Ótica Horizonte', 'Armações novas com condições especiais.'),
    mk(4, -1, 'instagram', 'feed', 'image', 'done', 'Pizzaria Dona Lena', 'Hoje tem rodízio. Reserve sua mesa!'),
    mk(5, -2, 'instagram', 'stories', 'image', 'done', 'Pet Shop Amigo Fiel', null),
  ]
}
async function api(route) {
  const req = route.request(), method = req.method(), url = req.url(), body = req.postData()
  const isRpc = /\/api\/rpc\//.test(url)
  if (method !== 'GET' && !isRpc) return route.fulfill({ status: 204, body: '' })
  const file = path.join(FIX, keyOf(method, url, body) + '.json')
  if (collect && !fs.existsSync(file)) {
    let u = decodeURIComponent(url.replace(/\+/g, ' ')), b = body
    for (const [fake, real] of [...anonLib.reverse, ...realTokens]) if (u.includes(fake) || b?.includes(fake)) { u = u.replaceAll(fake, real); b = b?.replaceAll(fake, real) }
    try {
      const name = new URL(url).pathname.replace(/^\/api\/(rpc\/)?/, '')
      if (name === 'v_social_post_actions') { fs.writeFileSync(file, JSON.stringify(demoPosts())); return route.fulfill({ contentType: 'application/json', body: fs.readFileSync(file, 'utf8') }) }
      fs.writeFileSync(file, JSON.stringify(anonLib.anon(await live.answer(method, u, b), '', name)))
    } catch (e) { missing.add(`${method} ${new URL(url).pathname}: ${String(e.message).split('\n')[0].slice(0, 160)}`); return route.fulfill({ contentType: 'application/json', body: '[]' }) }
  }
  if (!fs.existsSync(file)) { missing.add(`${method} ${new URL(url).pathname}`); return route.fulfill({ contentType: 'application/json', body: '[]' }) }
  return route.fulfill({ contentType: 'application/json', body: fs.readFileSync(file, 'utf8') })
}

const PORT = 5187
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: ROOT, stdio: 'ignore', detached: true })
process.on('exit', () => { try { process.kill(-server.pid) } catch {} })
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break } catch { await new Promise((r) => setTimeout(r, 500)) } }
const browser = await chromium.launch({ args: ['--lang=pt-BR'] })
const jwt = 'x.' + Buffer.from(JSON.stringify({ employee_id: 1, is_admin: true, exp: 4102444800, role: 'demo' })).toString('base64url') + '.x'

const loc = async (page, t) => {
  let l
  if (t.role) {
    const loose = page.getByRole(t.role, t.name ? { name: t.name } : {})
    if (!t.name) l = loose
    else {
      // nome exato primeiro ("Ações" não pode achar "Notificações"); depois o que começa com o nome
      const exact = page.getByRole(t.role, { name: t.name, exact: true }).locator('visible=true')
      const starts = page.getByRole(t.role, { name: new RegExp('^\\s*' + t.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) }).locator('visible=true')
      l = (await exact.count()) > (t.nth ?? 0) ? exact : (await starts.count()) > (t.nth ?? 0) ? starts : loose
    }
  }
  else if (t.label) l = page.getByLabel(t.label)
  else if (t.placeholder) l = page.getByPlaceholder(t.placeholder)
  else if (t.text) l = page.getByText(t.text, { exact: t.exact ?? false })
  else l = page.locator(t.css)
  return l.locator('visible=true').nth(t.nth ?? 0)
}
async function open(a) {
  const ctx = await browser.newContext({ viewport: { width: 1480, height: 900 }, deviceScaleFactor: 1.25, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', reducedMotion: 'reduce' })
  const page = await ctx.newPage()
  if (meta.date) await page.clock.install({ time: new Date(meta.date) })
  if (a.slug !== 'login') await page.addInitScript((t) => { localStorage.setItem('agencia_token', t) }, jwt)
  await page.route('**/*', (r) => {
    const u = new URL(r.request().url())
    if (u.hostname === 'localhost') return u.pathname.startsWith('/api/') ? api(r) : u.pathname.startsWith('/gbp-pdf') || u.pathname.startsWith('/wa-webhook') ? r.abort() : r.continue()
    if (/tile|basemaps|openstreetmap\.org|unpkg/.test(u.hostname) && !/nominatim/.test(u.hostname)) return r.continue()
    return u.protocol.startsWith('data') ? r.continue() : r.abort()
  })
  await page.goto(`http://localhost:${PORT}${urlOf(a.route)}`)
  await settle(page)
  return { ctx, page }
}
async function settle(page) {
  await page.waitForLoadState('networkidle', { timeout: collect ? 60000 : 15000 }).catch(() => {})
  await page.waitForFunction(() => !document.querySelector('[data-slot=skeleton], .animate-pulse'), null, { timeout: 4000 }).catch(() => {})
  await page.waitForTimeout(700)
}
async function fit(page) {
  const h = await page.evaluate(() => Math.max(document.documentElement.scrollHeight, ...[...document.querySelectorAll('main')].map((m) => m.scrollHeight + 60)))
  await page.setViewportSize({ width: 1480, height: Math.round(Math.min(1650, Math.max(760, h))) })
  await page.waitForTimeout(500)
}
async function measure(page, t, warn) {
  try {
    const b = await (await loc(page, t)).boundingBox({ timeout: 1500 })
    const v = page.viewportSize()
    if (!b || b.y + b.height / 2 > v.height || b.y < 0 || b.x + b.width / 2 > v.width) { warn?.(); return null }
    return [b.x / v.width, b.y / v.height, b.width / v.width, b.height / v.height].map((n) => Math.round(n * 1e4) / 1e4)
  } catch { warn?.(); return null }
}
// só registra nomes que existem no código (nunca dado da tela)
const SRC = []
for (const e of fs.readdirSync(path.join(ROOT, 'src'), { recursive: true })) if (/\.(tsx|ts)$/.test(e) && !String(e).startsWith('help')) SRC.push(fs.readFileSync(path.join(ROOT, 'src', String(e)), 'utf8'))
const CODE = SRC.join('\n')
const known = (s) => s.length > 1 && s.length < 60 && CODE.includes(s)
const inventory = (page) => page.evaluate(() => {
  const root = document.querySelector('main') ?? document.body
  const txt = (els) => [...new Set([...els].filter((e) => e.offsetParent !== null).map((e) => (e.innerText || e.getAttribute('aria-label') || '').trim().split('\n')[0].trim()).filter(Boolean))]
  return {
    botoes: txt(root.querySelectorAll('button:not([role=tab]), header button, a[class*=inline-flex]')),
    abas: txt(root.querySelectorAll('[role=tab]')),
    colunas: txt(root.querySelectorAll('th')),
    filtros: [...new Set([...root.querySelectorAll('input[placeholder],textarea[placeholder]')].map((e) => e.placeholder))],
    secoes: txt(root.querySelectorAll('h2,h3')),
  }
})

const gen = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : { articles: {} }
const warnings = []
const list = only.length ? articles.filter((a) => only.includes(a.slug)) : articles
async function screen(n, a) {
  process.stdout.write(`[${n + 1}/${list.length}] ${a.slug}\n`)
  const warn = (m) => warnings.push(`${a.slug}: ${m}`)
  const entry = { marks: {}, shots: {} }
  try {
    let { ctx, page } = await open(a)
    page.on('pageerror', (e) => warn('erro na tela: ' + e.message.slice(0, 120)))
    await fit(page); await settle(page)
    const invalid = await page.getByText('Link inválido ou expirado').count()
    if (!collect && invalid) { warn('sem link público de exemplo; guia fica sem imagem'); fs.rmSync(path.join(IMG, a.slug + '.jpg'), { force: true }); await ctx.close(); delete gen.articles[a.slug]; return }
    if (!collect) {
      for (const [i, s] of a.steps.entries()) if (s.mark) { const b = await measure(page, s.mark, () => warn(`passo ${i + 1} sem marcação (${JSON.stringify(s.mark)})`)); if (b) entry.marks[i] = b }
      await page.screenshot({ path: path.join(IMG, a.slug + '.jpg'), type: 'jpeg', quality: 72 })
      const v = page.viewportSize(); entry.w = v.width; entry.h = v.height
      const inv = await inventory(page)
      entry.elements = Object.fromEntries(Object.entries(inv).map(([k, l]) => [k, l.filter(known).slice(0, 30)]).filter(([, l]) => l.length))
    }
    await ctx.close()
    for (const s of a.shots ?? []) {
      ;({ ctx, page } = await open(a))
      try {
        await fit(page)
        for (const act of s.actions) {
          if (act.click) await (await loc(page, act.click)).click({ timeout: 4000 })
          else if (act.fill) await (await loc(page, act.fill)).fill(act.value, { timeout: 4000 })
          else if (act.scroll) await (await loc(page, act.scroll)).scrollIntoViewIfNeeded({ timeout: 4000 })
          else if (act.wait) await page.waitForTimeout(Math.min(act.wait, 4000))
          await settle(page)
        }
        const popup = await page.locator('[role=dialog],[role=listbox],[role=menu],[data-slot$=popup],[data-slot$=content][data-open]').locator('visible=true').count()
        if (!popup && !s.actions.some((x) => x.scroll)) {
          await fit(page)
          // aba no fim de uma página comprida: traz o que foi clicado para perto do topo
          const last = s.actions.findLast((x) => x.click)
          if (last) await (await loc(page, last.click)).evaluate((e) => { const r = e.getBoundingClientRect(); if (r.top > innerHeight * 0.45) { let p = e.parentElement; while (p && p.scrollHeight <= p.clientHeight + 4) p = p.parentElement; (p ?? document.documentElement).scrollTop += r.top - 120 } }).catch(() => {})
          await page.waitForTimeout(400)
        }
        if (!collect) {
          const marks = []
          for (const m of s.marks ?? []) { const b = await measure(page, m.target, () => warn(`imagem ${s.id} sem "${m.label}"`)); marks.push({ label: m.label, box: b }) }
          await page.screenshot({ path: path.join(IMG, `${a.slug}--${s.id}.jpg`), type: 'jpeg', quality: 72 })
          const v = page.viewportSize(); entry.shots[s.id] = { w: v.width, h: v.height, marks }
        }
      } catch (e) { warn(`imagem "${s.id}" não saiu: ${e.message.split('\n')[0].slice(0, 120)}`) }
      await ctx.close()
    }
  } catch (e) { warn('tela não abriu: ' + e.message.split('\n')[0]); return } // mantém a imagem anterior
  if (!collect) gen.articles[a.slug] = entry
}
const queue = [...list.entries()]
await Promise.all(Array.from({ length: 4 }, async () => { for (let job; (job = queue.shift()); ) await screen(...job) }))
await browser.close()
if (!collect) {
  if (!only.length) for (const s of Object.keys(gen.articles)) if (!bySlug.has(s)) delete gen.articles[s]
  gen.generatedAt = new Date().toISOString(); gen.warnings = only.length ? gen.warnings ?? [] : warnings
  fs.writeFileSync(OUT, JSON.stringify(gen))
}
console.log('\nAvisos:', warnings.length); warnings.forEach((w) => console.log(' -', w))
if (missing.size) { console.log('Sem dados:', missing.size); [...missing].forEach((m) => console.log(' -', m)) }
if (problems.length) { console.log('Pendências:'); problems.forEach((p) => console.log(' -', p)) }
process.exit(0)
