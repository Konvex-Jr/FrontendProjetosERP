#!/usr/bin/env node
/**
 * Relatórios da sessão 35b, pela tela.
 *
 *   1. presidente, Contribuição: coluna "Com atraso"; o primeiro clique ordena do maior para o menor
 *   2. busca "Bia" na tabela e "Baixar CSV": o arquivo leva só a linha da Bia
 *   3. Resumo "Por projeto": cabeçalho Projeto e linhas; volta para "Por área" com Execução
 *   4. filtro Classe no Resumo e na Contribuição: a tela recarrega sem erro
 *   5. Projetos: filtro Classe deixa só cartões daquela classe
 *   6. troca de conta na mesma aba (presidente -> Inês): Resumo por projeto abre como "Por área" e sem números da presidente
 *   7. celular (375 px), escuro: cabeçalho "Pessoa" da Alocação fica parado (sticky) e sem rolagem lateral da página
 *
 *   NODE_PATH=<pasta>/node_modules API_URL=http://localhost:5002 APP_URL=http://localhost:4173 node e2e/relatorios-35b.mjs
 */
import { mkdirSync, readFileSync } from 'node:fs'
import { chromium } from './playwright.mjs'
import { parabensJaVisto } from './parabens.mjs'

const APP = (process.env.APP_URL || 'http://localhost:5173').replace(/\/$/, '')
const PRINTS = new URL('./prints/', import.meta.url).pathname
const SENHA = 'Konvex@123'
const PRESIDENTE = [process.env.ADMIN_EMAIL || 'dev@konvexjr.com.br', process.env.ADMIN_PASSWORD || 'konvex-dev']
const INES = ['ines@dev.konvex', SENHA]

let paginaAtual
let falhou = false
const passo = async (nome, fn) => {
  if (falhou) return console.log(`PULADO ${nome}`)
  try {
    await fn()
    console.log(`ok     ${nome}`)
  } catch (e) {
    falhou = true
    await paginaAtual?.screenshot({ path: `${PRINTS}relatorios-35b-falha.png` }).catch(() => {})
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
const aba = (page, nome) => page.getByRole('button', { name: nome, exact: true })
async function abrirRelatorios(page) {
  await page.locator('#menu a[aria-label="Relatórios"]').click()
  await page.getByRole('heading', { name: 'Relatórios' }).first().waitFor({ timeout: 15000 })
}
/** Valores de uma coluna da tabela (pelo índice do cabeçalho). */
async function coluna(page, titulo) {
  const titulos = (await page.locator('.tbx thead th').allInnerTexts()).map(t => t.trim())
  const i = titulos.findIndex(t => t.startsWith(titulo))
  exigir(i >= 0, `sem a coluna ${titulo}: ${titulos}`)
  return page.locator(`.tbx tbody tr td:nth-child(${i + 1})`).allInnerTexts()
}
const numero = t => (t.trim() === '–' ? -1 : Number(t.trim()))

let browser
try {
  mkdirSync(PRINTS, { recursive: true })
  await parabensJaVisto()
  browser = await chromium.launch()
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 }, acceptDownloads: true })
  const page = await ctx.newPage()
  paginaAtual = page

  await passo('1. Contribuição com "Com atraso", maior primeiro', async () => {
    await entrar(page, PRESIDENTE)
    await abrirRelatorios(page)
    await aba(page, 'Contribuição').click()
    await page.locator('#periodo-contribuicao').selectOption('ano')
    await page.locator('.tbx tbody .btn-nome').first().waitFor({ timeout: 15000 })
    await page
      .locator('.tbx thead th', { hasText: /^Com atraso/ })
      .first()
      .click()
    const valores = (await coluna(page, 'Com atraso')).map(numero)
    exigir(
      valores.every((v, i) => i === 0 || v <= valores[i - 1]),
      `não está do maior para o menor: ${valores}`,
    )
  })

  await passo('2. CSV leva só as linhas da busca', async () => {
    await page.locator('.tbx').locator('xpath=..').locator('input').first().fill('Bia')
    await page.waitForTimeout(300)
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Baixar CSV' }).click()])
    const texto = readFileSync(await download.path(), 'utf8')
    exigir(texto.startsWith('\uFEFF'), 'CSV sem BOM')
    const linhas = texto.slice(1).trim().split('\r\n')
    exigir(linhas[0].startsWith('Pessoa;Concluídas;Com atraso;'), `cabeçalho: ${linhas[0]}`)
    exigir(linhas.length === 2 && linhas[1].includes('Bia'), `CSV com outras linhas: ${linhas.length}`)
  })

  await passo('3. Resumo por projeto e por área', async () => {
    await aba(page, 'Resumo').click()
    await page.locator('#periodo-resumo').selectOption('ano')
    await aba(page, 'Por projeto').click()
    await page
      .locator('.tbx thead th', { hasText: /^Projeto/ })
      .first()
      .waitFor({ timeout: 15000 })
    exigir((await page.locator('.tbx tbody tr').count()) > 0, 'Resumo por projeto vazio')
    await aba(page, 'Por área').click()
    await page.locator('.tbx tbody').getByText('Execução').waitFor({ timeout: 15000 })
  })

  await passo('4. filtro Classe no Resumo e na Contribuição', async () => {
    const opcoes = await page.locator('#classe-resumo option').allInnerTexts()
    exigir(opcoes.length > 1, `sem classes: ${opcoes}`)
    await page.locator('#classe-resumo').selectOption({ index: 1 })
    await page.locator('.stat').first().waitFor({ timeout: 15000 })
    exigir(!(await page.locator('.swal2-popup').count()), 'erro ao filtrar o Resumo')
    await aba(page, 'Contribuição').click()
    await page.locator('#classe-contribuicao').selectOption({ index: 1 })
    await page.waitForTimeout(800)
    exigir(!(await page.locator('.swal2-popup').count()), 'erro ao filtrar a Contribuição')
  })

  await passo('5. Projetos com filtro Classe', async () => {
    await page.locator('#menu a[aria-label="Projetos"]').click()
    const filtro = page.getByLabel('Classe do projeto')
    await filtro.waitFor({ timeout: 15000 })
    await page.getByLabel('Grupo de projetos').selectOption('')
    const antes = await page.locator('.row .card').count()
    await filtro.selectOption({ index: 1 })
    await page.waitForTimeout(300)
    const depois = await page.locator('.row .card').count()
    exigir(depois > 0 && depois < antes, `filtro de classe não recortou: ${antes} -> ${depois}`)
  })

  await passo('6. troca para a Inês na mesma aba', async () => {
    await trocar(page, INES)
    await abrirRelatorios(page)
    await aba(page, 'Resumo').click()
    await page.locator('.tbx tbody').getByText('Inovação').waitFor({ timeout: 15000 })
    exigir(!(await page.locator('.tbx tbody').getByText('Execução').count()), 'Execução no resumo da Inês')
    exigir((await page.locator('#classe-resumo').inputValue()) === '', 'filtro de classe da presidente ficou')
  })

  await passo('7. celular escuro: cabeçalho da Alocação parado', async () => {
    const m = await browser.newContext({ viewport: { width: 375, height: 800 }, colorScheme: 'dark', isMobile: true, hasTouch: true })
    const p = await m.newPage()
    paginaAtual = p
    await entrar(p, PRESIDENTE)
    await p.goto(`${APP}/#/estrategia?visao=alocacao`)
    await p.locator('.alocacao tbody tr').first().waitFor({ timeout: 15000 })
    const pos = await p.evaluate(() => getComputedStyle(document.querySelector('.alocacao thead th')).position)
    exigir(pos === 'sticky', `cabeçalho não fixo: ${pos}`)
    await p.goto(`${APP}/#/estrategia?visao=resumo`)
    await p.locator('.stat').first().waitFor({ timeout: 15000 })
    const larguras = await p.evaluate(() => ({ doc: document.documentElement.scrollWidth, tela: window.innerWidth }))
    exigir(larguras.doc <= larguras.tela + 1, `rolagem lateral da página: ${JSON.stringify(larguras)}`)
    await p.screenshot({ path: `${PRINTS}relatorios-35b-celular.png`, fullPage: true })
    await m.close()
  })
} finally {
  await browser?.close()
}
process.exit(falhou ? 1 : 0)
