#!/usr/bin/env node
/**
 * Capturas de tela da documentação, sempre com dados fictícios (nunca a produção).
 *   npm run capturas              README, em docs/imagens/
 *   npm run capturas -- --manual  Manual de uso, no repositório do backend ao lado (ou em SAIDA)
 *
 * Pré-requisitos: os mesmos do levantamento (e2e/levantamento.mjs): API com dados fictícios, Vite no ar e
 * Playwright. Os avisos (SweetAlert2) e o botão do Dash ficam escondidos nas fotos.
 */
import { mkdirSync } from 'node:fs'
import { chromium } from './playwright.mjs'
import { parabensJaVisto, sql } from './parabens.mjs'

const APP = (process.env.APP_URL || 'http://localhost:5173').replace(/\/$/, '')
const MANUAL = process.argv.includes('--manual')
const PADRAO = MANUAL ? '../../BackendProjetosERP/docs/imagens/manual/' : '../docs/imagens/'
const SAIDA = process.env.SAIDA ? `${process.env.SAIDA.replace(/\/$/, '')}/` : new URL(PADRAO, import.meta.url).pathname
const BIA = ['bia@dev.konvex', 'Konvex@123'] // assessora que lidera o projeto: tem tarefas e projeto
const GABI = ['gabi@dev.konvex', 'Konvex@123'] // gerente de Projetos
const DIRETORA = [process.env.ADMIN_EMAIL || 'dev@konvexjr.com.br', process.env.ADMIN_PASSWORD || 'konvex-dev']
const DESKTOP = { viewport: { width: 1366, height: 820 }, deviceScaleFactor: MANUAL ? 1.5 : 1 }
const CELULAR = { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }

mkdirSync(SAIDA, { recursive: true })
parabensJaVisto() // a tela de parabéns e o Dash cobririam os cliques
const projeto = sql("SELECT codigo FROM projetos WHERE nome LIKE 'Site institucional%'")
const tarefa = sql("SELECT codigo FROM tarefas WHERE titulo = 'Testar o formulário de contato'")
const browser = await chromium.launch()

async function sessao(opcoes, tema, conta, fotos) {
  const ctx = await browser.newContext({ ...opcoes, colorScheme: tema })
  // O Layout lê o tema salvo; assim a foto já abre no tema certo.
  await ctx.addInitScript(t => localStorage.setItem('tema', t), tema)
  const page = await ctx.newPage()
  if (conta) {
    await page.goto(`${APP}/#/login`)
    await page.fill('input[type=email]', conta[0])
    await page.fill('input[type=password]', conta[1])
    await page.press('input[type=password]', 'Enter')
    await page.waitForSelector('[aria-label="Sair"]', { state: 'attached', timeout: 15000 })
  }
  for (const [rota, nome, preparar] of fotos) {
    await page.goto('about:blank') // a mesma rota com outro parâmetro não recarrega sozinha
    await page.goto(`${APP}/#${rota}`)
    await page.waitForLoadState('networkidle')
    await page.addStyleTag({ content: '.swal2-container,.dj-botao{display:none!important}' })
    await page.waitForTimeout(700)
    if (preparar) {
      await preparar(page)
      await page.waitForTimeout(500)
    }
    await page.screenshot({ path: `${SAIDA}${nome}.png` })
    console.log(nome)
  }
  await ctx.close()
}

if (MANUAL) {
  await sessao(DESKTOP, 'light', null, [
    ['/login', 'entrar'],
    ['/esqueci-senha', 'esqueci-senha'],
  ])
  await sessao(DESKTOP, 'light', BIA, [
    ['/', 'dashboard'],
    ['/', 'avisos', p => p.click('button[aria-label^="Avisos"]')],
    ['/tarefas', 'tarefas'],
    ['/projetos', 'projetos'],
    [`/projetos/${projeto}`, 'quadro'],
    [`/projetos/${projeto}?visao=cronograma`, 'cronograma'],
    [`/projetos/${projeto}?visao=requisitos`, 'requisitos'],
    ['/capacitacoes', 'capacitacoes'],
    ['/biblioteca', 'biblioteca'],
    ['/perfil', 'perfil'],
  ])
  await sessao(DESKTOP, 'light', GABI, [['/projetos?visao=alocacao', 'alocacao']])
  await sessao(DESKTOP, 'light', DIRETORA, [
    ['/usuarios', 'pessoas'],
    [`/tarefas?tarefa=${tarefa}&projeto=${projeto}`, 'tarefa'],
    ['/estrategia?visao=contribuicao', 'relatorios', p => p.getByLabel('Período').selectOption({ label: 'Este semestre' })],
    [
      '/precificacao',
      'precificacao',
      async p => {
        await p.getByLabel('Cliente ou projeto').fill('Site institucional da padaria')
        const horas = p.locator('input[placeholder="0"]')
        for (const [i, h] of [20, 60, 30, 10].entries()) await horas.nth(i).fill(String(h))
      },
    ],
    [
      '/configuracoes',
      'permissoes',
      p =>
        p
          .getByRole('tab', { name: 'Permissões' })
          .or(p.getByRole('button', { name: 'Permissões' }))
          .first()
          .click(),
    ],
  ])
  await sessao(CELULAR, 'light', BIA, [['/tarefas', 'celular']])
} else {
  await sessao(DESKTOP, 'light', null, [['/login', 'login']])
  await sessao(DESKTOP, 'light', BIA, [
    ['/', 'painel'],
    [`/projetos/${projeto}`, 'quadro'],
    [`/projetos/${projeto}?visao=cronograma`, 'cronograma'],
  ])
  await sessao(DESKTOP, 'dark', DIRETORA, [['/capacitacoes', 'capacitacoes-escuro']])
  await sessao(CELULAR, 'light', BIA, [['/tarefas', 'celular-tarefas']])
}

await browser.close()
console.log(`Capturas em ${SAIDA}`)
