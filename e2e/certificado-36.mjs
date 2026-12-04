#!/usr/bin/env node
/**
 * Certificado por projeto com assinatura eletrônica (sessão 36), do encerramento ao PDF.
 *
 *   1. projeto concluído: e-mail ao presidente com o link do lote; Caio vê "Aguardando o presidente"
 *   2. presidente: Lotes de certificados → lote sem professor (Assinar travado); Configurações recusa nome só com espaços e
 *      grava nome e e-mail do professor
 *   3. presidente assina: senha errada recusada; senha certa vira "Aguardando o professor"; e-mail ao professor
 *   4. professor (sem login): pede o código, recarrega e volta ao campo, código errado avisa as tentativas, certo assina
 *   5. Caio: PDF com as duas assinaturas eletrônicas, o código de validação e o QR, sem "·"
 *   6. validação pública: código certo = "Certificado válido"; código inventado = "não encontrado"
 *   7. troca de conta na mesma aba (Caio → Davi, fora do projeto): cartão sem o projeto do Caio
 *   8. celular (375 px), escuro: página do professor e cartão do Caio sem rolagem lateral
 *
 * Preparação no banco de dev (desfeita no fim): professor vazio, projeto volta ao status de antes, lotes do projeto
 * apagados. O projeto é concluído pela API (mudar status pela tela já tem e2e próprio).
 *
 *   NODE_PATH=<pasta>/node_modules API_URL=http://localhost:5002 APP_URL=http://localhost:4173 node e2e/certificado-36.mjs
 */
import { execSync } from 'node:child_process'
import { mkdirSync, readFileSync } from 'node:fs'
import { chromium } from './playwright.mjs'
import { parabensJaVisto } from './parabens.mjs'

const APP = (process.env.APP_URL || 'http://localhost:5173').replace(/\/$/, '')
const API = (process.env.API_URL || 'http://localhost:5001').replace(/\/$/, '')
const DB = process.env.DB_CONTAINER || 'konvex-dev-db-1'
const EMAILS_DEV = process.env.EMAILS_DEV || new URL('../../BackendProjetosERP/.emails-dev/emails.jsonl', import.meta.url).pathname
const PRINTS = new URL('./prints/', import.meta.url).pathname
const SENHA = 'Konvex@123'
const PRESIDENTE = [process.env.ADMIN_EMAIL || 'dev@konvexjr.com.br', process.env.ADMIN_PASSWORD || 'konvex-dev']
const CAIO = ['caio@dev.konvex', SENHA]
const DAVI = ['davi@dev.konvex', SENHA]
const PROFESSOR = 'rui.lima@universidade.dev'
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

const emails = () =>
  readFileSync(EMAILS_DEV, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map(l => JSON.parse(l))
async function emailPara(para, assuntoParte, desde) {
  for (let i = 0; i < 30; i++) {
    const m = emails()
      .filter(e => e.para.toLowerCase() === para.toLowerCase() && e.assunto.includes(assuntoParte) && new Date(e.em) >= desde)
      .pop()
    if (m) return m
    await new Promise(r => setTimeout(r, 300))
  }
  throw new Error(`e-mail "${assuntoParte}" para ${para} não chegou`)
}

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
  await page.getByRole('heading', { name: 'Certificados', exact: true }).waitFor({ timeout: 15000 })
}
const cartao = page => page.locator('.card', { has: page.getByRole('heading', { name: 'Certificados', exact: true }) })
const textoPortal = page => page.locator('.impressao-raiz.imp-cert').evaluate(e => e.innerText || e.textContent)
const fecharAlerta = page => page.locator('.swal2-confirm').click()

const [statusAntes, codigoProjeto] = sql(`SELECT status || '|' || codigo FROM projetos WHERE nome = '${PROJETO}'`).split('|')
const [nomeAntes, emailAntes] = sql(`SELECT orientador_nome || '|' || orientador_email FROM config_certificado`).split('|')
const restaurar = () => {
  sql(`DELETE FROM lotes_certificado WHERE projeto_codigo = '${codigoProjeto}'`)
  sql(`UPDATE projetos SET status = '${statusAntes}' WHERE codigo = '${codigoProjeto}'`)
  sql(`UPDATE config_certificado SET orientador_nome = '${nomeAntes}', orientador_email = '${emailAntes}'`)
}

let browser
try {
  mkdirSync(PRINTS, { recursive: true })
  await parabensJaVisto()
  restaurar()
  sql(`UPDATE projetos SET status = 'em_execucao' WHERE codigo = '${codigoProjeto}'`)
  sql(`UPDATE config_certificado SET orientador_nome = '', orientador_email = ''`)
  const inicio = new Date(Date.now() - 1000)
  let linkLote, linkProfessor, validacao

  browser = await chromium.launch()
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } })
  await ctx.addInitScript(() => {
    window.__impressoes = 0
    window.print = () => {
      window.__impressoes++
    }
  })
  const page = (paginaAtual = await ctx.newPage())

  await passo('1. concluir manda e-mail ao presidente; Caio vê "Aguardando o presidente"', async () => {
    const tokenPres = await entrarApi(PRESIDENTE)
    await api('PATCH', `/projetos/${codigoProjeto}/status`, { status: 'concluido' }, tokenPres)
    const m = await emailPara(PRESIDENTE[0], `Certificados para assinar: ${PROJETO}`, inicio)
    linkLote = m.texto.match(/https?:\/\/\S+#\/certificados\/[0-9a-f-]+/)[0]
    await entrar(page, CAIO)
    await abrirPerfil(page)
    await cartao(page).locator('.ag', { hasText: PROJETO }).getByText('Aguardando o presidente').waitFor({ timeout: 10000 })
  })

  await passo('2. presidente abre o lote sem professor; Configurações grava o professor', async () => {
    await trocar(page, PRESIDENTE)
    await abrirPerfil(page)
    await cartao(page).getByText('Lotes de certificados').waitFor({ timeout: 10000 })
    await cartao(page)
      .getByRole('link', { name: `Abrir os certificados do projeto ${PROJETO}` })
      .click()
    await page.getByText('Falta o professor orientador').waitFor({ timeout: 10000 })
    exigir(await page.getByRole('button', { name: 'Assinar todos' }).isDisabled(), 'Assinar todos deveria estar travado sem professor')
    exigir(page.url().endsWith(linkLote.split('#')[1]), `o link do e-mail (${linkLote}) não é o do lote (${page.url()})`)
    exigir((await page.locator('tbody tr').count()) > 0, 'lote sem ninguém da equipe')
    await page.goto(`${APP}/#/configuracoes`)
    await page.getByRole('button', { name: 'Certificado', exact: true }).click()
    await page
      .locator('.card', { has: page.locator('.nomes-certificado') })
      .getByRole('button')
      .click()
    await page.getByLabel('Nome').fill('   ')
    await page.getByLabel('E-mail').fill(PROFESSOR)
    await page.getByRole('button', { name: 'Salvar' }).click()
    await page.locator('.swal2-popup').getByText('Preencha o nome do professor orientador.').waitFor({ timeout: 10000 })
    await fecharAlerta(page)
    await page.getByLabel('Nome').fill('Prof. Rui Lima')
    await page.getByRole('button', { name: 'Salvar' }).click()
    await page.locator('.nomes-certificado').getByText(PROFESSOR).waitFor({ timeout: 10000 })
  })

  await passo('3. presidente assina: senha errada recusada, senha certa manda o link ao professor', async () => {
    await page.goto(linkLote.replace(/^https?:\/\/[^/#]+\/?/, `${APP}/`))
    await page.getByRole('button', { name: 'Assinar todos' }).click()
    await page.getByLabel('Sua senha').fill('errada')
    await page.getByRole('button', { name: 'Salvar' }).click()
    await page.locator('.swal2-popup').getByText('Senha incorreta', { exact: false }).waitFor({ timeout: 10000 })
    await fecharAlerta(page)
    await page.getByLabel('Sua senha').fill(PRESIDENTE[1])
    await page.getByRole('button', { name: 'Salvar' }).click()
    await page.getByText('Aguardando o professor').first().waitFor({ timeout: 10000 })
    await page.getByText('Assinado eletronicamente por').first().waitFor()
    const m = await emailPara(PROFESSOR, `Certificados da Konvex Jr para assinar: ${PROJETO}`, inicio)
    linkProfessor = m.texto.match(/https?:\/\/\S+#\/assinar\/[A-Za-z0-9_-]+/)[0]
  })

  await passo('4. professor sem login: código errado avisa as tentativas, código certo assina', async () => {
    const prof = await browser.newContext({ viewport: { width: 1280, height: 900 } })
    const p = (paginaAtual = await prof.newPage())
    await p.goto(linkProfessor.replace(/^https?:\/\/[^/#]+\/?/, `${APP}/`))
    await p.getByRole('heading', { name: 'Assinar certificados' }).waitFor({ timeout: 15000 })
    exigir(await p.getByText('Caio').first().isVisible(), 'o professor não vê o Caio na lista')
    const pedido = new Date(Date.now() - 1000)
    await p.getByRole('button', { name: 'Receber código por e-mail' }).click()
    await p.getByText('Enviamos o código para ru').waitFor({ timeout: 10000 })
    const codigo = (await emailPara(PROFESSOR, 'Código para assinar os certificados', pedido)).texto.match(/é (\d{6})/)[1]
    // Recarregar com o código ainda valendo volta direto ao campo do código.
    await p.reload()
    await p.getByLabel('Código').waitFor({ timeout: 10000 })
    const errado = codigo === '000000' ? '111111' : '000000'
    await p.getByLabel('Código').fill(errado)
    await p.getByRole('button', { name: /^Assinar (o certificado|os \d+ certificados)$/ }).click()
    await p.locator('.swal2-popup').getByText('Restam 4 tentativa(s).', { exact: false }).waitFor({ timeout: 10000 })
    await p.locator('.swal2-confirm').click()
    await p.getByLabel('Código').fill(codigo)
    await p.getByRole('button', { name: /^Assinar (o certificado|os \d+ certificados)$/ }).click()
    await p.getByRole('heading', { name: 'Pronto, obrigado!' }).waitFor({ timeout: 10000 })
    // Link usado: abrir de novo (recarregando, a URL é a mesma) diz que não vale mais.
    await p.reload()
    await p.getByRole('heading', { name: 'Link indisponível' }).waitFor({ timeout: 10000 })
    await prof.close()
    paginaAtual = page
  })

  await passo('5. Caio baixa o PDF com as duas assinaturas, o código e o QR', async () => {
    await emailPara(CAIO[0], 'Seu certificado está disponível', inicio)
    await trocar(page, CAIO)
    await abrirPerfil(page)
    const antes = await page.evaluate(() => window.__impressoes)
    await cartao(page)
      .getByRole('button', { name: `Baixar o certificado do projeto ${PROJETO} em PDF` })
      .click()
    await page.locator('.impressao-raiz.imp-cert').waitFor({ state: 'attached', timeout: 10000 })
    await page.waitForFunction(n => window.__impressoes > n, antes, { timeout: 10000 })
    const texto = await textoPortal(page)
    for (const parte of ['Caio', PROJETO, 'Presidente', 'Professor orientador', 'Prof. Rui Lima', 'Assinado eletronicamente por'])
      exigir(texto.includes(parte), `PDF sem "${parte}": ${texto}`)
    exigir((texto.match(/Assinado eletronicamente por/g) || []).length === 2, 'PDF deveria ter duas assinaturas')
    exigir(!texto.includes('·'), 'PDF com "·"')
    validacao = texto.match(/código ([A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4})/)?.[1]
    exigir(validacao, `PDF sem código de validação: ${texto}`)
    exigir(texto.includes(`#/validar/${validacao}`), 'PDF sem o endereço de validação')
    exigir((await page.locator('.imp-cert .cert-qr svg').count()) === 1, 'PDF sem QR')
    await page.emulateMedia({ media: 'print' })
    await page.screenshot({ path: `${PRINTS}certificado-36-pdf.png`, fullPage: true })
    await page.pdf({ path: `${PRINTS}certificado-36.pdf`, preferCSSPageSize: true, printBackground: true })
    await page.emulateMedia({ media: 'screen' })
    await page.evaluate(() => dispatchEvent(new Event('afterprint')))
  })

  await passo('6. validação pública: código certo vale, código inventado não', async () => {
    const pub = await browser.newContext()
    const p = (paginaAtual = await pub.newPage())
    await p.goto(`${APP}/#/validar/${validacao}`)
    await p.getByText('Certificado válido').waitFor({ timeout: 15000 })
    exigir(await p.getByRole('heading', { name: /Caio/ }).isVisible(), 'validação sem o nome do Caio')
    await p.goto(`${APP}/#/validar/ZZZZ-ZZZZ-ZZZZ`)
    await p.getByText('Certificado não encontrado.').waitFor({ timeout: 15000 })
    await pub.close()
    paginaAtual = page
  })

  await passo('7. troca de conta na mesma aba: Davi não vê o projeto do Caio', async () => {
    await trocar(page, DAVI)
    await abrirPerfil(page)
    await page.waitForTimeout(500)
    const texto = await cartao(page).innerText()
    exigir(!texto.includes(PROJETO), `Davi vê o projeto do Caio: ${texto}`)
  })

  await passo('8. celular (375 px), escuro: professor e cartão sem rolagem lateral', async () => {
    const cel = await browser.newContext({ viewport: { width: 375, height: 800 }, colorScheme: 'dark' })
    const p = (paginaAtual = await cel.newPage())
    await p.goto(`${APP}/#/validar/${validacao}`)
    await p.getByText('Certificado válido').waitFor({ timeout: 15000 })
    exigir(!(await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)), 'validação com rolagem lateral')
    await p.screenshot({ path: `${PRINTS}certificado-36-validar-celular.png`, fullPage: true })
    await entrar(p, CAIO)
    await abrirPerfil(p)
    await cartao(p).scrollIntoViewIfNeeded()
    exigir(!(await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)), 'perfil com rolagem lateral')
    await p.screenshot({ path: `${PRINTS}certificado-36-celular.png`, fullPage: true })
    await cel.close()
  })
} finally {
  await browser?.close()
  restaurar()
}
process.exit(falhou ? 1 : 0)
