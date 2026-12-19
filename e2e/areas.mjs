#!/usr/bin/env node
/**
 * Área e cargo atuais no cadastro (sessão 37), ponta a ponta, tudo pela tela (banco e API só preparam, conferem e desfazem).
 *
 *   a. diretora edita a Bia em Pessoas e a muda para Gerente em Execução pelo cadastro; a coluna mostra
 *      "Execução, Gerente" e o período antigo fecha hoje
 *   b. troca de conta na mesma aba: Bia abre o próprio perfil e vê "Gerente de Execução" sob o nome, sem a
 *      seção "Áreas e cargos" (saiu na 37)
 *   c. troca de conta: a Gabi (Gerente) abre "Nova pessoa" e o select Cargo não oferece Gerente, Diretor nem
 *      Presidente (só cargos abaixo do dela)
 *   d. celular (375 px), tema escuro: Pessoas sem rolagem lateral e a janela "Editar pessoa" cabendo na tela
 *
 * Ao final a Bia volta a Assessor em Execução (os períodos dela voltam como estavam, pelo banco), mesmo com falha.
 * Pré-requisitos como no `levantamento.mjs` (API de dev com dados fictícios, frontend no ar, Playwright):
 *   API_URL=http://localhost:5002 APP_URL=http://localhost:5173 node e2e/areas.mjs
 */
import { createRequire } from 'node:module'
import { execSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { parabensJaVisto, sql } from './parabens.mjs'

const APP = (process.env.APP_URL || 'http://localhost:5173').replace(/\/$/, '')
const API = (process.env.API_URL || 'http://localhost:5001').replace(/\/$/, '')
const PRINTS = new URL('./prints/', import.meta.url).pathname
const SENHA = 'Konvex@123'
const DIRETORA = [process.env.ADMIN_EMAIL || 'dev@konvexjr.com.br', process.env.ADMIN_PASSWORD || 'konvex-dev']
const BIA = 'bia@dev.konvex'
const GABI = 'gabi@dev.konvex'

function carregarPlaywright() {
  const require = createRequire(import.meta.url)
  try {
    return require('playwright')
  } catch {
    const global = execSync('npm root -g').toString().trim()
    return require(`${global}/playwright`)
  }
}

// ---------- API (só preparação e conferência) ----------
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

// ---------- banco (retrato e volta dos períodos da Bia) ----------
const DA_BIA = `usuario_codigo = (SELECT codigo FROM usuarios WHERE email = '${BIA}')`
const periodosDaBia = () =>
  sql(
    `SELECT codigo || '|' || coalesce(cargo_codigo::text, '') || '|' || coalesce(fim::text, '') FROM periodos_area WHERE ${DA_BIA} ORDER BY inicio`,
  )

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
    await paginaAtual?.screenshot({ path: `${PRINTS}areas-falha.png` }).catch(() => {})
    console.log(`FALHA  ${nome}\n       ${e.message.split('\n').slice(0, 14).join('\n       ')}`)
  }
}
const exigir = (cond, msg) => {
  if (!cond) throw new Error(msg)
}

const SAIR = '[aria-label="Sair"]'
/** Preenche o login que já está na tela (sem recarregar: troca de conta na mesma aba). */
async function preencherLogin(page, email, senha) {
  await page.fill('input[type=email]', email)
  await page.fill('input[type=password]', senha)
  await page.press('input[type=password]', 'Enter')
  await page.waitForSelector(SAIR, { state: 'attached', timeout: 15000 })
}
async function entrar(page, email, senha) {
  await page.goto(`${APP}/#/login`)
  await preencherLogin(page, email, senha)
}
const sair = async page => {
  await page.click(SAIR)
  await page.click('.swal2-confirm') // confirma a saída (27c)
  await page.waitForSelector('input[type=email]', { timeout: 15000 })
}
const semRolagemLateral = page => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)
const janela = page => page.locator('.modal.d-block form')
// Campo da janela pelo começo do rótulo.
const campo = (page, rotulo) =>
  janela(page)
    .locator('label')
    .filter({ hasText: new RegExp(`^${rotulo}`) })
    .locator('select, input, textarea')
    .first()
const linhaDe = (page, texto) => page.locator('tr').filter({ hasText: texto })
async function irParaPessoas(page, busca) {
  await page.goto(`${APP}/#/usuarios`)
  await page.getByRole('heading', { name: 'Pessoas', exact: true }).waitFor({ timeout: 15000 })
  if (!busca) return
  await page.waitForFunction(() => document.querySelectorAll('[aria-label="Buscar"]').length === 1)
  await page.getByLabel('Buscar', { exact: true }).fill(busca)
  await linhaDe(page, busca).waitFor({ timeout: 15000 })
}
async function abrirAcao(page, linha, rotulo) {
  await page.waitForLoadState('networkidle')
  await linha.locator('button[aria-label="Ações"]').click()
  await page.getByRole('menuitem', { name: rotulo, exact: true }).click()
  await janela(page).waitFor({ timeout: 15000 })
}
const opcoes = async (page, rotulo) => (await campo(page, rotulo).locator('option').allInnerTexts()).map(t => t.trim())
const fecharJanela = async page => {
  await janela(page).getByRole('button', { name: 'Cancelar' }).click()
  // Formulário alterado pergunta "Descartar alterações?".
  await page
    .locator('.swal2-confirm')
    .click({ timeout: 2000 })
    .catch(() => {})
  await janela(page).waitFor({ state: 'detached', timeout: 10000 })
}

// ---------- principal ----------
const { chromium } = carregarPlaywright()
parabensJaVisto() // a tela de parabéns (34a) e o Dash (29b) cobririam os cliques
mkdirSync(PRINTS, { recursive: true })
tokenDir = await entrarApi(...DIRETORA)

const pessoas = await api('GET', '/usuarios')
const bia = pessoas.find(p => p.email === BIA)
const cargos = await api('GET', '/cargos')
const gerente = cargos.find(c => c.nome === 'Gerente')
if (!bia || !gerente) throw new Error('Rode antes: npm run dados:ficticios (no backend)')
if (bia.areaAtual?.nome !== 'Execução' || bia.cargoAtual?.nome !== 'Assessor')
  throw new Error(`Bia precisa estar como Assessor em Execução (dados fictícios); está ${bia.areaAtual?.nome}, ${bia.cargoAtual?.nome}`)

// Retrato dos períodos para devolver como estavam.
const periodosAntes = periodosDaBia()

let browser
const errosConsole = []
const nova = async opcoesContexto => {
  const ctx = await browser.newContext(opcoesContexto)
  const page = await ctx.newPage()
  paginaAtual = page
  page.on('console', m => m.type() === 'error' && !/401|403|404/.test(m.text()) && errosConsole.push(m.text()))
  page.on('pageerror', e => errosConsole.push(e.message))
  return page
}

try {
  browser = await chromium.launch()
  const page = await nova({ viewport: { width: 1280, height: 900 } })
  // As trocas de conta são na mesma aba: nenhuma recarga depois do primeiro login.
  let cargas = 0
  page.on('load', () => cargas++)

  await passo('a. diretora muda a Bia para Gerente em Execução pelo cadastro', async () => {
    await entrar(page, ...DIRETORA)
    cargas = 0
    await irParaPessoas(page, BIA)
    exigir((await linhaDe(page, BIA).innerText()).includes('Execução, Assessor'), 'a coluna não mostra "Execução, Assessor" antes')
    await abrirAcao(page, linhaDe(page, BIA), 'Editar')
    exigir((await campo(page, 'Área').locator('option:checked').innerText()).trim() === 'Execução', 'select Área não começa em Execução')
    exigir((await campo(page, 'Cargo').locator('option:checked').innerText()).trim() === 'Assessor', 'select Cargo não começa em Assessor')
    const doCargo = await opcoes(page, 'Cargo')
    exigir(
      ['Presidente', 'Diretor', 'Gerente', 'Assessor'].every(c => doCargo.includes(c)),
      `a presidente não vê todos os cargos: ${doCargo}`,
    )
    await campo(page, 'Cargo').selectOption({ label: 'Gerente' })
    await page.screenshot({ path: `${PRINTS}areas-a-janela.png` })
    await janela(page).getByRole('button', { name: 'Salvar' }).click()
    await janela(page).waitFor({ state: 'detached', timeout: 15000 })
    await linhaDe(page, BIA).getByText('Execução, Gerente').waitFor({ timeout: 15000 })
    const depois = (await api('GET', '/usuarios')).find(p => p.codigo === bia.codigo)
    exigir(
      depois.cargoAtual?.codigo === gerente.codigo && depois.areaAtual?.nome === 'Execução',
      'API: a Bia não ficou Gerente em Execução',
    )
    const hoje = sql("SELECT (now() AT TIME ZONE 'America/Sao_Paulo')::date")
    const fechados = sql(`SELECT count(*) FROM periodos_area WHERE ${DA_BIA} AND fim = '${hoje}'`)
    exigir(fechados === '1', `o período de Assessor não fechou hoje (${fechados} fechados hoje)`)
    await page.screenshot({ path: `${PRINTS}areas-a.png` })
  })

  await passo('b. troca de conta na mesma aba: Bia vê "Gerente de Execução" no perfil, sem "Áreas e cargos"', async () => {
    await page.goto(`${APP}/#/perfil/${bia.codigo}`) // enche a memória da aba com o perfil visto pela gestão
    await page.locator('.pf-nome').waitFor({ timeout: 15000 })
    await sair(page)
    await preencherLogin(page, BIA, SENHA)
    await page.goto(`${APP}/#/perfil`)
    const nome = page.locator('.pf-nome')
    await nome.getByText('Gerente de Execução', { exact: true }).waitFor({ timeout: 15000 })
    await page.waitForLoadState('networkidle')
    exigir(!(await page.getByRole('heading', { name: 'Áreas e cargos' }).count()), 'o perfil ainda tem a seção "Áreas e cargos"')
    for (const botao of ['Adicionar período', 'Trocar cargo', 'Pedir inclusão de período'])
      exigir(!(await page.getByRole('button', { name: botao }).count()), `o perfil ainda tem "${botao}"`)
    exigir(cargas === 0, 'a aba recarregou na troca de conta')
    await page.screenshot({ path: `${PRINTS}areas-b.png` })
  })

  await passo('c. troca de conta: Gabi (Gerente) abre "Nova pessoa" e o Cargo só tem cargos abaixo do dela', async () => {
    await sair(page)
    await preencherLogin(page, GABI, SENHA)
    await irParaPessoas(page)
    await page.waitForLoadState('networkidle')
    await page.getByRole('button', { name: 'Nova pessoa' }).click()
    await janela(page).waitFor({ timeout: 15000 })
    const doCargo = await opcoes(page, 'Cargo')
    for (const c of ['Gerente', 'Diretor', 'Presidente']) exigir(!doCargo.includes(c), `a Gerente pode dar "${c}": ${doCargo}`)
    exigir(doCargo.includes('Assessor'), `falta Assessor no Cargo: ${doCargo}`)
    exigir((await campo(page, 'Cargo').locator('option:checked').innerText()).trim() === 'Assessor', 'Nova pessoa não começa como Assessor')
    exigir((await opcoes(page, 'Área')).includes('Execução'), 'select Área sem Execução')
    exigir(cargas === 0, 'a aba recarregou na troca de conta')
    await page.screenshot({ path: `${PRINTS}areas-c.png` })
    await fecharJanela(page)
  })

  await passo('d. celular (375 px), escuro: Pessoas sem rolagem lateral e "Editar pessoa" cabendo', async () => {
    const m = await nova({ viewport: { width: 375, height: 800 }, colorScheme: 'dark', isMobile: true, hasTouch: true })
    await m.addInitScript(() => localStorage.setItem('tema', 'dark'))
    await entrar(m, ...DIRETORA)
    await irParaPessoas(m, BIA)
    exigir((await m.evaluate(() => document.documentElement.dataset.theme)) === 'dark', 'tema escuro não ligou')
    exigir(await semRolagemLateral(m), 'Pessoas rola na horizontal')
    await m.screenshot({ path: `${PRINTS}areas-d-pessoas.png` })
    await abrirAcao(m, linhaDe(m, BIA), 'Editar')
    exigir(await semRolagemLateral(m), 'a janela Editar pessoa rola na horizontal')
    for (const rotulo of ['Área', 'Cargo']) {
      await campo(m, rotulo).scrollIntoViewIfNeeded()
      const caixa = await campo(m, rotulo).boundingBox()
      exigir(caixa && caixa.x >= 0 && caixa.x + caixa.width <= 376, `select ${rotulo} sai da tela (${caixa?.x} + ${caixa?.width})`)
    }
    const dialogo = await m.locator('.modal.d-block .modal-content').boundingBox()
    exigir(dialogo.x >= 0 && dialogo.x + dialogo.width <= 376, `a janela sai da tela (${dialogo.x} + ${dialogo.width})`)
    await m.screenshot({ path: `${PRINTS}areas-d-editar.png` })
  })
} catch (e) {
  falhou = true
  console.log('FALHA preparação:', e.message)
} finally {
  await browser?.close().catch(() => {})
  // Limpeza pelo banco: apaga os períodos criados e devolve o fim (e o cargo) dos que existiam.
  try {
    const antes = periodosAntes.split('\n').map(l => l.split('|'))
    const codigos = antes.map(([c]) => `'${c}'`).join(', ')
    sql(`DELETE FROM periodos_area WHERE ${DA_BIA} AND codigo NOT IN (${codigos})`)
    for (const [codigo, cargo, fim] of antes)
      sql(
        `UPDATE periodos_area SET cargo_codigo = ${cargo ? `'${cargo}'` : 'NULL'}, fim = ${fim ? `'${fim}'` : 'NULL'} WHERE codigo = '${codigo}'`,
      )
    const igual = periodosDaBia() === periodosAntes
    const bia2 = (await api('GET', '/usuarios')).find(p => p.codigo === bia.codigo)
    const assessor = bia2.cargoAtual?.nome === 'Assessor' && bia2.areaAtual?.nome === 'Execução'
    console.log(`limpeza: ${igual && assessor ? 'tudo como antes' : 'DIFERENTE do início'}`)
    if (!igual || !assessor) falhou = true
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
