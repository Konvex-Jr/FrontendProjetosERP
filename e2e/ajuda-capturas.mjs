#!/usr/bin/env node
/**
 * Capturas dos tutoriais do Dash (sessão 29b), sempre com os dados fictícios (nunca a produção).
 * Gera public/assets/ajuda/*.webp (até 60 KB cada) e falha se um passo de src/ajuda/conteudo.js aponta para
 * uma imagem que não foi gerada. Rode de novo quando uma tela mudar.
 *
 * Pré-requisitos: os mesmos do levantamento (API com dados fictícios, Vite no ar, Playwright) e o ImageMagick
 * (`magick`) para gerar o WebP.
 *
 *   APP_URL=http://localhost:5173 npm run capturas:ajuda
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, statSync, existsSync, rmSync } from 'node:fs'
import { chromium } from './playwright.mjs'
import { ajudaJaVista, parabensJaVisto } from './parabens.mjs'
import { TUTORIAIS } from '../src/ajuda/conteudo.js'

const APP = (process.env.APP_URL || 'http://localhost:5173').replace(/\/$/, '')
const SAIDA = new URL('../public/assets/ajuda/', import.meta.url).pathname
const TEMP = new URL('../public/assets/ajuda/.tmp/', import.meta.url).pathname
const BIA = ['bia@dev.konvex', 'Konvex@123'] // membro que lidera o projeto dos dados fictícios
const LIMITE = 60 * 1024

mkdirSync(TEMP, { recursive: true })
parabensJaVisto()
ajudaJaVista()

const browser = await chromium.launch()
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, colorScheme: 'light' })
await ctx.addInitScript(() => localStorage.setItem('tema', 'light'))
const page = await ctx.newPage()
await page.goto(`${APP}/#/login`)
await page.fill('input[type=email]', BIA[0])
await page.fill('input[type=password]', BIA[1])
await page.press('input[type=password]', 'Enter')
await page.waitForSelector('[aria-label="Sair"]', { state: 'attached', timeout: 15000 })
// Some com o botão do Dash nas fotos.
await page.addStyleTag({ content: '.dj-botao { display: none !important }' })

const ir = async rota => {
  await page.goto(`${APP}/#${rota}`)
  await page.waitForTimeout(1200)
  await page.addStyleTag({ content: '.dj-botao { display: none !important }' })
}

/** Foto do elemento (ou de um recorte da página) convertida em WebP de até 900 px de largura. */
async function foto(nome, alvo) {
  const png = `${TEMP}${nome}.png`
  if (typeof alvo === 'string') await page.locator(alvo).first().screenshot({ path: png })
  else await page.screenshot({ path: png, clip: alvo })
  const webp = `${SAIDA}${nome}.webp`
  execFileSync('magick', [png, '-resize', '900x>', '-quality', '80', webp])
  const tamanho = statSync(webp).size
  if (tamanho > LIMITE) throw new Error(`${nome}.webp passou de 60 KB (${Math.round(tamanho / 1024)} KB)`)
  console.log('ok', `${nome}.webp`, `${Math.round(tamanho / 1024)} KB`)
}

const fechar = async () => {
  await page.keyboard.press('Escape')
  await page.waitForTimeout(300)
}

// Dashboard: sininho aberto e agenda.
await ir('/')
await page.click('[data-ajuda="sininho"]')
await page.waitForSelector('.av-painel')
await page.waitForTimeout(400)
await foto('sininho', '.av-painel')
await fechar()
await foto('agenda', '[data-ajuda="dashboard-agenda"]')

// Tarefas: quadro e janela de nova tarefa.
await ir('/tarefas')
const filtros = await page.locator('[data-ajuda="filtros-tarefas"]').boundingBox()
await foto('quadro', { x: filtros.x, y: filtros.y + filtros.height + 8, width: 1280 - filtros.x - 16, height: 420 })
await page.click('[data-ajuda="nova-tarefa"]')
await page.waitForSelector('[role="dialog"]')
await page.waitForTimeout(500)
await foto('nova-tarefa', '[role="dialog"]')
await fechar()

// Projetos: um cartão (projeto que a Bia não abre).
await ir('/projetos')
await foto('cartao-projeto', '.pj-cartao')

// Projeto que a Bia lidera: colunas do quadro e cronograma.
await page.getByText('Site institucional (fictício)', { exact: true }).first().click()
await page.waitForTimeout(1500)
await page.click('text=Editar colunas')
await page.waitForSelector('.cl-dialog')
await page.waitForTimeout(400)
await foto('colunas', '.cl-dialog .modal-content')
await fechar()
await page.click('[data-ajuda="modos-projeto"] >> text=Cronograma')
await page.waitForTimeout(1200)
const modos = await page.locator('[data-ajuda="abas-projeto"]').boundingBox()
await foto('cronograma', { x: modos.x, y: modos.y + modos.height + 8, width: 1280 - modos.x - 16, height: 420 })

// Capacitações: a ficha da primeira.
await ir('/capacitacoes')
await page.locator('main .cc').first().click()
await page.waitForTimeout(1200)
await foto('capacitacao', { x: 256, y: 80, width: 1008, height: 460 })

// Biblioteca: janela de novo item.
await ir('/biblioteca')
await page.click('[data-ajuda="nova-biblioteca"]')
await page.waitForSelector('form.modal-content')
await page.waitForTimeout(400)
await foto('biblioteca', 'form.modal-content')
await fechar()

// Perfil (sessão 37): área e cargo abaixo do nome, só leitura.
await ir('/perfil')
await page.waitForSelector('[data-ajuda="perfil-cabecalho"]')
await foto('perfil', '[data-ajuda="perfil-cabecalho"]')

await browser.close()
rmSync(TEMP, { recursive: true, force: true })

const faltam = TUTORIAIS.flatMap(t => t.passos.filter(p => p.imagem && !existsSync(SAIDA + p.imagem)).map(p => `${t.id}: ${p.imagem}`))
if (faltam.length) {
  console.error('Imagens que faltam:\n' + faltam.join('\n'))
  process.exit(1)
}
console.log('Todas as imagens dos tutoriais existem.')
