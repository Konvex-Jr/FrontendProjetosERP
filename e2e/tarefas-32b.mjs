#!/usr/bin/env node
/**
 * Histórico, lixeira, arquivadas e ocupação por contagem (sessão 32b), ponta a ponta pela tela
 * (a API só prepara, confere e limpa). Usa o projeto "Site institucional (fictício)": Bia lidera, Caio é membro.
 *
 *   1. Gabi (gerente) abre Projetos → Alocação, escolhe "Ano passado": a tabela mostra as contagens, sem %
 *   2. Caio arrasta uma tarefa para Concluído (vira Em análise); o Histórico da ficha mostra criou e enviou para análise
 *   3. troca de conta na mesma aba (Caio -> Bia): Bia aprova; a concluída não tem "Excluir tarefa"
 *   4. Bia exclui outra tarefa pela ficha; "Lixeira (1)" aparece; restaura e o cartão volta; exclui de novo e esvazia
 *   5. troca de conta (Gabi -> Caio): período do perfil e "Mostrar arquivadas" da Gabi não aparecem para Caio
 *   6. 375 px, tema escuro: perfil do Caio com "Esta semana" e os números
 *   7. link ?tarefa= de uma concluída há 30 dias (arquivada) abre a ficha
 *
 * Pré-requisitos: dados fictícios (npm run dados:ficticios no backend), banco de dev no container konvex-dev-db-1
 * (o passo 7 envelhece a conclusão por SQL) e Playwright à parte:
 *   NODE_PATH=<pasta>/node_modules API_URL=http://localhost:5002 APP_URL=http://localhost:4173 node e2e/tarefas-32b.mjs
 * Ao final reabre e manda para a lixeira as tarefas criadas (pela API): pode rodar de novo.
 */
import { createRequire } from 'node:module'
import { execSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { parabensJaVisto } from './parabens.mjs'

const APP = (process.env.APP_URL || 'http://localhost:5173').replace(/\/$/, '')
const API = (process.env.API_URL || 'http://localhost:5001').replace(/\/$/, '')
const DB = process.env.DB_CONTAINER || 'konvex-dev-db-1'
const PRINTS = new URL('./prints/', import.meta.url).pathname
const SENHA = 'Konvex@123'
const DIRETORA = [process.env.ADMIN_EMAIL || 'dev@konvexjr.com.br', process.env.ADMIN_PASSWORD || 'konvex-dev']
const MARCA = `E2E 32b ${Date.now()}`
const titulo = n => `${MARCA} ${n}`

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
    await paginaAtual?.screenshot({ path: `${PRINTS}tarefas-32b-falha.png` }).catch(() => {})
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
  await page.click('.swal2-confirm')
  await page.waitForSelector('input[type=email]', { timeout: 15000 })
}
async function abrirProjeto(page, codigo) {
  await page.goto(`${APP}/#/projetos/${codigo}`)
  const k = page.getByRole('button', { name: 'Kanban', exact: true })
  if (await k.count()) await k.click()
  await page.waitForSelector('.kb-et', { timeout: 15000 })
}
const coluna = (page, nome) => page.locator('.kb-et .col-k').filter({ has: page.locator('h2 .kc-nome', { hasText: nome }) })
const cartao = (page, nomeColuna, n) =>
  coluna(page, nomeColuna)
    .locator('.tk')
    .filter({ hasText: titulo(n) })

async function arrastar(page, origem, alvo) {
  await alvo.scrollIntoViewIfNeeded()
  await origem.scrollIntoViewIfNeeded()
  const a = await origem.boundingBox()
  const b = await alvo.boundingBox()
  const x0 = a.x + a.width / 2,
    y0 = a.y + Math.min(20, a.height / 2)
  const x1 = b.x + b.width / 2,
    y1 = b.y + Math.min(b.height / 2, 60)
  await page.mouse.move(x0, y0)
  await page.mouse.down()
  await page.mouse.move(x0 + 8, y0 + 8, { steps: 4 })
  await page.mouse.move(x1, y1, { steps: 20 })
  await page.waitForTimeout(250)
  await page.mouse.up()
}
const tarefaApi = async codigo =>
  (await api('GET', `/tarefas?codigoProjeto=${site.codigo}&arquivadas=incluir`)).find(t => t.codigo === codigo)
const esperar = async (cond, msg, ms = 8000) => {
  const fim = Date.now() + ms
  let v = await cond()
  while (!v && Date.now() < fim) {
    await new Promise(r => setTimeout(r, 300))
    v = await cond()
  }
  exigir(v, msg)
  return v
}
async function abrirFicha(page, nomeColuna, n) {
  await cartao(page, nomeColuna, n).click({ position: { x: 8, y: 8 } })
  await page.waitForSelector('.modal-dialog', { timeout: 10000 })
}
const fecharFicha = async page => {
  await page.keyboard.press('Escape')
  await page.waitForSelector('.modal-dialog', { state: 'detached', timeout: 10000 })
}
async function lerHistorico(page) {
  const h = page.locator('details.historico')
  await h.scrollIntoViewIfNeeded()
  if (!(await h.evaluate(e => e.open))) await h.locator('summary').click()
  await page.waitForSelector('.historico-lista li', { timeout: 10000 })
  return h.locator('.historico-lista li').allInnerTexts()
}

// ---------- principal ----------
const { chromium } = carregarPlaywright()
mkdirSync(PRINTS, { recursive: true })
tokenDir = await entrarApi(...DIRETORA)

const site = (await api('GET', '/projetos')).find(p => p.nome.startsWith('Site institucional'))
if (!site) throw new Error('Rode antes: npm run dados:ficticios (no backend)')
const detalhe = await api('GET', `/projetos/${site.codigo}`)
const NOMES = Object.fromEntries(detalhe.colunas.map(c => [c.papel, c.nome]))
const COLUNA = Object.fromEntries(detalhe.colunas.map(c => [c.papel, c.codigo]))
const pessoas = await api('GET', '/usuarios')
const pessoa = email => pessoas.find(p => p.email === email)
const caio = pessoa('caio@dev.konvex'),
  bia = pessoa('bia@dev.konvex')

const hoje = new Date()
const dia = n => new Date(hoje.getTime() + n * 864e5).toISOString().slice(0, 10)
const criadas = {}
const criar = async (n, responsavel, inicio, fim, token = tokenDir) => {
  criadas[n] = await api(
    'POST',
    '/tarefas',
    {
      codigoProjeto: site.codigo,
      titulo: titulo(n),
      dataInicio: dia(inicio),
      dataFim: dia(fim),
      prioridade: 'P3',
      codigosResponsaveis: [responsavel.codigo],
    },
    token,
  )
}

let browser
let tokenBia
const errosConsole = []
const nova = async opcoes => {
  const ctx = await browser.newContext(opcoes)
  const page = await ctx.newPage()
  paginaAtual = page
  page.on('console', m => m.type() === 'error' && errosConsole.push(m.text()))
  page.on('pageerror', e => errosConsole.push(e.message))
  return page
}

try {
  const tokenCaio = await entrarApi('caio@dev.konvex', SENHA)
  tokenBia = await entrarApi('bia@dev.konvex', SENHA)
  await criar('Analise', caio, 0, 7, tokenCaio)
  await criar('Lixo', bia, 0, 7, tokenBia)
  await criar('Antiga', caio, -40, -35)

  parabensJaVisto() // a tela de parabéns (34a) cobriria os cliques: todos como quem já viu hoje
  browser = await chromium.launch()
  const page = await nova({ viewport: { width: 2200, height: 1000 } })

  await passo('1. gerente: Alocação com "Ano passado" mostra as contagens, sem %', async () => {
    await entrar(page, 'gabi@dev.konvex', SENHA)
    await page.goto(`${APP}/#/projetos`)
    await page.getByRole('button', { name: 'Alocação', exact: true }).click()
    await page.waitForSelector('#periodo-alocacao', { timeout: 15000 })
    await page.selectOption('#periodo-alocacao', 'anoPassado')
    const ano = hoje.getFullYear() - 1
    await page.waitForSelector(`text=01/01 a 31/12`, { timeout: 10000 })
    const cabecalho = (await page.locator('table thead').innerText()).toLowerCase()
    for (const c of ['abertas', 'vencem', 'atrasadas', 'em análise']) exigir(cabecalho.includes(c), `coluna "${c}" não aparece`)
    exigir(!(await page.locator('table').innerText()).includes('%'), 'ainda aparece % na Alocação')
    const lista = await api('GET', `/ocupacao?de=${ano}-01-01&ate=${ano}-12-31`)
    exigir(Array.isArray(lista) && 'abertas' in lista[0], 'API sem contagens')
  })

  await passo('2. membro arrasta para Concluído (vira Em análise) e o Histórico mostra os dois eventos', async () => {
    await sair(page)
    await entrar(page, 'caio@dev.konvex', SENHA)
    await abrirProjeto(page, site.codigo)
    await arrastar(page, cartao(page, NOMES.entrada, 'Analise'), coluna(page, NOMES.concluida))
    await esperar(async () => (await tarefaApi(criadas.Analise.codigo))?.status === 'analise', 'não foi para Em análise')
    await abrirProjeto(page, site.codigo)
    await abrirFicha(page, NOMES.analise, 'Analise')
    const linhas = await lerHistorico(page)
    exigir(linhas.length === 2, `histórico com ${linhas.length} linhas: ${linhas.join(' | ')}`)
    exigir(/criou a tarefa/.test(linhas[0]) && /enviou para análise/.test(linhas[1]), `histórico: ${linhas.join(' | ')}`)
    await fecharFicha(page)
  })

  await passo('3. troca para a líder na mesma aba: aprova; a concluída não tem "Excluir tarefa"', async () => {
    await sair(page)
    await entrar(page, 'bia@dev.konvex', SENHA)
    await abrirProjeto(page, site.codigo)
    await abrirFicha(page, NOMES.analise, 'Analise')
    await page.waitForSelector('.aprovacao', { timeout: 15000 })
    await page.locator('.aprovacao button', { hasText: 'Aprovar' }).click()
    await esperar(async () => (await tarefaApi(criadas.Analise.codigo))?.status === 'concluida', 'não foi aprovada')
    await abrirProjeto(page, site.codigo)
    await abrirFicha(page, NOMES.concluida, 'Analise')
    exigir(!(await page.getByRole('button', { name: 'Excluir tarefa' }).count()), 'concluída mostra "Excluir tarefa"')
    const linhas = await lerHistorico(page)
    exigir(/aprovou/.test(linhas.at(-1)), `última linha: ${linhas.at(-1)}`)
    await fecharFicha(page)
  })

  await passo('4. líder exclui pela ficha, "Lixeira (1)" aparece e restaurar traz o cartão de volta', async () => {
    await abrirFicha(page, NOMES.entrada, 'Lixo')
    await page.getByRole('button', { name: 'Excluir tarefa' }).click()
    await page.waitForSelector('.swal2-popup', { timeout: 5000 })
    exigir((await page.locator('.swal2-popup').innerText()).includes('7 dias'), 'confirmação não fala dos 7 dias')
    await page.click('.swal2-confirm')
    await page.waitForSelector('.modal-dialog', { state: 'detached', timeout: 10000 })
    const botao = page.getByRole('button', { name: /Lixeira \(\d+\)/ })
    await botao.waitFor({ timeout: 10000 })
    await esperar(async () => !(await cartao(page, NOMES.entrada, 'Lixo').count()), 'cartão excluído continua no quadro')
    await botao.click()
    const item = page.locator('.lixeira-lista li').filter({ hasText: titulo('Lixo') })
    await item.waitFor({ timeout: 10000 })
    exigir((await item.innerText()).includes('Apagada de vez em'), 'lixeira sem o prazo')
    await item.getByRole('button', { name: 'Restaurar' }).click()
    await cartao(page, NOMES.entrada, 'Lixo').waitFor({ timeout: 10000 })
    // Esvaziar: exclui de novo e apaga de vez pela lixeira.
    // Com outros itens (de rodadas anteriores) a janela continua aberta: fecha.
    const janela = page.locator('[aria-label="Lixeira do projeto"]')
    if (await janela.count()) await janela.getByRole('button', { name: 'Fechar' }).click()
    await page.waitForTimeout(800) // o quadro recarrega depois de restaurar
    await abrirFicha(page, NOMES.entrada, 'Lixo')
    await page.getByRole('button', { name: 'Excluir tarefa' }).click()
    await page.click('.swal2-confirm')
    await page.waitForSelector('.modal-dialog', { state: 'detached', timeout: 10000 })
    await page.getByRole('button', { name: /Lixeira \(\d+\)/ }).click()
    await page.getByRole('button', { name: 'Esvaziar lixeira' }).click()
    await page.click('.swal2-confirm')
    await esperar(async () => !(await tarefaApi(criadas.Lixo.codigo)), 'a tarefa não foi apagada de vez')
    const lixo = await api('GET', `/projetos/${site.codigo}/lixeira`, null, tokenBia)
    exigir(!lixo.some(i => i.codigo === criadas.Lixo.codigo), 'a tarefa continua na lixeira')
    delete criadas.Lixo
    // Itens que a líder não pode apagar ficam: fecha a janela.
    const restou = page.locator('[aria-label="Lixeira do projeto"]')
    if (await restou.count()) await restou.getByRole('button', { name: 'Fechar' }).click()
  })

  await passo('5. troca de conta (Gabi -> Caio): período e "Mostrar arquivadas" da Gabi não aparecem para Caio', async () => {
    if (await page.locator('.modal-dialog').count()) await page.keyboard.press('Escape')
    await sair(page)
    await entrar(page, 'gabi@dev.konvex', SENHA)
    await page.goto(`${APP}/#/perfil/${caio.codigo}`)
    await page.waitForSelector('#periodo-perfil', { timeout: 15000 })
    await page.selectOption('#periodo-perfil', 'mes')
    await abrirProjeto(page, site.codigo)
    await page.getByLabel('Mostrar arquivadas').check()
    await cartao(page, NOMES.concluida, 'Antiga')
      .waitFor({ timeout: 2000 })
      .catch(() => {})
    await sair(page)
    await entrar(page, 'caio@dev.konvex', SENHA)
    await page.goto(`${APP}/#/perfil`)
    await page.waitForSelector('#periodo-perfil', { timeout: 15000 })
    exigir((await page.inputValue('#periodo-perfil')) === 'semana', 'Caio herdou o período da Gabi')
    await abrirProjeto(page, site.codigo)
    exigir(!(await page.getByLabel('Mostrar arquivadas').isChecked()), 'Caio herdou "Mostrar arquivadas" da Gabi')
  })

  await passo('6. 375 px escuro: perfil com "Esta semana" e os números', async () => {
    const m = await nova({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true })
    await m.addInitScript(() => localStorage.setItem('tema', 'dark'))
    await entrar(m, 'caio@dev.konvex', SENHA)
    await m.goto(`${APP}/#/perfil`)
    await m.getByRole('heading', { name: 'Esta semana' }).waitFor({ timeout: 15000 })
    exigir((await m.locator('html').getAttribute('data-theme')) === 'dark', 'tema escuro não ligou')
    const numeros = await m.locator('.numeros-ocupacao').innerText()
    exigir(/Abertas/.test(numeros) && /Atrasadas/.test(numeros), `números: ${numeros}`)
    const largura = await m.evaluate(() => document.documentElement.scrollWidth)
    exigir(largura <= 375, `rolagem lateral: ${largura}px`)
    await m.screenshot({ path: `${PRINTS}tarefas-32b-perfil-375.png`, fullPage: true })
    await m.context().close()
    paginaAtual = page
  })

  await passo('7. link ?tarefa= de uma concluída há 30 dias (arquivada) abre a ficha', async () => {
    await api('PATCH', `/tarefas/${criadas.Antiga.codigo}/coluna`, { codigoColuna: COLUNA.concluida })
    const sql = `UPDATE tarefas SET data_conclusao = CURRENT_DATE - 30 WHERE codigo = '${criadas.Antiga.codigo}'`
    execSync(`docker exec ${DB} sh -c 'psql -U "$POSTGRES_USER" "$POSTGRES_DB" -c "${sql.replace(/'/g, "'\\''")}"'`)
    const padrao = await api('GET', `/tarefas?codigoProjeto=${site.codigo}`)
    exigir(!padrao.some(t => t.codigo === criadas.Antiga.codigo), 'a arquivada ainda vem sem arquivadas=incluir')
    await sair(page)
    await entrar(page, 'bia@dev.konvex', SENHA)
    await page.goto(`${APP}/#/tarefas?tarefa=${criadas.Antiga.codigo}&projeto=${site.codigo}`)
    await page.waitForSelector('.modal-dialog', { timeout: 15000 })
    // O título fica num campo editável (textarea): innerText não lê o valor.
    const valor = await page.getByLabel('Título da tarefa').inputValue()
    exigir(valor === titulo('Antiga'), `a ficha aberta não é a arquivada: ${valor}`)
  })
} finally {
  await browser?.close().catch(() => {})
  try {
    for (const t of Object.values(criadas)) {
      const atual = await tarefaApi(t.codigo).catch(() => null)
      if (!atual) continue
      if (atual.status === 'concluida') await api('PATCH', `/tarefas/${t.codigo}/coluna`, { codigoColuna: COLUNA.entrada })
      await api('DELETE', `/tarefas/${t.codigo}`)
    }
    console.log(`limpeza: ${Object.keys(criadas).length} tarefas para a lixeira`)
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
