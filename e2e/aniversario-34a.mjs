#!/usr/bin/env node
/**
 * Aniversário e pedido de período (sessão 34a), ponta a ponta, tudo pela tela (o banco só prepara e restaura):
 *   1. Paula (pendente) entra, cai em "Complete seu perfil"; sem a data de nascimento não passa; preenche e segue
 *   2. Caio (aniversariante de hoje nos dados fictícios) entra na mesma aba e vê "Parabéns, Caio!";
 *      "Continuar" fecha e o F5 não mostra de novo
 *   3. troca de conta na mesma aba (Caio -> Bia): Bia vê "Hoje é aniversário de Caio Membro"
 *   4. Bia pede um período passado no perfil e vê "Aguardando aprovação"
 *   5. troca de conta (Bia -> Gabi, gerente): o sininho mostra "Aprovar período" com o nome da Bia, leva ao
 *      perfil dela e a Gabi aprova
 *   6. troca de conta (Gabi -> Bia): a novidade "Seu período em Inovação foi aprovado" leva ao perfil,
 *      com o período na lista
 *   7. outro pedido; Gabi recusa com motivo; Bia vê o motivo no sininho e no perfil
 *   8. 375 px, tema escuro: tela de parabéns e lista de pedidos sem rolagem lateral
 *
 * Pré-requisitos: dados fictícios no backend de dev (banco no container konvex-dev-db-1) e Playwright à parte:
 *   API_URL=http://localhost:5002 APP_URL=http://localhost:4173 node e2e/aniversario-34a.mjs
 * No início e no fim: Paula volta a ficar pendente, ninguém viu os parabéns e os pedidos e períodos de teste
 * da Bia são apagados. Pode rodar de novo.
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
const GABI = 'gabi@dev.konvex'
const NOME_CAIO = 'Caio Membro'
const NOME_BIA = 'Bia Membro'
// Períodos pedidos pela Bia (datas que os dados fictícios não usam: servem de marca para a limpeza).
const APROVADO = { area: 'Inovação', inicio: '01/02/2025', fim: '01/06/2025', inicioIso: '2025-02-01' }
const RECUSADO = { area: 'Projetos', inicio: '01/07/2025', fim: '01/09/2025', inicioIso: '2025-07-01' }
const MOTIVO = 'Não consta na ata de 2025'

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
const DA_BIA = `usuario_codigo = (SELECT codigo FROM usuarios WHERE email = '${BIA}')`
function arrumarBanco() {
  sql(`UPDATE usuarios SET curso=NULL, telefone=NULL, email_pessoal=NULL, ingresso=NULL, nascimento=NULL WHERE email='${PAULA}'`)
  sql(`DELETE FROM periodos_area WHERE ${DA_BIA} AND inicio IN ('${APROVADO.inicioIso}', '${RECUSADO.inicioIso}')`)
  sql(`DELETE FROM pedidos_periodo WHERE ${DA_BIA}`) // os avisos dos pedidos saem junto (CASCADE)
  parabensNaoVisto()
  ajudaJaVista() // as boas-vindas do Dash (29b) cobririam os cliques
}
const codigoDe = email => sql(`SELECT codigo FROM usuarios WHERE email = '${email}'`)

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

// Perfil: cartão "Áreas e cargos"
const secao = page => page.locator('.card').filter({ has: page.getByRole('heading', { name: 'Áreas e cargos' }) })
const linhaPeriodo = (page, rotulo) => secao(page).locator('.ag.periodo:not(.pedido)').filter({ hasText: rotulo })
const linhaPedido = (page, rotulo) => secao(page).locator('.ag.periodo.pedido').filter({ hasText: rotulo })
const janela = page => page.locator('.modal.d-block form')
const campo = (page, rotulo) =>
  janela(page)
    .locator('label')
    .filter({ hasText: new RegExp(`^${rotulo}`) })
    .locator('select, input, textarea')
const salvarJanela = async page => {
  await janela(page).getByRole('button', { name: 'Salvar' }).click()
  await janela(page).waitFor({ state: 'detached', timeout: 15000 })
}
async function pedirPeriodo(page, { area, inicio, fim }) {
  await page.goto(`${APP}/#/perfil`) // só muda o hash: a aba não recarrega
  await secao(page).getByRole('button', { name: 'Pedir inclusão de período' }).click()
  await janela(page).waitFor({ timeout: 15000 })
  await campo(page, 'Área').selectOption({ label: area })
  await campo(page, 'Início').fill(inicio)
  await campo(page, 'Fim').fill(fim)
  await salvarJanela(page)
  await page.getByText('Pedido enviado para aprovação').waitFor({ timeout: 10000 })
  await linhaPedido(page, area).getByText('Aguardando aprovação').waitFor({ timeout: 15000 })
}

// Sininho
const sino = page => page.locator('.av-sino button.tg')
const painelDe = page => page.getByRole('dialog', { name: 'Avisos' })
async function abrirPainel(page) {
  await sino(page).waitFor({ timeout: 15000 })
  if ((await sino(page).getAttribute('aria-expanded')) !== 'true') await sino(page).click()
  await painelDe(page).waitFor({ timeout: 10000 })
  return painelDe(page)
}
/** Gabi abre o sininho, acha "Aprovar período" da Bia em "Precisa de você" e vai ao perfil dela. */
async function irAoPedidoPeloSino(page, codigoBia) {
  const painel = await abrirPainel(page)
  const item = painel.getByRole('region', { name: 'Precisa de você' }).locator('.av-item').filter({ hasText: 'Aprovar período' })
  await item.first().waitFor({ timeout: 15000 })
  const texto = await item.first().innerText()
  exigir(texto.includes(NOME_BIA), `o item do sininho não mostra o nome da pessoa: "${texto}"`)
  await item.first().click()
  await page.waitForURL(u => u.hash === `#/perfil/${codigoBia}`, { timeout: 15000 })
  await secao(page).waitFor({ timeout: 15000 })
}
/** Bia abre o sininho, clica na novidade e cai no próprio perfil. */
async function abrirNovidade(page, frase) {
  const painel = await abrirPainel(page)
  const novidade = painel.getByRole('region', { name: 'Novidades' }).locator('.av-item').filter({ hasText: frase })
  await novidade.first().waitFor({ timeout: 15000 })
  await novidade.first().click()
  await page.waitForURL(u => u.hash === '#/perfil', { timeout: 15000 })
  await secao(page).waitFor({ timeout: 15000 })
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
  const codigoBia = codigoDe(BIA)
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

  await passo('3. troca de conta na mesma aba: Bia vê "Hoje é aniversário de Caio Membro"', async () => {
    await sair(page)
    await preencherLogin(page, BIA)
    await esperarParabens(page, `Hoje é aniversário de ${NOME_CAIO}`)
    exigir((await parabens(page).innerText()).includes('Aproveite para dar os parabéns.'), 'frase dos parabéns para os colegas')
    await page.screenshot({ path: `${PRINTS}aniversario-34a-3-colega.png` })
    await continuar(page)
    exigir(cargas === 0, 'a aba recarregou na troca de conta')
  })

  await passo('4. Bia pede um período passado no perfil e vê "Aguardando aprovação"', async () => {
    await pedirPeriodo(page, APROVADO)
    const pedido = linhaPedido(page, APROVADO.area)
    const texto = await pedido.innerText()
    exigir(texto.includes(`de ${APROVADO.inicio} a ${APROVADO.fim}`), `datas do pedido: "${texto}"`)
    exigir((await pedido.getByRole('button', { name: 'Cancelar' }).count()) === 1, 'falta o botão Cancelar do pedido')
    exigir((await pedido.getByRole('button', { name: 'Aprovar' }).count()) === 0, 'a própria pessoa vê "Aprovar"')
    exigir((await linhaPeriodo(page, APROVADO.area).count()) === 0, 'o pedido já virou período sem aprovação')
    await secao(page).screenshot({ path: `${PRINTS}aniversario-34a-4-pedido.png` })
  })

  await passo('5. troca de conta: sininho da gerente mostra "Aprovar período", leva ao perfil e ela aprova', async () => {
    await sair(page)
    await preencherLogin(page, GABI)
    await esperarParabens(page, `Hoje é aniversário de ${NOME_CAIO}`)
    await continuar(page)
    await abrirPainel(page)
    await page.screenshot({ path: `${PRINTS}aniversario-34a-5-sininho.png` })
    await irAoPedidoPeloSino(page, codigoBia)
    const pedido = linhaPedido(page, APROVADO.area)
    await pedido.getByText('Aguardando aprovação').waitFor({ timeout: 15000 })
    exigir((await pedido.getByRole('button', { name: 'Cancelar' }).count()) === 0, 'a gerente vê "Cancelar" no pedido de outra pessoa')
    await pedido.getByRole('button', { name: 'Aprovar' }).click()
    await page.getByText('Aprovar este período?').waitFor({ timeout: 5000 })
    await page.click('.swal2-confirm')
    await page.getByText('Período aprovado').waitFor({ timeout: 10000 })
    await pedido.waitFor({ state: 'detached', timeout: 15000 })
    await linhaPeriodo(page, APROVADO.area).waitFor({ timeout: 15000 })
    exigir(cargas === 0, 'a aba recarregou na troca de conta')
  })

  await passo('6. troca de conta: Bia vê a novidade da aprovação e o período na lista', async () => {
    await sair(page)
    await entrarSemParabens(page, BIA)
    await abrirNovidade(page, `Seu período em ${APROVADO.area} foi aprovado`)
    const periodo = linhaPeriodo(page, APROVADO.area)
    await periodo.waitFor({ timeout: 15000 })
    const texto = await periodo.innerText()
    exigir(texto.includes(APROVADO.inicio) && texto.includes(APROVADO.fim), `datas do período aprovado: "${texto}"`)
    exigir((await secao(page).locator('.ag.periodo.pedido').count()) === 0, 'o pedido aprovado continua na lista de pedidos')
    await secao(page).screenshot({ path: `${PRINTS}aniversario-34a-6-aprovado.png` })
    exigir(cargas === 0, 'a aba recarregou na troca de conta')
  })

  await passo('7. outro pedido: gerente recusa com motivo e Bia vê o motivo', async () => {
    await pedirPeriodo(page, RECUSADO)
    await sair(page)
    await entrarSemParabens(page, GABI)
    await irAoPedidoPeloSino(page, codigoBia)
    await linhaPedido(page, RECUSADO.area).getByRole('button', { name: 'Recusar' }).click()
    await janela(page).waitFor({ timeout: 15000 })
    // Sem motivo não recusa.
    await janela(page).getByRole('button', { name: 'Salvar' }).click()
    await page.waitForTimeout(500)
    exigir(await janela(page).isVisible(), 'a janela de recusa fechou sem motivo')
    if (await page.locator('.swal2-confirm').isVisible()) await page.click('.swal2-confirm')
    await campo(page, 'Motivo').fill(MOTIVO)
    await salvarJanela(page)
    await page.getByText('Pedido recusado').waitFor({ timeout: 10000 })
    await linhaPedido(page, RECUSADO.area).getByText(`Recusado: ${MOTIVO}`).waitFor({ timeout: 15000 })
    exigir((await linhaPedido(page, RECUSADO.area).getByRole('button').count()) === 0, 'pedido recusado ainda mostra botões')
    exigir((await linhaPeriodo(page, RECUSADO.area).count()) === 0, 'o pedido recusado virou período')
    await sair(page)
    await entrarSemParabens(page, BIA)
    await abrirPainel(page)
    await page.screenshot({ path: `${PRINTS}aniversario-34a-7-sininho.png` })
    await abrirNovidade(page, `Seu pedido de período em ${RECUSADO.area} foi recusado: ${MOTIVO}`)
    await linhaPedido(page, RECUSADO.area).getByText(`Recusado: ${MOTIVO}`).waitFor({ timeout: 15000 })
    exigir((await linhaPeriodo(page, RECUSADO.area).count()) === 0, 'o pedido recusado aparece como período')
    await secao(page).screenshot({ path: `${PRINTS}aniversario-34a-7-recusado.png` })
    exigir(cargas === 0, 'a aba recarregou na troca de conta')
  })

  await passo('8. celular (375 px), escuro: parabéns e lista de pedidos sem rolagem lateral', async () => {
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
    await p.screenshot({ path: `${PRINTS}aniversario-34a-8-parabens-375.png` })
    await continuar(p)
    // Um pedido pendente junto do recusado: a linha com selo e botão é a mais larga.
    await pedirPeriodo(p, { area: 'Capacitação', inicio: RECUSADO.inicio, fim: RECUSADO.fim })
    await linhaPedido(p, RECUSADO.area).getByText(`Recusado: ${MOTIVO}`).waitFor({ timeout: 15000 })
    await p
      .locator('.swal2-container')
      .waitFor({ state: 'detached', timeout: 10000 })
      .catch(() => {})
    exigir(await semRolagemLateral(p), 'rolagem lateral no perfil com pedidos')
    const caixa = await secao(p).locator('.pedidos-periodo').boundingBox()
    exigir(caixa.x >= 0 && caixa.x + caixa.width <= 375, `a lista de pedidos sai da tela (${caixa.x} + ${caixa.width})`)
    await secao(p).scrollIntoViewIfNeeded()
    await secao(p).screenshot({ path: `${PRINTS}aniversario-34a-8-pedidos-375.png` })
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
