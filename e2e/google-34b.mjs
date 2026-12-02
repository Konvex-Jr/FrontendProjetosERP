/**
 * Sessão 34b: Google Agenda integrado, ponta a ponta (tudo pela tela; SQL só prepara e limpa).
 * Precisa da API de dev com GOOGLE_SIMULADO=1 (conta conectada nasce com dois eventos de exemplo).
 *   1. Bia conecta pelo perfil e vê o e-mail no cartão
 *   2. Agenda da Bia mostra os eventos do Google (um sem título = "Ocupado")
 *   3. Bia cria reunião com o Caio: ficha "No Google Agenda", sem duplicar na grade
 *   4. Troca de conta na mesma aba: a gestora (Gabi) não vê os eventos da Bia; sem conectar, vê o convite a conectar
 *   5. Gabi conecta e, olhando a Bia, vê só "Ocupado"
 *   6. 375 px, escuro: cartão e agenda sem rolagem lateral
 *   7. Bia exclui a reunião e desconecta (com confirmação)
 *   8. "Complete seu perfil" da Paula não tem "Link da agenda"
 * A gestora é a Gabi (gerente com agenda.gerirTodas): a diretora de dev tem e-mail @konvexjr.com.br e o
 * domínio aceito em dev é dev.konvex, então ela não consegue conectar.
 * Uso: API_URL=http://localhost:5002 APP_URL=http://localhost:4173 node e2e/google-34b.mjs
 * (Playwright fora do projeto: NODE_PATH=<pasta>/node_modules, ver e2e/playwright.mjs.)
 */
import { mkdirSync } from 'node:fs'
import { chromium } from './playwright.mjs'
import { parabensJaVisto, sql } from './parabens.mjs'

const APP = (process.env.APP_URL || 'http://localhost:5173').replace(/\/$/, '')
const SAIDA = process.env.SAIDA || '/home/csk/Downloads/telas-google-34b'
mkdirSync(SAIDA, { recursive: true })
const SENHA = 'Konvex@123'
// O Google simulado guarda as chaves revogadas na memória da API, e a chave de cada pessoa é sempre a mesma:
// quem desconecta (passo 7) só conecta de novo depois que a API reinicia. `DONO=lia` troca a pessoa que
// conecta e desconecta quando a API não foi reiniciada desde a última rodada.
const DONOS = { bia: ['Bia Membro', 'Caio'], caio: ['Caio Membro', 'Bia'], lia: ['Lia Líder', 'Caio'], ines: ['Inês Gerente', 'Caio'] }
const DONO = process.env.DONO || 'bia'
const [DONO_NOME, CONVIDADO] = DONOS[DONO]
const BIA = [`${DONO}@dev.konvex`, SENHA]
const GABI = ['gabi@dev.konvex', SENHA]
const PAULA = ['paula@dev.konvex', SENHA]
const PREFIXO = 'E2E Google'
const TITULO = `${PREFIXO} ${Date.now() % 100000}`

const falhas = []
const exigir = (ok, msg) => {
  if (!ok) falhas.push(msg)
  console.log((ok ? 'ok   ' : 'FALHA') + ' ' + msg)
}

const limpar = () => {
  sql(`DELETE FROM reuniao_participantes WHERE reuniao_codigo IN (SELECT codigo FROM reunioes WHERE titulo LIKE '${PREFIXO}%')`)
  sql(`DELETE FROM reunioes WHERE titulo LIKE '${PREFIXO}%'`)
  sql('DELETE FROM google_contas')
  sql('DELETE FROM google_estados')
}

async function entrar(page, email, senha, sairEsperado = '[aria-label="Sair"]') {
  await page.goto(`${APP}/#/login`)
  await page.fill('input[type=email]', email)
  await page.fill('input[type=password]', senha)
  await page.press('input[type=password]', 'Enter')
  await page.waitForSelector(sairEsperado, { state: 'attached', timeout: 15000 })
}
const sair = async page => {
  await page.click('[aria-label="Sair"]')
  await page.click('.swal2-confirm')
  await page.waitForSelector('input[type=email]', { timeout: 15000 })
}
const abrirPerfil = async page => {
  await page.locator('.hd .av[title="Meu perfil"]').click()
  await page.waitForSelector('.cartao-google', { timeout: 15000 })
}
const abrirAgenda = async page => {
  await page.goto(`${APP}/#/`) // a Agenda mora no Dashboard (sessão de interface)
  await page.waitForSelector('.cal-d', { timeout: 15000 })
  await page.waitForTimeout(800) // a segunda carga (Google) vem depois da grade
}
const conectar = async page => {
  await page.locator('.cartao-google').getByRole('button', { name: 'Conectar', exact: true }).click()
  await page.waitForURL(/#\/perfil/, { timeout: 15000 })
  await page.getByText('Google Agenda conectado.').waitFor({ timeout: 15000 })
}
const daqui = n => {
  const d = new Date(Date.now() + n * 864e5)
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`
}
const semRolagem = page => page.evaluate(() => document.documentElement.scrollWidth)

limpar()
parabensJaVisto()
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
const erros = []
page.on('console', m => m.type() === 'error' && !/401|403|retomar/.test(m.text()) && erros.push(m.text()))
page.on('pageerror', e => erros.push(String(e)))

try {
  // 1. Bia conecta
  await entrar(page, ...BIA)
  await abrirPerfil(page)
  exigir(
    await page.locator('.cartao-google').getByRole('button', { name: 'Conectar', exact: true }).isVisible(),
    '1. cartão começa com "Conectar"',
  )
  await conectar(page)
  exigir(true, '1. voltou do Google com "Google Agenda conectado."')
  await page.locator('.cartao-google small', { hasText: BIA[0] }).waitFor({ timeout: 10000 })
  exigir(!page.url().includes('google='), '1. endereço limpo depois do retorno')
  exigir(await page.locator('.cartao-google').getByRole('button', { name: 'Desconectar' }).isVisible(), '1. cartão mostra "Desconectar"')
  await page.screenshot({ path: `${SAIDA}/1-perfil-conectado.png`, fullPage: true })

  // 2. Agenda da Bia com os dois eventos de exemplo
  await abrirAgenda(page)
  const doGoogle = page.locator('.cal-d .ag-google')
  exigir((await doGoogle.count()) === 2, `2. dois itens do Google na grade (${await doGoogle.count()})`)
  exigir((await doGoogle.filter({ hasText: 'Alinhamento com o cliente (exemplo)' }).count()) === 1, '2. evento com título')
  exigir((await doGoogle.filter({ hasText: 'Ocupado' }).count()) === 1, '2. evento sem título aparece como "Ocupado"')
  exigir((await page.getByText('Conecte seu Google Agenda').count()) === 0, '2. sem convite a conectar')
  await page.screenshot({ path: `${SAIDA}/2-agenda-bia-google.png`, fullPage: true })

  // 3. Bia cria reunião com o Caio; ficha mostra o selo
  await page.getByRole('button', { name: 'Nova reunião' }).click()
  const modal = page.locator('.modal-content')
  await modal.getByLabel('Título').fill(TITULO)
  await modal.getByLabel('Data', { exact: true }).fill(daqui(2))
  await modal.getByLabel('Início', { exact: true }).fill('15:00')
  await modal.getByLabel('Duração (minutos)').fill('45')
  await modal.getByLabel('Local ou link').fill('https://meet.google.com/abc-defg-hij')
  await modal.locator('.mc input').click()
  await modal.locator('.mc input').fill(CONVIDADO)
  await modal.locator('.mo', { hasText: CONVIDADO }).first().click()
  await modal.getByRole('button', { name: 'Salvar' }).click()
  await page.waitForSelector(`.modal-title:has-text("${TITULO}")`, { timeout: 10000 })
  await page.locator('.modal-footer .badge', { hasText: 'No Google Agenda' }).waitFor({ timeout: 10000 })
  exigir(true, '3. ficha da reunião mostra "No Google Agenda"')
  exigir((await page.getByRole('link', { name: 'Criar no Google Agenda' }).count()) === 0, '3. sem o botão antigo de link')
  exigir((await page.getByRole('button', { name: 'Gravar no Google Agenda' }).count()) === 0, '3. sem o botão de gravar')
  await page.waitForTimeout(600) // fim da animação do modal
  await page.screenshot({ path: `${SAIDA}/3-reuniao-no-google.png` })
  await page.getByLabel('Fechar').click()
  await page.reload()
  await page.waitForSelector('.cal-d', { timeout: 15000 })
  await page.waitForTimeout(1000)
  exigir((await page.locator('.cal-d .ag-reuniao', { hasText: TITULO }).count()) === 1, '3. reunião uma vez na grade (do ERP)')
  exigir((await page.locator('.cal-d .ag-google', { hasText: TITULO }).count()) === 0, '3. não duplica como item do Google')
  exigir((await page.locator('.cal-d .ag-google').count()) === 2, '3. Google segue com os dois eventos de exemplo')
  await sair(page)

  // 4. Gabi na mesma aba, sem conectar
  await entrar(page, ...GABI)
  await abrirAgenda(page)
  exigir((await page.locator('.cal-d .ag-google').count()) === 0, '4. agenda da Gabi não mostra eventos da Bia')
  exigir(
    (await page.getByText('Conecte seu Google Agenda no perfil para ver seus compromissos aqui.').count()) === 1,
    '4. Gabi sem conectar vê o convite a conectar',
  )
  await page.getByLabel('Agenda de').selectOption({ label: DONO_NOME })
  await page.waitForSelector(`.cal-d .ag-reuniao:has-text("${TITULO}")`, { timeout: 10000 })
  await page.getByText('Conecte seu Google Agenda para ver os compromissos do Google.').waitFor({ timeout: 10000 })
  exigir(true, '4. olhando a Bia, vê "Conecte seu Google Agenda para ver os compromissos do Google."')
  exigir((await page.locator('.cal-d .ag-google').count()) === 0, '4. nenhum item do Google da Bia vazou')
  await page.screenshot({ path: `${SAIDA}/4-gestora-sem-conectar.png`, fullPage: true })

  // 5. Gabi conecta e olha a Bia
  await abrirPerfil(page)
  await conectar(page)
  exigir(true, '5. Gabi conectou pelo perfil')
  await abrirAgenda(page)
  await page.getByLabel('Agenda de').selectOption({ label: DONO_NOME })
  await page.waitForSelector(`.cal-d .ag-reuniao:has-text("${TITULO}")`, { timeout: 10000 })
  await page.waitForTimeout(1200)
  const deBia = page.locator('.cal-d .ag-google')
  const nBia = await deBia.count()
  exigir(nBia >= 2, `5. itens do Google da Bia (${nBia})`)
  exigir((await deBia.filter({ hasText: 'Ocupado' }).count()) === nBia, '5. todos aparecem só como "Ocupado"')
  // ACHADO (não é falha do script): o evento que o ERP gravou para a reunião da Bia volta como um terceiro
  // "Ocupado" na visão da gestora, porque a marca `erpReuniao` não vem na agenda de outra pessoa.
  const doMesmoHorario = await deBia.filter({ hasText: '15:00 Ocupado' }).count()
  console.log(
    `nota  5. ${nBia} itens do Google; ${doMesmoHorario} às 15:00 (cópia da reunião do ERP, que a gestora também vê como reunião)`,
  )
  exigir((await page.getByText('Alinhamento com o cliente').count()) === 0, '5. título do evento da Bia não aparece')
  exigir((await page.locator('.cal-d a.ag-google').count()) === 0, '5. sem link para o evento da Bia')
  await page.screenshot({ path: `${SAIDA}/5-gestora-ve-ocupado.png`, fullPage: true })
  await sair(page)

  // 6. Celular, escuro
  const m = await browser.newPage({ viewport: { width: 375, height: 812 } })
  await m.addInitScript(() => localStorage.setItem('tema', 'dark'))
  m.on('pageerror', e => erros.push(String(e)))
  await entrar(m, ...BIA)
  await m.goto(`${APP}/#/perfil`)
  await m.waitForSelector('.cartao-google', { timeout: 15000 })
  await m.locator('.cartao-google small', { hasText: BIA[0] }).waitFor({ timeout: 10000 })
  const larguraPerfil = await semRolagem(m)
  exigir(larguraPerfil <= 375, `6. perfil sem rolagem lateral (${larguraPerfil}px)`)
  await m.locator('.cartao-google').scrollIntoViewIfNeeded()
  await m.screenshot({ path: `${SAIDA}/6-celular-escuro-perfil.png` })
  await m.goto(`${APP}/#/`)
  await m.waitForSelector('.cal-ag', { timeout: 15000 })
  await m.waitForTimeout(1500)
  exigir(
    await m.locator('.cal-ag .ag', { hasText: 'Alinhamento com o cliente (exemplo)' }).isVisible(),
    '6. evento do Google na lista do celular',
  )
  exigir(await m.locator('.cal-ag .ag', { hasText: 'Ocupado' }).first().isVisible(), '6. "Ocupado" na lista do celular')
  exigir(await m.locator('.cal-ag .ag', { hasText: TITULO }).isVisible(), '6. reunião do ERP na lista do celular')
  const larguraAgenda = await semRolagem(m)
  exigir(larguraAgenda <= 375, `6. agenda sem rolagem lateral (${larguraAgenda}px)`)
  await m.screenshot({ path: `${SAIDA}/6-celular-escuro-agenda.png`, fullPage: true })
  await m.close()

  // 7. Bia exclui a reunião e desconecta
  await page.goto(`${APP}/#/login`)
  await entrar(page, ...BIA)
  await abrirAgenda(page)
  await page.locator('.cal-d .ag-reuniao', { hasText: TITULO }).first().click()
  await page.waitForSelector(`.modal-title:has-text("${TITULO}")`, { timeout: 10000 })
  await page.getByRole('button', { name: 'Excluir' }).click()
  await page.click('.swal2-confirm')
  await page.waitForSelector('.modal-title', { state: 'detached', timeout: 10000 })
  await page.waitForTimeout(800)
  exigir((await page.locator('.cal-d .ag-reuniao', { hasText: TITULO }).count()) === 0, '7. reunião excluída pela tela')
  await abrirPerfil(page)
  await page.locator('.cartao-google').getByRole('button', { name: 'Desconectar' }).click()
  await page.waitForSelector('.swal2-popup', { timeout: 5000 })
  exigir(
    ((await page.locator('.swal2-popup').innerText()) || '').includes('Desconectar o Google Agenda?'),
    '7. pede confirmação para desconectar',
  )
  await page.screenshot({ path: `${SAIDA}/7-confirmar-desconexao.png` })
  await page.click('.swal2-confirm')
  await page.locator('.cartao-google').getByRole('button', { name: 'Conectar', exact: true }).waitFor({ timeout: 10000 })
  exigir(true, '7. cartão voltou a "Conectar"')
  exigir((await page.locator('.cartao-google small', { hasText: BIA[0] }).count()) === 0, '7. e-mail saiu do cartão')
  await sair(page)

  // 8. Complete seu perfil
  sql("UPDATE usuarios SET curso=NULL, telefone=NULL, email_pessoal=NULL, ingresso=NULL, nascimento=NULL WHERE email='paula@dev.konvex'")
  await entrar(page, ...PAULA, ':text("Complete seu perfil")')
  exigir((await page.getByText('Link da agenda', { exact: false }).count()) === 0, '8. "Complete seu perfil" não tem "Link da agenda"')
  exigir((await page.getByLabel('Data de nascimento').count()) > 0, '8. pede a data de nascimento')
} catch (e) {
  falhas.push(String(e))
  console.log('FALHA', e)
  await page.screenshot({ path: `${SAIDA}/erro.png`, fullPage: true }).catch(() => {})
}
exigir(!erros.length, `sem erros no console${erros.length ? ': ' + erros.join(' | ') : ''}`)
await browser.close()
limpar()
console.log(falhas.length ? `\n${falhas.length} falha(s)` : '\nTudo certo')
process.exit(falhas.length ? 1 : 0)
