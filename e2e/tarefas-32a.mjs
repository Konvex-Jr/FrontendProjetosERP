#!/usr/bin/env node
/**
 * Quadro e aprovação (sessão 32a), ponta a ponta pela tela (a API só prepara, confere e limpa).
 * Usa o projeto "Site institucional (fictício)": Bia lidera, Caio é membro.
 *
 *   1. Caio arrasta um cartão para cima na coluna de entrada e recarrega: a ordem fica
 *   2. Caio arrasta para Concluído: cai em Em análise (pedido de revisão)
 *   3. troca de conta na mesma aba (Caio -> Bia): "Para aprovar" no sininho, "Aprovar" na ficha -> Concluído
 *   4. Bia (líder e responsável) arrasta a própria para Concluído: cai em Em análise, sem "Aprovar" para ela;
 *      troca para quem aprova pela gestão (Gabi, ou a diretora se Gabi não aprova) e aprova pela ficha
 *   5. tarefa vencida mostra o selo de atraso; em análise não
 *   6. 375 px, tema escuro: rolar a coluna com o dedo não arrasta; toque longo arrasta
 *
 * Pré-requisitos: dados fictícios (npm run dados:ficticios no backend) e Playwright à parte:
 *   NODE_PATH=<pasta>/node_modules API_URL=http://localhost:5002 APP_URL=http://localhost:4173 node e2e/tarefas-32a.mjs
 * Ao final apaga as tarefas criadas (pela API): pode rodar de novo.
 */
import { createRequire } from 'node:module'
import { execSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { parabensJaVisto } from './parabens.mjs'

const APP = (process.env.APP_URL || 'http://localhost:5173').replace(/\/$/, '')
const API = (process.env.API_URL || 'http://localhost:5001').replace(/\/$/, '')
const PRINTS = new URL('./prints/', import.meta.url).pathname
const SENHA = 'Konvex@123'
const DIRETORA = [process.env.ADMIN_EMAIL || 'dev@konvexjr.com.br', process.env.ADMIN_PASSWORD || 'konvex-dev']
const MARCA = `E2E 32a ${Date.now()}`
const titulo = n => `${MARCA} ${n}`

function carregarPlaywright() {
  const require = createRequire(import.meta.url)
  try {
    return require('playwright')
  } catch {
    const global = execSync('npm root -g').toString().trim()
    return require(`${global}/playwright`)
  }
}

// ---------- API (só preparação, conferência e limpeza) ----------
let tokenDir
async function api(metodo, caminho, corpo, token = tokenDir) {
  const r = await fetch(`${API}${caminho}`, {
    method: metodo,
    headers: { 'Content-Type': 'application/json', ...(token ? { 'access-token': token } : {}) },
    body: corpo ? JSON.stringify(corpo) : undefined,
  })
  const texto = await r.text()
  const json = texto ? JSON.parse(texto) : null
  if (!r.ok) throw new Error(`${metodo} ${caminho} -> ${r.status} ${texto}`)
  return json
}
const entrarApi = async (email, senha) => (await api('POST', '/auth/login', { email, senha }, null)).token

// ---------- passos ----------
let paginaAtual
let falhou = false
async function passo(nome, fn) {
  if (falhou) return console.log(`PULADO ${nome}`)
  try {
    await fn()
    console.log(`ok     ${nome}`)
  } catch (e) {
    falhou = true
    await paginaAtual?.screenshot({ path: `${PRINTS}tarefas-32a-falha.png` }).catch(() => {})
    console.log(`FALHA  ${nome}\n       ${e.message.split('\n').slice(0, 14).join('\n       ')}`)
  }
}
const exigir = (cond, msg) => {
  if (!cond) throw new Error(msg)
}

async function entrar(page, email, senha) {
  await page.goto(`${APP}/#/login`)
  await page.fill('input[type=email]', email)
  await page.fill('input[type=password]', senha)
  await page.press('input[type=password]', 'Enter')
  await page.waitForSelector('[aria-label="Sair"]', { state: 'attached', timeout: 15000 })
}
const sair = async page => {
  await page.click('[aria-label="Sair"]')
  await page.click('.swal2-confirm')
  await page.waitForSelector('input[type=email]', { timeout: 15000 })
}
async function abrirProjeto(page, codigo) {
  await page.goto(`${APP}/#/projetos/${codigo}`)
  const k = page.getByRole('button', { name: 'Kanban', exact: true })
  if (await k.count()) await k.click()
  await page.waitForSelector('.kb-et', { timeout: 15000 })
}
const coluna = (page, papelNome) => page.locator('.kb-et .col-k').filter({ has: page.locator('h2 .kc-nome', { hasText: papelNome }) })
const cartao = (page, nomeColuna, n) =>
  coluna(page, nomeColuna)
    .locator('.tk')
    .filter({ hasText: titulo(n) })
const ordemNaColuna = async (page, nomeColuna) =>
  (
    await coluna(page, nomeColuna)
      .locator('.tk')
      .evaluateAll(l => l.map(e => e.querySelector('.abre')?.textContent || ''))
  )
    .filter(s => s.startsWith(MARCA + ' '))
    .map(s => s.slice(MARCA.length + 1))

/** Arrasto com o mouse em passos (o PointerSensor do dnd-kit só começa depois de 5 px). */
async function arrastar(page, origem, alvo, { acima = false } = {}) {
  // O quadro rola de lado: mede os dois só depois de rolar (no desktop o viewport largo mostra todas as colunas).
  await alvo.scrollIntoViewIfNeeded()
  await origem.scrollIntoViewIfNeeded()
  const a = await origem.boundingBox()
  const b = await alvo.boundingBox()
  const x0 = a.x + a.width / 2,
    y0 = a.y + Math.min(20, a.height / 2)
  const x1 = b.x + b.width / 2,
    y1 = acima ? b.y + 4 : b.y + Math.min(b.height / 2, 60)
  await page.mouse.move(x0, y0)
  await page.mouse.down()
  await page.mouse.move(x0 + 8, y0 + 8, { steps: 4 })
  await page.mouse.move(x1, y1, { steps: 20 })
  await page.waitForTimeout(250)
  await page.mouse.up()
}
const tarefaApi = async (codigo, token = tokenDir) =>
  (await api('GET', `/tarefas?codigoProjeto=${site.codigo}`, null, token)).find(t => t.codigo === codigo)
const esperarApi = async (codigo, cond, msg) => {
  const fim = Date.now() + 8000
  let t = await tarefaApi(codigo)
  while (!cond(t) && Date.now() < fim) {
    await new Promise(r => setTimeout(r, 300))
    t = await tarefaApi(codigo)
  }
  exigir(cond(t), `${msg} (API: status ${t.status}, coluna ${t.coluna?.nome})`)
  return t
}
async function abrirFicha(page, nomeColuna, n) {
  await cartao(page, nomeColuna, n).click({ position: { x: 8, y: 8 } })
  await page.waitForSelector('.modal-dialog', { timeout: 10000 })
}

// ---------- principal ----------
const { chromium } = carregarPlaywright()
mkdirSync(PRINTS, { recursive: true })
tokenDir = await entrarApi(...DIRETORA)

const site = (await api('GET', '/projetos')).find(p => p.nome.startsWith('Site institucional'))
if (!site) throw new Error('Rode antes: npm run dados:ficticios (no backend)')
const detalhe = await api('GET', `/projetos/${site.codigo}`)
const NOMES = Object.fromEntries(detalhe.colunas.map(c => [c.papel, c.nome]))
for (const p of ['entrada', 'analise', 'concluida']) exigir(NOMES[p], `projeto sem coluna de papel ${p}`)
const pessoas = await api('GET', '/usuarios')
const pessoa = email => pessoas.find(p => p.email === email)
const caio = pessoa('caio@dev.konvex'),
  bia = pessoa('bia@dev.konvex')

const hoje = new Date()
const dia = n => new Date(hoje.getTime() + n * 864e5).toISOString().slice(0, 10)
const criadas = {}
const criar = async (n, responsavel, inicio, fim) => {
  criadas[n] = await api('POST', '/tarefas', {
    codigoProjeto: site.codigo,
    titulo: titulo(n),
    dataInicio: dia(inicio),
    dataFim: dia(fim),
    prioridade: 'P3',
    codigosResponsaveis: [responsavel.codigo],
  })
}

let browser
const errosConsole = []
const nova = async opcoes => {
  const ctx = await browser.newContext(opcoes)
  const page = await ctx.newPage()
  paginaAtual = page
  // 401 de /auth/retomar na tela de login (sem cookie de retomada) é esperado.
  let retomar401 = 0
  page.on('response', r => r.status() === 401 && /\/auth\/retomar$/.test(r.url()) && retomar401++)
  page.on('console', m => {
    if (m.type() !== 'error') return
    if (/status of 401/.test(m.text()) && retomar401 > 0) return retomar401--
    errosConsole.push(m.text())
  })
  page.on('pageerror', e => errosConsole.push(e.message))
  return page
}

try {
  await criar('A', caio, 0, 7)
  await criar('B', caio, 0, 7)
  await criar('Lider', bia, 0, 7)
  await criar('Vencida', caio, -10, -2)
  await criar('Toque', caio, 0, 7)

  // Quem aprova a tarefa da líder: Gabi (gerente de projetos) se a API disser que ela pode; senão a diretora.
  const tokenGabi = await entrarApi('gabi@dev.konvex', SENHA)
  const gabiAprova = await tarefaApi(criadas.Lider.codigo, tokenGabi)
    .then(t => Boolean(t?.pode?.aprovar))
    .catch(() => false)
  const APROVADOR = gabiAprova ? ['gabi@dev.konvex', SENHA] : DIRETORA
  console.log(`       quem aprova a tarefa da líder: ${gabiAprova ? 'Gabi (gerente)' : 'diretora'}`)

  parabensJaVisto() // a tela de parabéns (34a) cobriria os cliques: todos como quem já viu hoje
  browser = await chromium.launch()
  const page = await nova({ viewport: { width: 2200, height: 1000 } })
  await entrar(page, 'caio@dev.konvex', SENHA)
  await abrirProjeto(page, site.codigo)

  await passo('1. membro arrasta B para cima de A na entrada; recarrega e a ordem fica', async () => {
    const antes = await ordemNaColuna(page, NOMES.entrada)
    exigir(antes.indexOf('A') < antes.indexOf('B'), `ordem inicial inesperada: ${antes.join(', ')}`)
    await arrastar(page, cartao(page, NOMES.entrada, 'B'), cartao(page, NOMES.entrada, 'A'), { acima: true })
    await page.waitForTimeout(800)
    await page.reload()
    await page.waitForSelector('.kb-et', { timeout: 15000 })
    const depois = await ordemNaColuna(page, NOMES.entrada)
    exigir(depois.indexOf('B') < depois.indexOf('A'), `ordem depois de recarregar: ${depois.join(', ')}`)
  })

  await passo('2. membro arrasta A para Concluído: cai em Em análise', async () => {
    await arrastar(page, cartao(page, NOMES.entrada, 'A'), coluna(page, NOMES.concluida).locator('h2'))
    await cartao(page, NOMES.analise, 'A').waitFor({ timeout: 15000 })
    await esperarApi(criadas.A.codigo, t => t.status === 'analise', 'A não ficou em análise')
    await page.screenshot({ path: `${PRINTS}tarefas-32a-2.png` })
  })

  await passo('3. troca para a líder na mesma aba: aviso no sininho e "Aprovar" na ficha', async () => {
    await sair(page)
    await entrar(page, 'bia@dev.konvex', SENHA)
    await page.click('.av-sino > button')
    const painel = page.locator('.av-painel')
    await painel.waitFor({ timeout: 10000 })
    // Sininho da 32c: o pedido fica em "Precisa de você" com o selo "Para aprovar".
    const aviso = painel
      .locator('.av-acao', { hasText: titulo('A') })
      .filter({ hasText: 'Para aprovar' })
      .locator('.av-item')
    await aviso.first().waitFor({ timeout: 10000 })
    await aviso.first().click()
    // O aviso leva à tela Tarefas com a ficha aberta.
    await page.waitForSelector('.aprovacao', { timeout: 15000 })
    await page.locator('.aprovacao button', { hasText: 'Aprovar' }).click()
    await esperarApi(criadas.A.codigo, t => t.status === 'concluida', 'A não foi aprovada')
    await abrirProjeto(page, site.codigo)
    await cartao(page, NOMES.concluida, 'A').waitFor({ timeout: 15000 })
  })

  await passo('4. líder conclui a própria: cai em Em análise; a gestão aprova', async () => {
    await arrastar(page, cartao(page, NOMES.entrada, 'Lider'), coluna(page, NOMES.concluida).locator('h2'))
    await cartao(page, NOMES.analise, 'Lider').waitFor({ timeout: 15000 })
    await esperarApi(criadas.Lider.codigo, t => t.status === 'analise', 'tarefa da líder não ficou em análise')
    await abrirFicha(page, NOMES.analise, 'Lider')
    await page.waitForSelector('.aprovacao', { timeout: 10000 })
    exigir(!(await page.locator('.aprovacao button', { hasText: 'Aprovar' }).count()), 'líder vê "Aprovar" na própria tarefa')
    await page.keyboard.press('Escape')
    await page
      .locator('.modal-dialog')
      .waitFor({ state: 'detached', timeout: 5000 })
      .catch(() => {})
    await sair(page)
    await entrar(page, ...APROVADOR)
    await abrirProjeto(page, site.codigo)
    await abrirFicha(page, NOMES.analise, 'Lider')
    await page.locator('.aprovacao button', { hasText: 'Aprovar' }).click()
    await esperarApi(criadas.Lider.codigo, t => t.status === 'concluida', 'tarefa da líder não foi aprovada')
    await cartao(page, NOMES.concluida, 'Lider').waitFor({ timeout: 15000 })
  })

  await passo('5. vencida mostra o selo de atraso; em análise não', async () => {
    const vencida = cartao(page, NOMES.entrada, 'Vencida')
    await vencida.waitFor({ timeout: 15000 })
    exigir(await vencida.locator('.selo-atraso').count(), 'tarefa vencida sem o selo de atraso')
    // Caio (responsável) pede a revisão pela API; a tela só confere o selo depois de recarregar.
    const tokenCaio = await entrarApi('caio@dev.konvex', SENHA)
    const concluida = detalhe.colunas.find(c => c.papel === 'concluida').codigo
    await api('PATCH', `/tarefas/${criadas.Vencida.codigo}/coluna`, { codigoColuna: concluida }, tokenCaio)
    await page.reload()
    await page.waitForSelector('.kb-et', { timeout: 15000 })
    const emAnalise = cartao(page, NOMES.analise, 'Vencida')
    await emAnalise.waitFor({ timeout: 15000 })
    await esperarApi(criadas.Vencida.codigo, t => t.status === 'analise', 'vencida não foi para em análise')
    exigir(!(await emAnalise.locator('.selo-atraso').count()), 'tarefa em análise com selo de atraso')
  })

  await passo('6. 375 px escuro: rolar com o dedo não arrasta; toque longo arrasta', async () => {
    const m = await nova({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true })
    await m.addInitScript(() => localStorage.setItem('tema', 'dark'))
    await entrar(m, 'caio@dev.konvex', SENHA)
    await abrirProjeto(m, site.codigo)
    exigir((await m.locator('html').getAttribute('data-theme')) === 'dark', 'tema escuro não ligou')
    const cdp = await m.context().newCDPSession(m)
    const toque = (type, x, y) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: Math.round(x), y: Math.round(y) }] })
    const c = cartao(m, NOMES.entrada, 'Toque')
    await c.scrollIntoViewIfNeeded()
    let r = await c.boundingBox()
    // Gesto rápido (sem esperar): é rolagem, não arrasto.
    await toque('touchStart', r.x + r.width / 2, r.y + 15)
    for (let i = 1; i <= 6; i++) await toque('touchMove', r.x + r.width / 2, r.y + 15 + i * 12)
    await toque('touchEnd')
    await m.waitForTimeout(600)
    exigir(await cartao(m, NOMES.entrada, 'Toque').count(), 'gesto rápido tirou o cartão da coluna')
    exigir(!(await m.locator('.tk-fantasma').count()), 'gesto rápido iniciou arrasto')
    // Toque longo (passa dos 250 ms) e arrasta até a coluna seguinte. Cartão no meio da tela: rente ao fim,
    // ele fica embaixo da barra do menu do celular e o toque cai nela.
    await c.evaluate(e => e.scrollIntoView({ block: 'center' }))
    await m.waitForTimeout(300)
    r = await c.boundingBox()
    const x0 = r.x + r.width / 2,
      y0 = r.y + 15
    await toque('touchStart', x0, y0)
    await m.waitForTimeout(450)
    for (let i = 1; i <= 15; i++) await toque('touchMove', x0 + i * 16, y0 + i * 2)
    await m.waitForTimeout(300)
    exigir(await m.locator('.tk-fantasma').count(), 'toque longo não iniciou o arrasto')
    await m.waitForTimeout(300)
    await toque('touchEnd')
    await esperarApi(criadas.Toque.codigo, t => t.coluna?.nome !== NOMES.entrada, 'toque longo não moveu o cartão')
    const sem = await m.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)
    exigir(!sem, 'a página inteira rola na horizontal')
    await m.screenshot({ path: `${PRINTS}tarefas-32a-6.png` })
  })
} catch (e) {
  falhou = true
  console.log('FALHA preparação:', e.message)
} finally {
  await browser?.close().catch(() => {})
  try {
    // Concluída não se exclui (32b): volta à entrada antes de ir para a lixeira.
    const entrada = detalhe.colunas.find(c => c.papel === 'entrada').codigo
    for (const t of Object.values(criadas)) {
      const atual = await tarefaApi(t.codigo).catch(() => null)
      if (atual?.status === 'concluida') await api('PATCH', `/tarefas/${t.codigo}/coluna`, { codigoColuna: entrada })
      await api('DELETE', `/tarefas/${t.codigo}`)
    }
    console.log(`limpeza: ${Object.keys(criadas).length} tarefas apagadas`)
  } catch (e) {
    falhou = true
    console.log('FALHA na limpeza:', e.message)
  }
}

if (errosConsole.length) {
  console.log(`erros no console (${errosConsole.length}):`)
  for (const e of [...new Set(errosConsole)].slice(0, 5)) console.log('  ' + e)
}
console.log(falhou ? '\nFALHOU' : '\nTodos os passos ok')
process.exit(falhou ? 1 : 0)
