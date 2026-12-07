#!/usr/bin/env node
/**
 * Sininho refeito e avisos por e-mail (sessão 32c), ponta a ponta pela tela (a API só prepara, confere e limpa).
 * Usa o projeto "Site institucional (fictício)": Bia lidera, Caio é membro.
 *
 *   1. Bia passa uma tarefa ao Caio pela janela "Nova tarefa"
 *   2. troca de conta na mesma aba (Bia -> Caio): número do sino sobe, a novidade aparece em negrito e o
 *      e-mail "Nova tarefa para você" chega em .emails-dev/emails.jsonl em até 70 s
 *   3. com filtro salvo em Tarefas (Concluída), Caio clica na novidade: a ficha abre; ele conclui (vai para análise)
 *   4. troca de conta (Caio -> Bia): painel sem resto do Caio; "Para aprovar" em "Precisa de você";
 *      Bia aprova pelo painel e o item some
 *   5. presidente põe limite 1 em Configurações (aba Avisos) e vê o Caio em "Equipe"; clicar leva à Alocação
 *   6. Caio desliga o e-mail no perfil; Bia passa outra tarefa; nenhum e-mail dela chega ao Caio em 70 s
 *   7. 375 px, tema escuro: painel da Bia com "Para aprovar" em tela cheia, sem rolagem horizontal; Esc fecha
 *      e o foco volta ao sino
 *   8. deslogado, abre o link do e-mail do passo 2 (`/#/tarefas?tarefa=X&projeto=Y`), entra e a ficha da tarefa abre
 *
 * Pré-requisitos: dados fictícios no backend, API de dev gravando e-mails em .emails-dev (EMAILS_DEV) e
 * Playwright à parte:
 *   API_URL=http://localhost:5002 APP_URL=http://localhost:4173 node e2e/avisos-32c.mjs
 * Ao final devolve o limite e o e-mail do Caio e manda para a lixeira as tarefas criadas: pode rodar de novo.
 */
import { createRequire } from 'node:module'
import { execSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { parabensJaVisto } from './parabens.mjs'

const APP = (process.env.APP_URL || 'http://localhost:5173').replace(/\/$/, '')
const API = (process.env.API_URL || 'http://localhost:5001').replace(/\/$/, '')
const EMAILS = process.env.EMAILS_DEV || new URL('../../BackendProjetosERP/.emails-dev/emails.jsonl', import.meta.url).pathname
const PRINTS = new URL('./prints/', import.meta.url).pathname
const SENHA = 'Konvex@123'
const PRESIDENTE = [process.env.ADMIN_EMAIL || 'dev@konvexjr.com.br', process.env.ADMIN_PASSWORD || 'konvex-dev']
const BIA = ['bia@dev.konvex', SENHA]
const CAIO = ['caio@dev.konvex', SENHA]
const PROJETO = 'Site institucional (fictício)'
const MARCA = `E2E 32c ${Date.now().toString(36)}`
const titulo = n => `${MARCA} ${n}`
const ESPERA_EMAIL = 70000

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
let tokenPres
async function api(metodo, caminho, corpo, token = tokenPres) {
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

// ---------- e-mails de dev ----------
const emailsDoCaio = () =>
  existsSync(EMAILS)
    ? readFileSync(EMAILS, 'utf8')
        .split('\n')
        .filter(Boolean)
        .map(l => JSON.parse(l))
        .filter(e => e.para === CAIO[0])
    : []
async function esperarEmail(assunto, ms = ESPERA_EMAIL) {
  const fim = Date.now() + ms
  while (Date.now() < fim) {
    const achado = emailsDoCaio().find(e => e.assunto === assunto)
    if (achado) return achado
    await new Promise(r => setTimeout(r, 2000))
  }
  throw new Error(`e-mail "${assunto}" não chegou em ${ms / 1000} s`)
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
    await paginaAtual?.screenshot({ path: `${PRINTS}avisos-32c-falha.png` }).catch(() => {})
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
  await page.click('.swal2-confirm') // confirma a saída (27c)
  await page.waitForSelector('input[type=email]', { timeout: 15000 })
}
const sino = page => page.locator('.av-sino button.tg')
const numeroDoSino = async page => Number(/\((\d+) para ver\)/.exec((await sino(page).getAttribute('aria-label')) || '')?.[1] || 0)
const painelDe = page => page.getByRole('dialog', { name: 'Avisos' })
async function abrirPainel(page) {
  await sino(page).waitFor({ timeout: 15000 })
  if ((await sino(page).getAttribute('aria-expanded')) !== 'true') await sino(page).click()
  await painelDe(page).waitFor({ timeout: 10000 })
  return painelDe(page)
}
const dia = (mais = 0) => {
  const d = new Date()
  d.setDate(d.getDate() + mais)
  // dd/mm/aaaa: os campos de data são texto desde a 33a
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`
}
const campo = (dlg, rotulo) =>
  dlg
    .locator('label')
    .filter({ hasText: new RegExp(`^${rotulo}`) })
    .locator('select, input, textarea')
    .first()

async function novaTarefaParaCaio(page, nome) {
  await page.locator('#menu a[aria-label="Tarefas"]').click()
  await page.getByRole('button', { name: 'Nova tarefa' }).first().click()
  const dlg = page.getByRole('dialog', { name: 'Nova tarefa' })
  await dlg.waitFor({ timeout: 15000 })
  await campo(dlg, 'Projeto').selectOption({ label: PROJETO })
  await dlg.locator('.ms .mc').click()
  await dlg.locator('.ms .mo').filter({ hasText: 'Caio Membro' }).click()
  // A janela já traz quem cria como responsável; com a Bia junto, quem aprova seria a gestão (32a).
  const bia = dlg.locator('.ms .mo.on').filter({ hasText: 'Bia Membro' })
  if (await bia.count()) await bia.click()
  exigir((await dlg.locator('.ms .mo.on').count()) === 1, 'responsáveis além do Caio')
  await dlg.getByLabel('Título da tarefa').click()
  await dlg.getByLabel('Título da tarefa').fill(nome)
  await campo(dlg, 'Início').fill(dia())
  await campo(dlg, 'Fim').fill(dia(7))
  await dlg.getByRole('button', { name: 'Criar tarefa' }).click()
  await page.locator('.swal2-toast').filter({ hasText: 'Tarefa criada' }).waitFor({ timeout: 15000 })
  await dlg.waitFor({ state: 'detached', timeout: 15000 })
}

const { chromium } = carregarPlaywright()
parabensJaVisto() // a tela de parabéns (34a) cobriria os cliques: todos como quem já viu hoje
mkdirSync(PRINTS, { recursive: true })
tokenPres = await entrarApi(...PRESIDENTE)
const tokenBia = await entrarApi(...BIA)
const tokenCaio = await entrarApi(...CAIO)
const limiteAntes = (await api('GET', '/config/avisos')).limiteSobrecarga
await api('PUT', '/auth/perfil', { avisosEmail: true }, tokenCaio)
const site = (await api('GET', '/projetos')).find(p => p.nome === PROJETO)
const entrada = (await api('GET', `/projetos/${site.codigo}`)).colunas.find(c => c.papel === 'entrada').codigo
const tarefaPorTitulo = async nome =>
  (await api('GET', `/tarefas?codigoProjeto=${site.codigo}`, null, tokenBia)).find(t => t.titulo === nome)

const errosConsole = []
let browser
try {
  browser = await chromium.launch()
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } })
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

  let antesCaio = 0
  let linkEmail = ''
  await passo('1. Bia passa uma tarefa ao Caio pela tela', async () => {
    antesCaio = (await api('GET', '/avisos', null, tokenCaio)).numero
    await entrar(page, ...BIA)
    await novaTarefaParaCaio(page, titulo('A'))
    await sair(page)
  })

  await passo('2. Caio na mesma aba: novidade em negrito, número sobe e o e-mail chega', async () => {
    await entrar(page, ...CAIO)
    await page.waitForFunction(
      n => Number(/\((\d+) para ver\)/.exec(document.querySelector('.av-sino button.tg')?.getAttribute('aria-label') || '')?.[1]) > n,
      antesCaio,
      { timeout: 15000 },
    )
    const painel = await abrirPainel(page)
    await painel
      .locator('section[aria-label="Novidades"] .av-novidade.nao-lido')
      .filter({ hasText: `Bia Membro passou a tarefa "${titulo('A')}" para você` })
      .waitFor({ timeout: 10000 })
    await page.screenshot({ path: `${PRINTS}avisos-32c-2.png` })
    const email = await esperarEmail(`Nova tarefa para você: ${titulo('A')}`)
    exigir(/Abrir tarefa: .*#\/tarefas\?tarefa=[^&\s]+&projeto=[^&\s]+/.test(email.texto), 'e-mail sem o link "Abrir tarefa" com o projeto')
    linkEmail = /Abrir tarefa: \S*(#\/tarefas\?\S+)/.exec(email.texto)[1]
    exigir(!/·/.test(email.assunto + email.texto), 'e-mail com "·"')
    await page.keyboard.press('Escape')
  })

  await passo('3. filtro salvo não esconde a tarefa; Caio abre pela novidade e conclui (análise)', async () => {
    await page.locator('#menu a[aria-label="Tarefas"]').click()
    await page.getByLabel('Situação', { exact: true }).selectOption({ label: 'Concluída' })
    await page.waitForTimeout(800)
    await page.goto(`${APP}/#/`)
    const antes = await numeroDoSino(page)
    const painel = await abrirPainel(page)
    await painel
      .locator('.av-novidade')
      .filter({ hasText: titulo('A') })
      .click()
    const ficha = page.getByRole('dialog', { name: 'Detalhes da tarefa' })
    await ficha.waitFor({ timeout: 15000 })
    exigir(page.url().includes('/tarefas'), `URL: ${page.url()}`)
    exigir((await numeroDoSino(page)) === antes - 1, `número não caiu ao abrir a novidade (antes ${antes})`)
    await ficha.getByRole('button', { name: 'Concluir' }).click()
    const fim = Date.now() + 15000
    while ((await tarefaPorTitulo(titulo('A')))?.status !== 'analise') {
      exigir(Date.now() < fim, 'a tarefa não foi para análise')
      await page.waitForTimeout(500)
    }
  })

  await passo('4. Bia na mesma aba: sem resto do Caio; aprova pelo painel e o item some', async () => {
    const painelCaio = await abrirPainel(page)
    await page.waitForTimeout(800)
    exigir(
      !(await painelCaio
        .locator('.av-novidade')
        .filter({ hasText: titulo('A') })
        .count()),
      'novidade lida continua no painel',
    )
    await sair(page)
    await entrar(page, ...BIA)
    exigir(!(await painelDe(page).count()), 'painel do Caio continuou aberto depois da troca')
    const painel = await abrirPainel(page)
    exigir(!(await painel.getByText(`passou a tarefa "${titulo('A')}" para você`).count()), 'painel da Bia mostra a novidade do Caio')
    const item = painel.locator('section[aria-label="Precisa de você"] .av-acao').filter({ hasText: titulo('A') })
    await item.waitFor({ timeout: 15000 })
    await item.locator('.av-selo', { hasText: 'Para aprovar' }).waitFor({ timeout: 5000 })
    await item.getByRole('button', { name: `Aprovar a tarefa "${titulo('A')}"` }).click()
    await page.locator('.swal2-toast').filter({ hasText: 'Tarefa aprovada' }).waitFor({ timeout: 15000 })
    await item.waitFor({ state: 'detached', timeout: 15000 })
    exigir((await tarefaPorTitulo(titulo('A')))?.status === 'concluida', 'tarefa não ficou concluída')
    await page.keyboard.press('Escape')
    await sair(page)
  })

  await passo('5. presidente põe limite 1 em Configurações e vê o Caio em "Equipe"', async () => {
    await entrar(page, ...PRESIDENTE)
    await page.goto(`${APP}/#/configuracoes`)
    await page.locator('main button.btn-g', { hasText: /^Avisos$/ }).click() // a aba, não o sino
    await page.getByText(/^Sobrecarga: mais de \d+ tarefas? abertas? na semana$/).waitFor({ timeout: 15000 })
    await page.getByRole('button', { name: 'Editar' }).click()
    const dlg = page.locator('.modal-content', { hasText: 'Limite de sobrecarga' })
    await dlg.waitFor({ timeout: 10000 })
    await dlg.getByLabel('Tarefas abertas na semana').fill('1')
    await dlg.getByRole('button', { name: 'Salvar' }).click()
    await page.getByText('Sobrecarga: mais de 1 tarefa aberta na semana').waitFor({ timeout: 15000 })
    exigir((await api('GET', '/config/avisos')).limiteSobrecarga === 1, 'limite não foi gravado')
    const painel = await abrirPainel(page)
    const equipe = painel.locator('section[aria-label="Equipe"]')
    const linha = equipe.locator('.av-item').filter({ hasText: /Caio Membro está com \d+ tarefas abertas nesta semana/ })
    await linha.waitFor({ timeout: 15000 })
    await page.screenshot({ path: `${PRINTS}avisos-32c-5.png` })
    await linha.click()
    await page.locator('button.btn-g.on', { hasText: 'Alocação' }).waitFor({ timeout: 15000 })
    exigir(page.url().includes('/projetos'), `URL: ${page.url()}`)
    await sair(page)
  })

  await passo('6. Caio desliga o e-mail no perfil; tarefa nova não gera e-mail', async () => {
    await entrar(page, ...CAIO)
    await page.getByRole('button', { name: 'Meu perfil' }).click()
    const chave = page.getByRole('switch', { name: 'Receber avisos por e-mail' })
    await chave.waitFor({ timeout: 15000 })
    exigir(await chave.isChecked(), 'interruptor começou desligado')
    await chave.click()
    await page.locator('.swal2-toast').filter({ hasText: 'E-mails de avisos desligados' }).waitFor({ timeout: 15000 })
    exigir((await api('GET', '/auth/me', null, tokenCaio)).avisosEmail === false, 'avisosEmail não foi gravado')
    await sair(page)
    await entrar(page, ...BIA)
    await novaTarefaParaCaio(page, titulo('B'))
    const criada = Date.now()
    // A fila roda a cada 60 s: 70 s cobre uma volta inteira.
    await page.waitForTimeout(ESPERA_EMAIL)
    exigir(!emailsDoCaio().some(e => e.assunto.includes(titulo('B'))), 'e-mail chegou com o interruptor desligado')
    exigir(Date.now() - criada >= ESPERA_EMAIL, 'espera curta')
    exigir(
      (await api('GET', '/avisos', null, tokenCaio)).novidades.some(n => n.tarefa?.titulo === titulo('B')),
      'sininho do Caio sem a tarefa B',
    )
    await sair(page)
  })

  await passo('7. 375 px escuro: painel em tela cheia com Aprovar; Esc devolve o foco ao sino', async () => {
    // Preparação pela API: Caio pede aprovação da tarefa B, para a Bia ver os botões no celular.
    const b = await tarefaPorTitulo(titulo('B'))
    await api('PATCH', `/tarefas/${b.codigo}/status`, { status: 'concluida' }, tokenCaio)
    const ctx2 = await browser.newContext({ viewport: { width: 375, height: 760 }, colorScheme: 'dark' })
    const p = await ctx2.newPage()
    paginaAtual = p
    p.on('pageerror', e => errosConsole.push(e.message))
    await entrar(p, ...BIA)
    const painel = await abrirPainel(p)
    const item = painel.locator('.av-acao').filter({ hasText: titulo('B') })
    await item.getByRole('button', { name: `Aprovar a tarefa "${titulo('B')}"` }).waitFor({ timeout: 15000 })
    const caixa = await painel.boundingBox()
    exigir(caixa.width >= 370 && caixa.height >= 750, `painel ${caixa.width}x${caixa.height}, esperado tela cheia`)
    exigir(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)), 'rolagem horizontal')
    await p
      .locator('.swal2-toast')
      .waitFor({ state: 'detached', timeout: 8000 })
      .catch(() => {})
    // Nada por cima do painel (a barra de menu de baixo cobria o fim da lista).
    const coberto = await p.evaluate(() => {
      const painel = document.querySelector('.av-painel')
      return [0.5, 0.9, 0.97].some(f => !painel.contains(document.elementFromPoint(innerWidth / 2, innerHeight * f)))
    })
    exigir(!coberto, 'algo cobre o painel no celular')
    const fundo = await p.evaluate(() => getComputedStyle(document.querySelector('.av-painel')).backgroundColor)
    const [r, g, bl] = fundo.match(/\d+/g).map(Number)
    exigir(r + g + bl < 200, `painel claro no tema escuro: ${fundo}`)
    await p.screenshot({ path: `${PRINTS}avisos-32c-7-375-escuro.png` })
    await p.keyboard.press('Escape')
    await painel.waitFor({ state: 'detached', timeout: 5000 })
    exigir(await p.evaluate(() => document.activeElement?.matches('.av-sino button.tg')), 'foco não voltou ao sino')
    await ctx2.close()
  })

  await passo('8. deslogado abre o link do e-mail, entra e a tarefa abre', async () => {
    exigir(linkEmail, 'sem o link do e-mail do passo 2')
    // O .env de dev manda os links para outra porta: usa só o trecho depois do "#".
    await page.goto(`${APP}/${linkEmail}`)
    await page.waitForSelector('input[type=email]', { timeout: 15000 })
    await page.fill('input[type=email]', CAIO[0])
    await page.fill('input[type=password]', CAIO[1])
    await page.press('input[type=password]', 'Enter')
    const ficha = page.getByRole('dialog', { name: 'Detalhes da tarefa' })
    await ficha.waitFor({ timeout: 15000 })
    exigir((await ficha.getByLabel('Título da tarefa').inputValue()) === titulo('A'), 'abriu outra tarefa')
    exigir(page.url().includes('/tarefas'), `URL: ${page.url()}`)
    await page.keyboard.press('Escape')
    await sair(page)
  })
} finally {
  await browser?.close()
  try {
    await api('PUT', '/config/avisos', { limiteSobrecarga: limiteAntes })
    await api('PUT', '/auth/perfil', { avisosEmail: true }, tokenCaio)
    for (const t of await api('GET', `/tarefas?codigoProjeto=${site.codigo}&arquivadas=incluir`, null, tokenBia)) {
      if (!t.titulo.startsWith(MARCA)) continue
      if (t.status === 'concluida' || t.status === 'analise')
        await api('PATCH', `/tarefas/${t.codigo}/coluna`, { codigoColuna: entrada }, tokenBia).catch(() => {})
      await api('DELETE', `/tarefas/${t.codigo}`, null, tokenBia).catch(e => console.log(`limpeza: ${e.message}`))
    }
  } catch (e) {
    console.log(`limpeza: ${e.message}`)
  }
}
if (errosConsole.length) {
  console.log(`Erros de console (${errosConsole.length}):\n  ${errosConsole.slice(0, 5).join('\n  ')}`)
  falhou = true
}
process.exit(falhou ? 1 : 0)
