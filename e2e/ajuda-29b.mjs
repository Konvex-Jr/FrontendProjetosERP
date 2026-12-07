#!/usr/bin/env node
/**
 * Ajuda do Dash e caixa de sugestões (sessão 29b), ponta a ponta, tudo pela tela (o banco só prepara e confere):
 *   1. Caio (aniversariante dos dados fictícios) entra: primeiro os parabéns, só depois as boas-vindas do Dash;
 *      "Começar o passeio" abre o passeio do Dashboard; Pular grava `passeio:dashboard`
 *   2. Tarefas: o passeio aparece sozinho na primeira visita; Pular; o F5 não traz de novo
 *   3. painel do Dash: Caio (membro, não lidera) não vê "Aprovar ou devolver tarefas"; troca de conta na mesma
 *      aba para a Lia (gerente): "Agora não" nas boas-vindas desliga os passeios, e ela vê o tutorial de aprovar
 *   4. Lia manda uma sugestão pelo Dash; a diretora lê na aba Sugestões; a Gabi (gerente) não tem a aba
 *   5. Caio usa "Rever as boas-vindas e os passeios" no perfil: as boas-vindas voltam; "Agora não" desliga
 *   6. troca de conta na mesma aba (Caio -> Bia): as boas-vindas são da Bia; fechar com Esc não desliga os
 *      passeios (o do Dashboard aparece em seguida)
 *   7. 375 px, tema escuro: balão do passeio e tutorial dentro da tela, sem rolagem lateral
 *   8. link de fora (`?tarefa=`) com o Caio sem chaves: a ficha abre e nada do Dash por cima; a próxima tela traz
 *      as boas-vindas
 *   9. a diretora entra em Configurações (sem passeio): "Começar o passeio" leva ao Dashboard
 *
 * Pré-requisitos: dados fictícios no backend de dev (banco no container konvex-dev-db-1) e Playwright à parte:
 *   API_URL=http://localhost:5002 APP_URL=http://localhost:5173 node e2e/ajuda-29b.mjs
 * No início, o aniversário do Caio vai para hoje e Caio, Lia e Bia perdem (a diretora perde no passo 9) as chaves da ajuda (os demais ficam como quem já viu). No fim, todos voltam a
 * ficar como quem já viu, para os outros scripts, e o Caio volta ao nascimento de antes. Pode rodar de novo.
 */
import { mkdirSync } from 'node:fs'
import { chromium } from './playwright.mjs'
import { ajudaJaVista, aniversarioHoje, parabensJaVisto, parabensNaoVisto, sql } from './parabens.mjs'

const APP = (process.env.APP_URL || 'http://localhost:5173').replace(/\/$/, '')
const PRINTS = new URL('./prints/', import.meta.url).pathname
const SENHA = 'Konvex@123'
const CAIO = 'caio@dev.konvex'
const LIA = 'lia@dev.konvex'
const BIA = 'bia@dev.konvex'
const GABI = 'gabi@dev.konvex'
const DIRETORA = ['dev@konvexjr.com.br', 'konvex-dev']
const MARCA = 'e2e-29b'
const TEXTO_SUGESTAO = `${MARCA}: o filtro de tarefas some quando troco de projeto (${Date.now()})`

// ---------- banco (só preparação e conferência) ----------
const TESTADAS = [CAIO, LIA, BIA].map(e => `'${e}'`).join(', ')
let restaurarCaio = () => {}
function arrumarBanco() {
  restaurarCaio = aniversarioHoje(CAIO)
  parabensJaVisto() // todos já viram os parabéns e as boas-vindas...
  sql(`DELETE FROM ajuda_vistas WHERE usuario_codigo IN (SELECT codigo FROM usuarios WHERE email IN (${TESTADAS}))`)
  parabensNaoVisto(CAIO) // ...menos o Caio (parabéns) e os três testados (Dash)
  sql(`DELETE FROM sugestoes WHERE texto LIKE '${MARCA}%'`)
}
const chaves = email =>
  sql(
    `SELECT string_agg(chave, ',' ORDER BY chave) FROM ajuda_vistas WHERE usuario_codigo = (SELECT codigo FROM usuarios WHERE email = '${email}')`,
  )
const temChave = (email, chave) => chaves(email).split(',').includes(chave)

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
    await paginaAtual?.screenshot({ path: `${PRINTS}ajuda-29b-falha.png` }).catch(() => {})
    console.log(`FALHA  ${nome}\n       ${e.message.split('\n').slice(0, 14).join('\n       ')}`)
  }
}
const exigir = (cond, msg) => {
  if (!cond) throw new Error(msg)
}
const esperar = async (fn, msg, ms = 5000) => {
  const fim = Date.now() + ms
  while (Date.now() < fim) {
    if (await fn()) return
    await new Promise(r => setTimeout(r, 150))
  }
  throw new Error(msg)
}

const SAIR = '[aria-label="Sair"]'
const semRolagemLateral = page => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)

async function preencherLogin(page, email, senha = SENHA) {
  await page.fill('input[type=email]', email)
  await page.fill('input[type=password]', senha)
  await page.press('input[type=password]', 'Enter')
  await page.waitForSelector(SAIR, { state: 'attached', timeout: 15000 })
}
const sair = async page => {
  await page.click(SAIR)
  await page.click('.swal2-confirm')
  await page.waitForSelector('input[type=email]', { timeout: 15000 })
}
const ir = (page, rota) => page.goto(`${APP}/#${rota}`)

// Dash
const boasVindas = page => page.locator('.dj-boas[role=dialog]')
const balao = page => page.locator('.dj-balao[role=dialog]')
const tituloDoBalao = page => balao(page).locator('#dj-passo-titulo').innerText()
const painel = page => page.locator('.dj-painel')
async function abrirPainel(page) {
  await page.click('.dj-botao')
  await painel(page).waitFor({ timeout: 5000 })
}
const tutoriaisDoPainel = async page => (await painel(page).locator('.dj-item > span').allInnerTexts()).map(t => t.trim())
async function semBalao(page, msg) {
  await page.waitForTimeout(2000) // o passeio procura os alvos por até 1,5 s
  exigir((await balao(page).count()) === 0, msg)
}

const browser = await chromium.launch()
mkdirSync(PRINTS, { recursive: true })
arrumarBanco()

try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, colorScheme: 'light' })
  await ctx.addInitScript(() => localStorage.setItem('tema', 'light'))
  const page = await ctx.newPage()
  paginaAtual = page

  await passo('1. parabéns antes das boas-vindas; passeio do Dashboard', async () => {
    await ir(page, '/login')
    await preencherLogin(page, CAIO)
    await page.locator('div.parabens[role=dialog]').waitFor({ timeout: 15000 })
    await page.waitForTimeout(800)
    exigir((await boasVindas(page).count()) === 0, 'boas-vindas abertas junto com os parabéns')
    await page.getByRole('button', { name: 'Continuar' }).click()
    await boasVindas(page).waitFor({ timeout: 10000 })
    const titulo = (await page.locator('#dj-boas-titulo').innerText()).trim()
    exigir(titulo === 'Olá, Caio! Eu sou o Dash', `título das boas-vindas: "${titulo}"`)
    await page.getByRole('button', { name: 'Começar o passeio' }).click()
    await balao(page).waitFor({ timeout: 5000 })
    exigir((await tituloDoBalao(page)) === 'O menu', `primeiro passo: "${await tituloDoBalao(page)}"`)
    await page.screenshot({ path: `${PRINTS}ajuda-29b-passeio.png` })
    await balao(page).getByRole('button', { name: 'Próximo' }).click()
    exigir((await tituloDoBalao(page)) === 'O sininho', 'Próximo não avançou para "O sininho"')
    await balao(page).getByRole('button', { name: 'Pular' }).click()
    await balao(page).waitFor({ state: 'detached', timeout: 5000 })
    await esperar(() => temChave(CAIO, 'passeio:dashboard'), `chaves do Caio: ${chaves(CAIO)}`)
    exigir(temChave(CAIO, 'boas-vindas') && !temChave(CAIO, 'passeios:desligados'), `chaves do Caio: ${chaves(CAIO)}`)
  })

  await passo('2. passeio de Tarefas na primeira visita; não volta depois do F5', async () => {
    await ir(page, '/tarefas')
    await balao(page).waitFor({ timeout: 8000 })
    exigir((await tituloDoBalao(page)) === 'Quadro ou lista', `primeiro passo de Tarefas: "${await tituloDoBalao(page)}"`)
    await page.keyboard.press('Escape')
    await balao(page).waitFor({ state: 'detached', timeout: 5000 })
    await esperar(() => temChave(CAIO, 'passeio:tarefas'), `chaves do Caio: ${chaves(CAIO)}`)
    await page.reload()
    await page.waitForSelector(SAIR, { state: 'attached', timeout: 15000 })
    await semBalao(page, 'o passeio de Tarefas voltou depois do F5')
  })

  await passo('3. tutoriais pelo cargo: Caio sem "aprovar"; troca para a Lia, "Agora não", Lia com "aprovar"', async () => {
    await abrirPainel(page)
    let lista = await tutoriaisDoPainel(page)
    exigir(lista.includes('Criar uma tarefa'), `tutoriais do Caio: ${lista.join(' | ')}`)
    exigir(!lista.includes('Aprovar ou devolver tarefas'), `Caio (membro) vê o tutorial de aprovar: ${lista.join(' | ')}`)
    await page.keyboard.press('Escape')
    await sair(page)
    await preencherLogin(page, LIA)
    await boasVindas(page).waitFor({ timeout: 10000 })
    const titulo = (await page.locator('#dj-boas-titulo').innerText()).trim()
    exigir(titulo === 'Olá, Lia! Eu sou o Dash', `boas-vindas depois da troca: "${titulo}"`)
    await page.getByRole('button', { name: 'Agora não' }).click()
    await boasVindas(page).waitFor({ state: 'detached', timeout: 5000 })
    await esperar(() => temChave(LIA, 'passeios:desligados'), `chaves da Lia: ${chaves(LIA)}`)
    await ir(page, '/tarefas')
    await semBalao(page, 'passeio apareceu depois de "Agora não"')
    await abrirPainel(page)
    lista = await tutoriaisDoPainel(page)
    exigir(lista.includes('Aprovar ou devolver tarefas'), `Lia (gerente) não vê o tutorial de aprovar: ${lista.join(' | ')}`)
    await painel(page)
      .getByRole('button', { name: /Aprovar ou devolver/ })
      .click()
    const tutorial = page.locator('.dj-tutorial[role=dialog]')
    await tutorial.waitFor({ timeout: 5000 })
    await tutorial.getByRole('button', { name: 'Próximo' }).click()
    await tutorial.getByRole('button', { name: 'Próximo' }).click()
    await tutorial.getByRole('button', { name: 'Entendi' }).click()
    await tutorial.waitFor({ state: 'detached', timeout: 5000 })
  })

  await passo('4. Lia manda sugestão; diretora lê; Gabi sem a aba', async () => {
    await abrirPainel(page)
    await painel(page).getByRole('button', { name: 'Enviar sugestão ou problema' }).click()
    const form = page.locator('form.dj-tutorial')
    await form.waitFor({ timeout: 5000 })
    await form.locator('label', { hasText: 'Problema' }).click()
    // Texto em branco não sai.
    await form.locator('#dj-sug-texto').fill('   ')
    await form.getByRole('button', { name: /Enviar/ }).click()
    await form.locator('.dj-erro').waitFor({ timeout: 3000 })
    await form.locator('#dj-sug-texto').fill(TEXTO_SUGESTAO)
    await form.getByRole('button', { name: /Enviar/ }).click()
    await page.getByText('Recebi! A diretoria vai ler.').waitFor({ timeout: 8000 })
    await form.waitFor({ state: 'detached', timeout: 5000 })
    const gravada = sql(`SELECT tipo || '|' || tela FROM sugestoes WHERE texto = '${TEXTO_SUGESTAO}'`)
    exigir(gravada === 'problema|/tarefas', `sugestão gravada: "${gravada}"`)

    await sair(page)
    await preencherLogin(page, ...DIRETORA)
    await ir(page, '/configuracoes')
    await page.getByRole('button', { name: 'Sugestões', exact: true }).click()
    await page.getByText(TEXTO_SUGESTAO).waitFor({ timeout: 8000 })
    const linha = page.locator('tr', { hasText: TEXTO_SUGESTAO })
    const textoLinha = await linha.innerText()
    exigir(/Lia/.test(textoLinha) && /Problema/.test(textoLinha) && textoLinha.includes('/tarefas'), `linha da sugestão: ${textoLinha}`)

    await sair(page)
    await preencherLogin(page, GABI)
    await ir(page, '/configuracoes')
    await page.waitForTimeout(1500)
    exigir((await page.getByRole('button', { name: 'Sugestões', exact: true }).count()) === 0, 'Gabi (gerente) tem a aba Sugestões')
  })

  await passo('5. "Rever" no perfil traz as boas-vindas; "Agora não" desliga', async () => {
    await sair(page)
    await preencherLogin(page, CAIO) // parabéns do Caio já fechados no passo 1
    await ir(page, '/perfil')
    // Primeira visita do Caio ao perfil: o passeio aparece; fecha antes de clicar.
    await balao(page).waitFor({ timeout: 8000 })
    await balao(page).getByRole('button', { name: 'Pular' }).click()
    await balao(page).waitFor({ state: 'detached', timeout: 5000 })
    await page.getByRole('button', { name: 'Rever as boas-vindas e os passeios' }).click()
    await boasVindas(page).waitFor({ timeout: 8000 })
    await esperar(() => chaves(CAIO) === '', `chaves do Caio depois de rever: ${chaves(CAIO)}`)
    await page.getByRole('button', { name: 'Agora não' }).click()
    await boasVindas(page).waitFor({ state: 'detached', timeout: 5000 })
    await esperar(() => temChave(CAIO, 'passeios:desligados'), `chaves do Caio: ${chaves(CAIO)}`)
    await ir(page, '/biblioteca')
    await semBalao(page, 'passeio apareceu depois de "Agora não"')
  })

  await passo('6. troca de conta (Caio -> Bia): boas-vindas da Bia; Esc não desliga os passeios', async () => {
    await sair(page)
    await preencherLogin(page, BIA)
    await boasVindas(page).waitFor({ timeout: 10000 })
    const titulo = (await page.locator('#dj-boas-titulo').innerText()).trim()
    exigir(titulo === 'Olá, Bia! Eu sou o Dash', `boas-vindas depois da troca: "${titulo}"`)
    await page.keyboard.press('Escape')
    await boasVindas(page).waitFor({ state: 'detached', timeout: 5000 })
    await balao(page).waitFor({ timeout: 8000 }) // passeio da tela atual segue valendo
    await esperar(() => temChave(BIA, 'boas-vindas') && !temChave(BIA, 'passeios:desligados'), `chaves da Bia: ${chaves(BIA)}`)
    await balao(page).getByRole('button', { name: 'Pular' }).click()
    await balao(page).waitFor({ state: 'detached', timeout: 5000 })
  })
  await ctx.close()

  await passo('7. 375 px escuro: balão e tutorial dentro da tela', async () => {
    const cel = await browser.newContext({ viewport: { width: 375, height: 740 }, colorScheme: 'dark', hasTouch: true, isMobile: true })
    await cel.addInitScript(() => localStorage.setItem('tema', 'dark'))
    const p = await cel.newPage()
    paginaAtual = p
    await ir(p, '/login')
    await preencherLogin(p, BIA) // Bia tem só "boas-vindas" e "passeio:dashboard": Tarefas é primeira visita
    await ir(p, '/tarefas')
    await balao(p).waitFor({ timeout: 8000 })
    await p.waitForTimeout(400)
    const caixa = await balao(p).boundingBox()
    exigir(
      caixa && caixa.x >= 0 && caixa.x + caixa.width <= 375 && caixa.y >= 0 && caixa.y + caixa.height <= 740,
      `balão fora da tela: ${JSON.stringify(caixa)}`,
    )
    exigir(await semRolagemLateral(p), 'rolagem lateral com o passeio aberto')
    await p.screenshot({ path: `${PRINTS}ajuda-29b-375-passeio.png` })
    await balao(p).getByRole('button', { name: 'Pular' }).click()
    await balao(p).waitFor({ state: 'detached', timeout: 5000 })
    const botao = await p.locator('.dj-botao').boundingBox()
    exigir(botao && botao.x + botao.width <= 375 && botao.y + botao.height <= 740, `botão do Dash fora da tela: ${JSON.stringify(botao)}`)
    await p.click('.dj-botao')
    await painel(p).waitFor({ timeout: 5000 })
    await painel(p).locator('.dj-item').first().click()
    const tutorial = p.locator('.dj-tutorial[role=dialog]')
    await tutorial.waitFor({ timeout: 5000 })
    await p.waitForTimeout(400)
    const t = await tutorial.boundingBox()
    exigir(t && t.x >= 0 && t.x + t.width <= 375, `tutorial fora da tela: ${JSON.stringify(t)}`)
    exigir(await semRolagemLateral(p), 'rolagem lateral com o tutorial aberto')
    await p.screenshot({ path: `${PRINTS}ajuda-29b-375-tutorial.png` })
    await cel.close()
  })

  await passo('8. link de fora (?tarefa=): a ficha abre e a ajuda espera a próxima tela', async () => {
    sql(`DELETE FROM ajuda_vistas WHERE usuario_codigo = (SELECT codigo FROM usuarios WHERE email = '${CAIO}')`)
    const [tarefa, projeto] = sql(
      `SELECT t.codigo || '|' || t.projeto_codigo FROM tarefas t JOIN tarefa_responsaveis r ON r.tarefa_codigo = t.codigo JOIN usuarios u ON u.codigo = r.usuario_codigo WHERE u.email = '${CAIO}' AND t.excluida_em IS NULL AND t.status <> 'concluida' LIMIT 1`,
    ).split('|')
    exigir(tarefa && projeto, 'Caio sem tarefa aberta nos dados fictícios')
    const c = await browser.newContext({ viewport: { width: 1280, height: 800 } })
    const p = await c.newPage()
    paginaAtual = p
    await ir(p, `/tarefas?tarefa=${tarefa}&projeto=${projeto}`)
    await p.waitForSelector('input[type=email]', { timeout: 15000 })
    await preencherLogin(p, CAIO)
    const ficha = p.getByRole('dialog', { name: 'Detalhes da tarefa' })
    await ficha.waitFor({ timeout: 15000 })
    await p.waitForTimeout(2500)
    exigir((await boasVindas(p).count()) === 0 && (await balao(p).count()) === 0, 'a ajuda abriu por cima da ficha da tarefa')
    await p.keyboard.press('Escape')
    await ficha.waitFor({ state: 'detached', timeout: 5000 })
    await ir(p, '/capacitacoes')
    await boasVindas(p).waitFor({ timeout: 8000 })
    await c.close()
  })

  await passo('9. "Começar o passeio" numa tela sem passeio leva ao Dashboard', async () => {
    sql(`DELETE FROM ajuda_vistas WHERE usuario_codigo = (SELECT codigo FROM usuarios WHERE email = '${DIRETORA[0]}')`)
    const c = await browser.newContext({ viewport: { width: 1280, height: 800 } })
    const p = await c.newPage()
    paginaAtual = p
    await ir(p, '/configuracoes')
    await p.waitForSelector('input[type=email]', { timeout: 15000 })
    await preencherLogin(p, ...DIRETORA)
    await boasVindas(p).waitFor({ timeout: 10000 })
    exigir(p.url().includes('/configuracoes'), `URL antes: ${p.url()}`)
    await p.getByRole('button', { name: 'Começar o passeio' }).click()
    await balao(p).waitFor({ timeout: 8000 })
    exigir((await tituloDoBalao(p)) === 'O menu', `primeiro passo: "${await tituloDoBalao(p)}"`)
    exigir(/#\/$/.test(p.url()), `URL depois: ${p.url()}`)
    await c.close()
  })
} finally {
  await browser.close()
  ajudaJaVista()
  parabensNaoVisto()
  restaurarCaio()
}

if (falhou) process.exit(1)
console.log('Ajuda do Dash ok.')
