#!/usr/bin/env node
/**
 * Certificado por projeto (sessão 36), pela tela.
 *
 *   1. presidente, Configurações → Certificado: sem nomes, Caio vê o erro ao gerar; depois preenche os dois nomes
 *   2. Caio, Meu perfil: cartão Certificados com o projeto concluído, horas iguais às da API
 *   3. PDF (window.print trocado): nome, projeto, horas, os dois nomes, "Presidente", "Professor orientador", sem "·"
 *   4. troca de conta na mesma aba (Caio → Davi, que não está no projeto): cartão sem o projeto do Caio
 *   5. celular (375 px), escuro: cartão sem rolagem lateral
 *
 * Preparação no banco de dev (desfeita no fim): o projeto "Site institucional (fictício)" fica concluído e os nomes
 * do certificado começam vazios.
 *
 *   NODE_PATH=<pasta>/node_modules API_URL=http://localhost:5002 APP_URL=http://localhost:4173 node e2e/certificado-36.mjs
 */
import { execSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { chromium } from './playwright.mjs'
import { parabensJaVisto } from './parabens.mjs'

const APP = (process.env.APP_URL || 'http://localhost:5173').replace(/\/$/, '')
const API = (process.env.API_URL || 'http://localhost:5001').replace(/\/$/, '')
const DB = process.env.DB_CONTAINER || 'konvex-dev-db-1'
const PRINTS = new URL('./prints/', import.meta.url).pathname
const SENHA = 'Konvex@123'
const PRESIDENTE = [process.env.ADMIN_EMAIL || 'dev@konvexjr.com.br', process.env.ADMIN_PASSWORD || 'konvex-dev']
const CAIO = ['caio@dev.konvex', SENHA]
const DAVI = ['davi@dev.konvex', SENHA]
const PROJETO = 'Site institucional (fictício)'

const sql = comando =>
  execSync(`docker exec -i ${DB} psql -U postgres -d konvex_dev -At -v ON_ERROR_STOP=1`, { input: comando }).toString().trim()

async function api(metodo, caminho, corpo, token) {
  const r = await fetch(`${API}${caminho}`, {
    method: metodo,
    headers: { 'Content-Type': 'application/json', ...(token ? { 'access-token': token } : {}) },
    body: corpo ? JSON.stringify(corpo) : undefined,
  })
  const texto = await r.text()
  if (!r.ok) throw new Error(`${metodo} ${caminho} -> ${r.status} ${texto}`)
  return texto ? JSON.parse(texto) : null
}
const entrarApi = async ([email, senha]) => (await api('POST', '/auth/login', { email, senha })).token

let paginaAtual
let falhou = false
const passo = async (nome, fn) => {
  if (falhou) return console.log(`PULADO ${nome}`)
  try {
    await fn()
    console.log(`ok     ${nome}`)
  } catch (e) {
    falhou = true
    await paginaAtual?.screenshot({ path: `${PRINTS}certificado-36-falha.png` }).catch(() => {})
    console.log(`FALHA  ${nome}\n       ${e.message.split('\n').slice(0, 14).join('\n       ')}`)
  }
}
const exigir = (cond, msg) => {
  if (!cond) throw new Error(msg)
}

async function entrar(page, [email, senha]) {
  await page.goto(`${APP}/#/login`)
  await page.fill('input[type=email]', email)
  await page.fill('input[type=password]', senha)
  await page.press('input[type=password]', 'Enter')
  await page.waitForSelector('[aria-label="Sair"]', { state: 'attached', timeout: 15000 })
}
async function trocar(page, conta) {
  await page.click('[aria-label="Sair"]')
  await page.click('.swal2-confirm')
  await page.waitForSelector('input[type=email]', { timeout: 15000 })
  await entrar(page, conta)
}
async function abrirPerfil(page) {
  await page.goto(`${APP}/#/perfil`)
  await page.getByRole('heading', { name: 'Certificados' }).waitFor({ timeout: 15000 })
}
const cartao = page => page.locator('.card', { has: page.getByRole('heading', { name: 'Certificados' }) })
const textoPortal = page => page.locator('.impressao-raiz.imp-cert').evaluate(e => e.innerText || e.textContent)
const fecharAlerta = page => page.locator('.swal2-confirm').click()

const antes = sql(
  `SELECT status || '|' || (SELECT presidente_nome || '|' || orientador_nome FROM config_certificado) FROM projetos WHERE nome = '${PROJETO}'`,
)
const [statusAntes, presAntes, oriAntes] = antes.split('|')
const restaurar = () => {
  sql(`UPDATE projetos SET status = '${statusAntes}' WHERE nome = '${PROJETO}'`)
  sql(`UPDATE config_certificado SET presidente_nome = '${presAntes}', orientador_nome = '${oriAntes}'`)
}

let browser
try {
  mkdirSync(PRINTS, { recursive: true })
  await parabensJaVisto()
  sql(`UPDATE projetos SET status = 'concluido' WHERE nome = '${PROJETO}'`)
  sql(`UPDATE config_certificado SET presidente_nome = '', orientador_nome = ''`)
  const esperado = (await api('GET', '/certificados', null, await entrarApi(CAIO))).find(c => c.projeto === PROJETO)
  exigir(esperado, 'a API não lista o projeto concluído para o Caio')

  browser = await chromium.launch()
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } })
  await ctx.addInitScript(() => {
    window.__impressoes = 0
    window.print = () => {
      window.__impressoes++
    }
  })
  const page = (paginaAtual = await ctx.newPage())

  await passo('1. sem nomes, Caio recebe o aviso; presidente preenche em Configurações → Certificado', async () => {
    await entrar(page, CAIO)
    await abrirPerfil(page)
    await cartao(page)
      .getByRole('button', { name: `Gerar o certificado do projeto ${PROJETO} em PDF` })
      .click()
    await page.locator('.swal2-popup').getByText('Peça à diretoria').waitFor({ timeout: 10000 })
    await fecharAlerta(page)
    await trocar(page, PRESIDENTE)
    await page.goto(`${APP}/#/configuracoes`)
    await page.getByRole('button', { name: 'Certificado', exact: true }).click()
    exigir((await page.locator('.nomes-certificado').innerText()).includes('Não informado'), 'deveria mostrar "Não informado"')
    await page
      .locator('.card', { has: page.locator('.nomes-certificado') })
      .getByRole('button')
      .click()
    await page.getByLabel('Presidente').fill('Ana Presidente')
    await page.getByLabel('Professor orientador').fill('Prof. Rui Lima')
    await page.getByRole('button', { name: 'Salvar' }).click()
    await page.locator('.nomes-certificado').getByText('Prof. Rui Lima').waitFor({ timeout: 10000 })
  })

  await passo('2. Caio vê o cartão com o projeto e as horas da API', async () => {
    await trocar(page, CAIO)
    await abrirPerfil(page)
    const texto = await cartao(page).innerText()
    exigir(texto.includes(PROJETO), `sem o projeto no cartão: ${texto}`)
    const horas = `${String(esperado.horas).replace('.', ',')} hora`
    exigir(texto.includes(horas), `horas diferentes (${horas}): ${texto}`)
    exigir(!texto.includes('·'), 'cartão com "·"')
  })

  await passo('3. PDF com nome, projeto, horas e as duas assinaturas', async () => {
    await cartao(page)
      .getByRole('button', { name: `Gerar o certificado do projeto ${PROJETO} em PDF` })
      .click()
    await page.locator('.impressao-raiz.imp-cert').waitFor({ state: 'attached', timeout: 10000 })
    const t = await textoPortal(page)
    for (const trecho of [
      'Certificado',
      'Caio',
      PROJETO,
      'carga horária',
      'Ana Presidente',
      'Prof. Rui Lima',
      'Presidente',
      'Professor orientador',
    ])
      exigir(t.includes(trecho), `PDF sem "${trecho}": ${t}`)
    exigir(!t.includes('·'), 'PDF com "·"')
    exigir((await page.evaluate(() => window.__impressoes)) === 1, 'window.print não foi chamado uma vez')
    await page.evaluate(() => dispatchEvent(new Event('afterprint')))
    await page.locator('.impressao-raiz').waitFor({ state: 'detached', timeout: 5000 })
  })

  await passo('4. troca de conta (Caio → Davi): cartão sem o projeto do Caio', async () => {
    await trocar(page, DAVI)
    await abrirPerfil(page)
    await page.waitForTimeout(500)
    const texto = await cartao(page).innerText()
    exigir(!texto.includes(PROJETO), `Davi vê o projeto do Caio: ${texto}`)
  })

  await passo('5. celular (375 px), escuro: sem rolagem lateral', async () => {
    const cel = await browser.newContext({ viewport: { width: 375, height: 800 }, colorScheme: 'dark' })
    const p = (paginaAtual = await cel.newPage())
    await entrar(p, CAIO)
    await abrirPerfil(p)
    await cartao(p).scrollIntoViewIfNeeded()
    const larga = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)
    await p.screenshot({ path: `${PRINTS}certificado-36-celular.png`, fullPage: true })
    exigir(!larga, 'página com rolagem lateral no celular')
    await cel.close()
  })
} finally {
  await browser?.close()
  restaurar()
}
process.exit(falhou ? 1 : 0)
