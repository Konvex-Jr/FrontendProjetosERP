/**
 * Acabamento (18/12): item da Biblioteca aberto pela aba do projeto volta ao projeto, já na aba Biblioteca.
 *   1. Gabi abre o projeto, aba Biblioteca, clica no item: abre a ficha.
 *   2. Voltar: volta ao projeto (mesmo endereço), com a aba Biblioteca ativa e o item na lista.
 *   3. Pela Biblioteca geral, Voltar segue levando à lista da Biblioteca.
 *
 * Rodar (dados fictícios carregados, API e Vite de dev no ar):
 *   NODE_PATH=<pasta>/node_modules API_URL=http://localhost:5002 APP_URL=http://localhost:4173 node e2e/biblioteca-voltar.mjs
 */
import { chromium } from './playwright.mjs'
import { parabensJaVisto } from './parabens.mjs'

const APP = (process.env.APP_URL || 'http://localhost:5173').replace(/\/$/, '')
const API = (process.env.API_URL || 'http://localhost:5001').replace(/\/$/, '')
const PRINTS = new URL('./prints/', import.meta.url).pathname
const GABI = ['gabi@dev.konvex', process.env.SENHA_DEV || 'Konvex@123']
const TITULO = `Ata de abertura (e2e ${Date.now()})`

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

let falhou = false
let pagina
const passo = async (nome, fn) => {
  if (falhou) return console.log(`PULADO ${nome}`)
  try {
    await fn()
    console.log(`ok     ${nome}`)
  } catch (e) {
    falhou = true
    await pagina?.screenshot({ path: `${PRINTS}biblioteca-voltar-falha.png` }).catch(() => {})
    console.log(`FALHA  ${nome}\n       ${e.message.split('\n').slice(0, 10).join('\n       ')}`)
  }
}
const exigir = (cond, msg) => {
  if (!cond) throw new Error(msg)
}

const token = (await api('POST', '/auth/login', { email: GABI[0], senha: GABI[1] })).token
const projeto = (await api('GET', '/projetos', null, token)).find(p => !p.cartao && !p.geralDaArea)
if (!projeto) throw new Error('Gabi sem projeto aberto: rode antes npm run dados:ficticios (no backend)')
const item = await api('POST', '/biblioteca', { titulo: TITULO, conteudo: 'Texto.', sigilo: 'todos', codigoProjeto: projeto.codigo }, token)

parabensJaVisto()
const browser = await chromium.launch()
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 950 } })
  const page = (pagina = await ctx.newPage())
  await page.goto(`${APP}/#/login`)
  await page.fill('input[type=email]', GABI[0])
  await page.fill('input[type=password]', GABI[1])
  await page.press('input[type=password]', 'Enter')
  await page.waitForSelector('[aria-label="Sair"]', { state: 'attached', timeout: 15000 })

  let enderecoProjeto
  await passo('1. aba Biblioteca do projeto abre a ficha do item', async () => {
    await page.goto(`${APP}/#/projetos/${projeto.codigo}`)
    await page.getByRole('button', { name: 'Biblioteca', exact: true }).click()
    enderecoProjeto = page.url()
    await page.getByRole('link', { name: new RegExp(TITULO.replace(/[()]/g, '\\$&')) }).click()
    await page.waitForURL(new RegExp(`#/biblioteca/${item.codigo}`), { timeout: 10000 })
    await page.getByRole('heading', { name: TITULO }).waitFor({ timeout: 10000 })
  })

  await passo('2. Voltar leva ao projeto, já na aba Biblioteca', async () => {
    await page.getByRole('button', { name: 'Voltar' }).click()
    await page.waitForURL(enderecoProjeto, { timeout: 10000 })
    await page.getByRole('link', { name: new RegExp(TITULO.replace(/[()]/g, '\\$&')) }).waitFor({ timeout: 10000 })
    const ativa = await page.getByRole('button', { name: 'Biblioteca', exact: true }).getAttribute('class')
    exigir(/\b(on|active|sel)\b/.test(ativa || ''), `aba Biblioteca não ficou ativa (classe "${ativa}")`)
    await page.screenshot({ path: `${PRINTS}biblioteca-voltar-2.png` })
  })

  await passo('3. pela Biblioteca geral, Voltar leva à lista da Biblioteca', async () => {
    await page.goto(`${APP}/#/biblioteca/${item.codigo}`)
    await page.getByRole('heading', { name: TITULO }).waitFor({ timeout: 10000 })
    await page.getByRole('button', { name: 'Voltar' }).click()
    await page.waitForURL(/#\/biblioteca$/, { timeout: 10000 })
  })
} finally {
  await browser.close()
  await api('DELETE', `/biblioteca/${item.codigo}`, null, token).catch(e => console.log(`limpeza: ${e.message}`))
}
process.exit(falhou ? 1 : 0)
