#!/usr/bin/env node
/**
 * Relatórios de contribuição, alocação e resumo (sessão 35a), pela tela.
 *
 *   1. presidente (toda a EJ) abre Relatórios, aba Contribuição: vê Bia (Execução) e Caio (Inovação)
 *   2. "Baixar CSV": o arquivo começa com o BOM e o cabeçalho
 *   3. aba Alocação: troca para "Projetos ativos" e vê a coluna Total
 *   4. aba Resumo com "Ano passado": aparece a nota do histórico e a tabela por área
 *   5. troca de conta na mesma aba (presidente -> Inês, gerente de Inovação): Contribuição mostra Caio e não a Bia
 *      (Execução está fora da alçada dela), sem sobra dos números da presidente
 *   6. Bia (membro): Relatórios não aparece no menu e /estrategia não mostra as abas
 *   7. celular (375 px), tema escuro: Alocação rola dentro da caixa, sem rolagem lateral da página
 *
 * Pré-requisitos: dados fictícios (npm run dados:ficticios no backend) e Playwright à parte:
 *   NODE_PATH=<pasta>/node_modules API_URL=http://localhost:5002 APP_URL=http://localhost:4173 node e2e/relatorios-35a.mjs
 */
import { mkdirSync, readFileSync } from 'node:fs'
import { chromium } from './playwright.mjs'
import { parabensJaVisto } from './parabens.mjs'

const APP = (process.env.APP_URL || 'http://localhost:5173').replace(/\/$/, '')
const PRINTS = new URL('./prints/', import.meta.url).pathname
const SENHA = 'Konvex@123'
const PRESIDENTE = [process.env.ADMIN_EMAIL || 'dev@konvexjr.com.br', process.env.ADMIN_PASSWORD || 'konvex-dev']
const INES = ['ines@dev.konvex', SENHA]
const BIA = ['bia@dev.konvex', SENHA]

let paginaAtual
let falhou = false
const passo = async (nome, fn) => {
  if (falhou) return console.log(`PULADO ${nome}`)
  try {
    await fn()
    console.log(`ok     ${nome}`)
  } catch (e) {
    falhou = true
    await paginaAtual?.screenshot({ path: `${PRINTS}relatorios-35a-falha.png` }).catch(() => {})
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
const nomesDaTabela = async page => (await page.locator('.tbx tbody .btn-nome').allInnerTexts()).map(t => t.trim())

/** Luminância dos tons 1 a 4 da Alocação, lida de células de teste dentro da tabela (tom 0 é o fundo). */
const lumDosTons = page =>
  page.evaluate(() => {
    const linha = document.querySelector('.alocacao tbody tr')
    const lum = cor => {
      // color-mix volta como color(srgb 0..1); rgb() vem em 0..255.
      const escala = cor.startsWith('color(') ? 255 : 1
      const [r, g, b] = cor.match(/[\d.]+/g).map(n => Number(n) * escala)
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    return [1, 2, 3, 4].map(t => {
      const td = document.createElement('td')
      td.dataset.tom = String(t)
      linha.appendChild(td)
      const v = lum(getComputedStyle(td).backgroundColor)
      td.remove()
      return v
    })
  })
const crescente = v => v.every((x, i) => i === 0 || x > v[i - 1])

let browser
try {
  mkdirSync(PRINTS, { recursive: true })
  await parabensJaVisto()
  browser = await chromium.launch()
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 }, acceptDownloads: true })
  const page = await ctx.newPage()
  paginaAtual = page

  await passo('1. presidente vê Contribuição de toda a EJ', async () => {
    await entrar(page, PRESIDENTE)
    await abrirRelatorios(page)
    await aba(page, 'Contribuição').click()
    await page.locator('.tbx tbody .btn-nome').first().waitFor({ timeout: 15000 })
    await page.getByLabel('Só quem está na EJ hoje').waitFor()
    const nomes = await nomesDaTabela(page)
    exigir(
      nomes.some(n => n.includes('Bia')),
      `sem a Bia: ${nomes}`,
    )
    exigir(
      nomes.some(n => n.includes('Caio')),
      `sem o Caio: ${nomes}`,
    )
    for (const t of ['Concluídas', 'No prazo', 'Horas estimadas', 'Liderou', 'Deu capacitação', 'Assistiu'])
      await page
        .locator('.tbx thead th', { hasText: new RegExp(`^${t}`) })
        .first()
        .waitFor()
  })

  await passo('2. Baixar CSV', async () => {
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Baixar CSV' }).click()])
    exigir(/^contribuicao-\d{4}-\d{2}-\d{2}-a-\d{4}-\d{2}-\d{2}\.csv$/.test(download.suggestedFilename()), download.suggestedFilename())
    const texto = readFileSync(await download.path(), 'utf8')
    exigir(texto.startsWith('﻿Pessoa;Concluídas;Com atraso;No prazo (%)'), `início do CSV: ${JSON.stringify(texto.slice(0, 40))}`)
    exigir(texto.includes('Bia'), 'CSV sem a Bia')
  })

  await passo('3. Alocação com projetos ativos', async () => {
    await aba(page, 'Alocação').click()
    await page.locator('.alocacao tbody tr').first().waitFor({ timeout: 15000 })
    await aba(page, 'Projetos ativos').click()
    await page.locator('.alocacao thead').getByText('Total', { exact: true }).waitFor()
    await page.locator('.alocacao thead').getByText('Dez', { exact: true }).waitFor()
    exigir((await page.locator('.alocacao td[data-tom]').count()) >= 12, 'sem células de mês')
    const claro = await lumDosTons(page)
    exigir(crescente([...claro].reverse()), `no claro o tom mais forte deve ser o mais escuro: ${claro}`)
  })

  await passo('4. Resumo do ano passado com a nota do histórico', async () => {
    await aba(page, 'Resumo').click()
    await page.locator('#periodo-resumo').selectOption('anoPassado')
    await page.getByText('Antes de 29/11/2026', { exact: false }).waitFor({ timeout: 15000 })
    for (const t of ['Criadas', 'Atrasadas hoje', 'Enviadas à análise', 'Devolvidas']) await page.locator('.stat').getByText(t).waitFor()
    await page.locator('#periodo-resumo').selectOption('semana')
    exigir(!(await page.getByText('Antes de 29/11/2026').count()), 'nota do histórico na semana atual')
    await page.locator('.tbx tbody').getByText('Execução').waitFor()
  })

  await passo('5. troca para a Inês: só a alçada de Inovação', async () => {
    await trocar(page, INES)
    await abrirRelatorios(page)
    await aba(page, 'Contribuição').click()
    await page.locator('.tbx tbody .btn-nome').first().waitFor({ timeout: 15000 })
    const nomes = await nomesDaTabela(page)
    exigir(
      nomes.some(n => n.includes('Caio')),
      `sem o Caio: ${nomes}`,
    )
    exigir(!nomes.some(n => n.includes('Bia')), `a Bia (Execução) apareceu para a Inês: ${nomes}`)
    await aba(page, 'Resumo').click()
    await page.locator('.tbx tbody').getByText('Inovação').waitFor({ timeout: 15000 })
    exigir(!(await page.locator('.tbx tbody').getByText('Execução').count()), 'Execução no resumo da Inês')
  })

  await passo('6. membro não vê Relatórios', async () => {
    await trocar(page, BIA)
    exigir(!(await page.locator('#menu a[aria-label="Relatórios"]').count()), 'Relatórios no menu da Bia')
    await page.goto(`${APP}/#/estrategia`)
    await page.waitForTimeout(800)
    exigir(!(await aba(page, 'Contribuição').count()), 'aba Contribuição para a Bia')
  })

  await passo('7. celular escuro: Alocação rola dentro da caixa', async () => {
    const m = await browser.newContext({ viewport: { width: 375, height: 800 }, colorScheme: 'dark', isMobile: true, hasTouch: true })
    const p = await m.newPage()
    paginaAtual = p
    await entrar(p, PRESIDENTE)
    await p.goto(`${APP}/#/estrategia?visao=alocacao`)
    await p.locator('.alocacao tbody tr').first().waitFor({ timeout: 15000 })
    const escuro = await lumDosTons(p)
    exigir(crescente(escuro), `no escuro o tom mais forte deve ser o mais claro: ${escuro}`)
    const larguras = await p.evaluate(() => ({ doc: document.documentElement.scrollWidth, tela: window.innerWidth }))
    exigir(larguras.doc <= larguras.tela + 1, `rolagem lateral da página: ${JSON.stringify(larguras)}`)
    await p.screenshot({ path: `${PRINTS}relatorios-35a-celular.png`, fullPage: true })
    await m.close()
  })
} finally {
  await browser?.close()
}
process.exit(falhou ? 1 : 0)
