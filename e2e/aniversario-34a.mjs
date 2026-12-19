#!/usr/bin/env node
/**
 * Aniversário (sessão 34a), ponta a ponta, tudo pela tela (o banco só prepara e restaura):
 *   1. Paula (pendente) entra, cai em "Complete seu perfil"; sem a data de nascimento não passa; preenche e segue
 *   2. Caio (aniversariante de hoje nos dados fictícios) entra na mesma aba e vê "Parabéns, Caio!";
 *      "Continuar" fecha e o F5 não mostra de novo
 *   3. troca de conta na mesma aba (Caio -> Bia): Bia vê "Hoje é aniversário de Caio Membro"; ao sair e
 *      entrar de novo, não vê outra vez
 *   4. 375 px, tema escuro: tela de parabéns sem rolagem lateral
 * O pedido de período pela própria pessoa (34a) saiu na sessão 37: área e cargo só mudam pelo cadastro.
 *
 * Pré-requisitos: dados fictícios no backend de dev (banco no container konvex-dev-db-1) e Playwright à parte:
 *   API_URL=http://localhost:5002 APP_URL=http://localhost:4173 node e2e/aniversario-34a.mjs
 * No início e no fim: Paula volta a ficar pendente e ninguém viu os parabéns. Pode rodar de novo.
 */
import { createRequire } from 'node:module'
import { execSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { ajudaJaVista, aniversarioHoje, parabensNaoVisto, sql } from './parabens.mjs'

const APP = (process.env.APP_URL || 'http://localhost:5173').replace(/\/$/, '')
const PRINTS = new URL('./prints/', import.meta.url).pathname
const SENHA = 'Konvex@123'
const PAULA = 'paula@dev.konvex'
const CAIO = 'caio@dev.konvex'
const BIA = 'bia@dev.konvex'
const NOME_CAIO = 'Caio Membro'

function carregarPlaywright() {
  const require = createRequire(import.meta.url)
  try {
    return require('playwright')
  } catch {
    const global = execSync('npm root -g').toString().trim()
    return require(`${global}/playwright`)
  }
}

// ---------- banco (só preparação, conferência e limpeza) ----------
function arrumarBanco() {
  sql(`UPDATE usuarios SET curso=NULL, telefone=NULL, email_pessoal=NULL, ingresso=NULL, nascimento=NULL WHERE email='${PAULA}'`)
  parabensNaoVisto()
  ajudaJaVista() // as boas-vindas do Dash (29b) cobririam os cliques
}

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
    await paginaAtual?.screenshot({ path: `${PRINTS}aniversario-34a-falha.png` }).catch(() => {})
    console.log(`FALHA  ${nome}\n       ${e.message.split('\n').slice(0, 14).join('\n       ')}`)
  }
}
const exigir = (cond, msg) => {
  if (!cond) throw new Error(msg)
}

const SAIR = '[aria-label="Sair"]'
const semRolagemLateral = page => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)
const campoDaTela = (page, rotulo) => page.locator('label').filter({ hasText: new RegExp(`^${rotulo}`) })

/** Preenche o login que já está na tela (sem recarregar: é a troca de conta na mesma aba). */
async function preencherLogin(page, email) {
  await page.fill('input[type=email]', email)
  await page.fill('input[type=password]', SENHA)
  await page.press('input[type=password]', 'Enter')
}
async function abrirLogin(page, email) {
  await page.goto(`${APP}/#/login`)
  await preencherLogin(page, email)
}
const sair = async page => {
  await page.click(SAIR)
  await page.click('.swal2-confirm') // confirma a saída (27c)
  await page.waitForSelector('input[type=email]', { timeout: 15000 })
}

// Tela de parabéns
const parabens = page => page.locator('div.parabens[role=dialog]')
async function esperarParabens(page, titulo) {
  await parabens(page).waitFor({ timeout: 15000 })
  const texto = (await page.locator('#parabens-titulo').innerText()).trim()
  exigir(texto === titulo, `título dos parabéns: "${texto}" (esperado "${titulo}")`)
}
async function continuar(page) {
  await parabens(page).getByRole('button', { name: 'Continuar' }).click()
  await parabens(page).waitFor({ state: 'detached', timeout: 10000 })
}
/** Entra no sistema e confere que a tela de parabéns não aparece (a pessoa já fechou hoje). */
async function entrarSemParabens(page, email) {
  const resposta = page.waitForResponse(r => r.url().includes('/aniversariantes/hoje'), { timeout: 15000 })
  await preencherLogin(page, email)
  await page.waitForSelector(SAIR, { state: 'attached', timeout: 15000 })
  await resposta
  await page.waitForTimeout(500)
  exigir((await parabens(page).count()) === 0, `a tela de parabéns voltou para ${email}`)
}

// ---------- principal ----------
const { chromium } = carregarPlaywright()
mkdirSync(PRINTS, { recursive: true })
const errosConsole = []
let browser
let restaurarCaio = () => {}
try {
  restaurarCaio = aniversarioHoje(CAIO)
  arrumarBanco()
  browser = await chromium.launch()
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } })
  const page = await ctx.newPage()
  paginaAtual = page
  page.on('console', m => m.type() === 'error' && !/401|403|404/.test(m.text()) && errosConsole.push(m.text()))
  page.on('pageerror', e => errosConsole.push(e.message))
  // A aba não pode recarregar fora do F5 do passo 2: as trocas de conta são todas na mesma aba.
  let cargas = 0
  page.on('load', () => cargas++)

  await passo('1. Paula pendente completa o perfil com a data de nascimento e segue', async () => {
    await abrirLogin(page, PAULA)
    await page.getByRole('heading', { name: 'Complete seu perfil' }).waitFor({ timeout: 15000 })
    exigir(page.url().includes('/completar-perfil'), `url inesperada ${page.url()}`)
    await campoDaTela(page, 'Curso').locator('select').selectOption({ label: 'Engenharia Mecânica' })
    await campoDaTela(page, 'Telefone').locator('input').fill('11987654321')
    await campoDaTela(page, 'E-mail pessoal').locator('input').fill('paula@gmail.com')
    await campoDaTela(page, 'Ingresso na faculdade').locator('input').fill('20251')
    // Sem a data de nascimento não passa.
    await page.getByRole('button', { name: 'Salvar e continuar' }).click()
    await page.getByText('Informe a sua data de nascimento.').waitFor({ timeout: 5000 })
    await page.getByRole('button', { name: 'Entendi' }).click()
    exigir(page.url().includes('/completar-perfil'), 'saiu da tela sem a data de nascimento')
    const nascimento = campoDaTela(page, 'Data de nascimento').locator('input')
    await nascimento.fill('15/03/2001')
    exigir((await nascimento.inputValue()) === '15/03/2001', 'o campo de nascimento não ficou em dd/mm/aaaa')
    await page.screenshot({ path: `${PRINTS}aniversario-34a-1-completar.png`, fullPage: true })
    await page.getByRole('button', { name: 'Salvar e continuar' }).click()
    await page.waitForSelector(SAIR, { state: 'attached', timeout: 15000 })
    exigir(!page.url().includes('/completar-perfil'), 'continuou na tela de completar')
    const gravado = sql(`SELECT nascimento FROM usuarios WHERE email='${PAULA}'`)
    exigir(gravado === '2001-03-15', `banco: nascimento da Paula = "${gravado}"`)
    // Ela também vê o aniversário do dia; fecha para poder sair.
    await esperarParabens(page, `Hoje é aniversário de ${NOME_CAIO}`)
    await continuar(page)
    await sair(page)
  })

  await passo('2. aniversariante vê "Parabéns, Caio!"; Continuar fecha e o F5 não mostra de novo', async () => {
    await preencherLogin(page, CAIO)
    await esperarParabens(page, 'Parabéns, Caio!')
    await page.screenshot({ path: `${PRINTS}aniversario-34a-2-parabens.png` })
    const gravou = page.waitForResponse(r => r.url().includes('/aniversariantes/visto') && r.ok(), { timeout: 10000 })
    await continuar(page)
    await gravou
    const antes = cargas
    const resposta = page.waitForResponse(r => r.url().includes('/aniversariantes/hoje'), { timeout: 15000 })
    await page.reload()
    await page.waitForSelector(SAIR, { state: 'attached', timeout: 15000 })
    await resposta
    await page.waitForTimeout(500)
    exigir((await parabens(page).count()) === 0, 'o F5 mostrou os parabéns de novo')
    exigir(cargas === antes + 1, 'o F5 não recarregou a aba')
    cargas = 0
  })

  await passo('3. troca de conta na mesma aba: Bia vê "Hoje é aniversário de Caio Membro" e não vê de novo', async () => {
    await sair(page)
    await preencherLogin(page, BIA)
    await esperarParabens(page, `Hoje é aniversário de ${NOME_CAIO}`)
    exigir((await parabens(page).innerText()).includes('Aproveite para dar os parabéns.'), 'frase dos parabéns para os colegas')
    await page.screenshot({ path: `${PRINTS}aniversario-34a-3-colega.png` })
    await continuar(page)
    // Quem já fechou hoje não vê de novo ao entrar outra vez.
    await sair(page)
    await entrarSemParabens(page, BIA)
    exigir(cargas === 0, 'a aba recarregou na troca de conta')
  })

  await passo('4. celular (375 px), escuro: parabéns sem rolagem lateral', async () => {
    parabensNaoVisto(BIA)
    const m = await browser.newContext({ viewport: { width: 375, height: 800 }, colorScheme: 'dark', isMobile: true, hasTouch: true })
    await m.addInitScript(() => localStorage.setItem('tema', 'dark'))
    const p = await m.newPage()
    paginaAtual = p
    p.on('console', e => e.type() === 'error' && !/401|403|404/.test(e.text()) && errosConsole.push(e.text()))
    p.on('pageerror', e => errosConsole.push(e.message))
    await abrirLogin(p, BIA)
    await esperarParabens(p, `Hoje é aniversário de ${NOME_CAIO}`)
    exigir((await p.evaluate(() => document.documentElement.dataset.theme)) === 'dark', 'tema escuro não ligou')
    exigir(await semRolagemLateral(p), 'rolagem lateral na tela de parabéns')
    const cartao = await p.locator('.parabens-cartao').boundingBox()
    exigir(cartao.x >= 0 && cartao.x + cartao.width <= 375, `o cartão dos parabéns sai da tela (${cartao.x} + ${cartao.width})`)
    await p.screenshot({ path: `${PRINTS}aniversario-34a-4-parabens-375.png` })
    await continuar(p)
  })
} catch (e) {
  falhou = true
  console.log('FALHA preparação:', e.message)
} finally {
  await browser?.close().catch(() => {})
  try {
    arrumarBanco()
    restaurarCaio()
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
