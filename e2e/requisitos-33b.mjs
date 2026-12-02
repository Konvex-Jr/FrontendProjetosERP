#!/usr/bin/env node
/**
 * Requisitos do projeto e feriados nacionais (sessão 33b), ponta a ponta pela tela
 * (a API só prepara, confere e limpa).
 *
 *   1. Gabi (gerente de projetos) cria pela tela um projeto de cliente (ela como líder; datas cobrem 25/12);
 *      a API põe a Bia na equipe. Na visão Requisitos, "Novo requisito" com RF colando
 *      "Login com e-mail; Cadastro de pets; " cria RF01 e RF02 (nenhum vazio); cria um RN
 *   2. lança uma tarefa pela linha rápida do cronograma; pela ficha liga RF01 e RF02 (e põe a Bia como
 *      responsável, para o passo 6); salva, reabre e confere
 *   3. no Cronograma a linha da tarefa mostra "RF01–02"; a semana de 25/12 tem a marca de feriado (cr-fer).
 *      Como os dados fictícios já cadastram o Natal, o automático se prova também pelo Carnaval de 2027
 *      (móvel, 08 e 09/02), que não tem cadastro
 *   4. em Requisitos, "Excluir RF01" está desabilitado (ligado à tarefa); RN01 se exclui
 *   5. PDF Detalhado (window.print trocado): "Requisitos do projeto", "RF01", "Login com e-mail", sem "·";
 *      a Visão geral também termina com "Requisitos do projeto"
 *   6. troca de conta na mesma aba (Gabi -> Bia): Requisitos sem "Novo requisito" nem editar/excluir;
 *      Cronograma sem "Nova fase" e sem linha rápida; na ficha Fase e Requisitos desabilitados, o aviso
 *      aparece e o Fim fica habilitado se a API diz que ela edita a tarefa
 *   6b. (33c) ainda como Bia: botão "PDF" da aba Requisitos (o projeto ganha um cliente pela API): "Requisitos do
 *      projeto", nome do projeto, cliente com empresa e sem telefone/e-mail, RF01 e o texto, sem a tarefa, sem
 *      nomes da equipe, sem "·"; o afterprint tira o portal
 *   7. presidente: Configurações → "Pausas e feriados" mostra "Feriados nacionais de" e "Natal"
 *   8. celular (375 px), tema escuro: visão Requisitos sem rolagem lateral da página
 *
 * Pré-requisitos: dados fictícios (npm run dados:ficticios no backend) e Playwright à parte:
 *   NODE_PATH=<pasta>/node_modules API_URL=http://localhost:5002 APP_URL=http://localhost:4173 node e2e/requisitos-33b.mjs
 * Ao final apaga o projeto criado (pela API): pode rodar de novo.
 */
import { createRequire } from 'node:module'
import { execSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { parabensJaVisto } from './parabens.mjs'

const APP = (process.env.APP_URL || 'http://localhost:5173').replace(/\/$/, '')
const API = (process.env.API_URL || 'http://localhost:5001').replace(/\/$/, '')
const PRINTS = new URL('./prints/', import.meta.url).pathname
const SENHA = 'Konvex@123'
const PRESIDENTE = [process.env.ADMIN_EMAIL || 'dev@konvexjr.com.br', process.env.ADMIN_PASSWORD || 'konvex-dev']
const GABI = ['gabi@dev.konvex', SENHA]
const BIA = ['bia@dev.konvex', SENHA]
const PROJETO = 'Requisitos Pet Feliz (e2e)'
const TAREFA = `E2E 33b ${Date.now()} Tela de login`
const NATAL = '2026-12-25'
/** Carnaval de 2027 (Páscoa em 28/03): feriado móvel que nenhum cadastro cobre. */
const CARNAVAL = '2027-02-09'

const DIA = 864e5
const iso = ms => new Date(ms).toISOString().slice(0, 10)
const HOJE = iso(Date.now())
const mais = n => iso(Date.parse(`${HOJE}T12:00:00Z`) + n * DIA)
/** Campo de data da tela (33a) é texto dd/mm/aaaa. */
const br = d => d.slice(0, 10).split('-').reverse().join('/')
const curta = d => `${d.slice(8, 10)}/${d.slice(5, 7)}`
/** Segunda-feira da semana de `d` (AAAA-MM-DD). */
const segunda = d => {
  const t = Date.parse(`${d}T12:00:00Z`)
  const dow = new Date(t).getUTCDay()
  return iso(t - ((dow + 6) % 7) * DIA)
}
/** Fim do projeto: depois do Carnaval de 2027 e pelo menos 60 dias à frente. */
const FIM = [mais(60), '2027-03-31'].sort().pop()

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
  if (!r.ok) throw new Error(`${metodo} ${caminho} -> ${r.status} ${texto}`)
  return texto ? JSON.parse(texto) : null
}
const entrarApi = async (email, senha) => (await api('POST', '/auth/login', { email, senha }, null)).token
let codigo
const requisitosApi = () => api('GET', `/projetos/${codigo}/requisitos`)
const tarefaApi = async (token = tokenPres) =>
  (await api('GET', `/tarefas?codigoProjeto=${codigo}&arquivadas=incluir`, null, token)).find(t => t.titulo === TAREFA)
const rotuloReq = r => `${r.tipo}${String(r.numero).padStart(2, '0')}`

// ---------- passos ----------
let paginaAtual
let falhou = false
const passo = async (nome, fn) => {
  if (falhou) return console.log(`PULADO ${nome}`)
  try {
    await fn()
    console.log(`ok     ${nome}`)
  } catch (e) {
    falhou = true
    await paginaAtual?.screenshot({ path: `${PRINTS}requisitos-33b-falha.png` }).catch(() => {})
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
async function trocar(page, [email, senha]) {
  await page.click('[aria-label="Sair"]')
  await page.click('.swal2-confirm')
  await page.waitForSelector('input[type=email]', { timeout: 15000 })
  await page.fill('input[type=email]', email)
  await page.fill('input[type=password]', senha)
  await page.press('input[type=password]', 'Enter')
  await page.waitForSelector('[aria-label="Sair"]', { state: 'attached', timeout: 15000 })
}
const janela = page => page.locator('.modal.d-block form')
const campo = (dlg, rotulo) =>
  dlg
    .locator('label')
    .filter({ hasText: new RegExp(`^${rotulo}`) })
    .locator('select, input, textarea')
    .first()
async function abrirProjetos(page) {
  await page.locator('#menu a[aria-label="Projetos"]').click()
  await page.getByRole('heading', { name: 'Projetos' }).first().waitFor({ timeout: 15000 })
  const grupo = page.getByLabel('Grupo de projetos')
  if (await grupo.count()) await grupo.selectOption('')
}
async function abrirVisao(page, visao) {
  await page.goto(`${APP}/#/projetos/${codigo}?visao=${visao}`)
  await page.getByRole('heading', { name: PROJETO }).first().waitFor({ timeout: 15000 })
  // Já na tela do projeto, mudar só o `?visao=` não remonta a tela (a visão é lida ao montar): usa o botão.
  const sel = visao === 'cronograma' ? '.crono .cr-tab' : '.req'
  await page.waitForSelector(sel, { timeout: 3000 }).catch(async () => {
    await page.getByRole('button', { name: visao === 'cronograma' ? 'Cronograma' : 'Requisitos', exact: true }).click()
    await page.waitForSelector(sel, { timeout: 15000 })
  })
}
const linhaTarefa = page => page.locator('button.cr-tit', { hasText: TAREFA })
const modal = page => page.locator('.modal-dialog')
async function abrirFicha(page) {
  await linhaTarefa(page).click()
  await modal(page).waitFor({ timeout: 10000 })
  await page.getByLabel('Título da tarefa').waitFor({ timeout: 10000 })
}
async function fecharFicha(page) {
  if (!(await modal(page).count())) return
  await page.keyboard.press('Escape')
  await modal(page)
    .waitFor({ state: 'detached', timeout: 5000 })
    .catch(() => {})
}
const multiDe = (page, rotulo) =>
  modal(page).locator(`xpath=.//fieldset[div[contains(@class,"form-label") and normalize-space()="${rotulo}"]]//div[contains(@class,"ms")]`)
async function escolherNoMulti(page, rotulo, nome) {
  const ms = multiDe(page, rotulo).first()
  await ms.locator('.mc > input').click()
  await ms.locator('.mp .mo', { hasText: nome }).first().click()
}
const codigosNaTela = page => page.locator('.req-cod').allInnerTexts()
const textoPortal = page => page.locator('.impressao-raiz').evaluate(e => e.innerText || e.textContent)

async function novoRequisito(page, tipo, texto) {
  await page.getByRole('button', { name: 'Novo requisito' }).click()
  const dlg = janela(page)
  await campo(dlg, 'Tipo').selectOption(tipo)
  await campo(dlg, 'Texto').fill(texto)
  await dlg.getByRole('button', { name: 'Salvar' }).click()
  await dlg.waitFor({ state: 'detached', timeout: 15000 })
}

async function limpar() {
  const projetos = await api('GET', '/projetos?busca=requisitos')
  for (const p of projetos.filter(x => x.nome === PROJETO)) await api('DELETE', `/projetos/${p.codigo}`).catch(() => {})
}

// ---------- principal ----------
const { chromium } = carregarPlaywright()
mkdirSync(PRINTS, { recursive: true })
tokenPres = await entrarApi(...PRESIDENTE)
await limpar()
const usuarios = await api('GET', '/usuarios')
const pessoa = email => usuarios.find(u => u.email === email)
const [gabi, bia] = [GABI[0], BIA[0]].map(pessoa)
if (!gabi || !bia) throw new Error('Rode antes: npm run dados:ficticios (no backend)')

parabensJaVisto() // a tela de parabéns (34a) cobriria os cliques: todos como quem já viu hoje
const browser = await chromium.launch()
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 950 } })
  // O PDF sai pela impressão do navegador: troca o window.print para não abrir a janela (vale a cada carga).
  await ctx.addInitScript(() => {
    window.__impressoes = 0
    window.print = () => {
      window.__impressoes++
    }
  })
  const page = (paginaAtual = await ctx.newPage())

  await passo('1. Gabi cria o projeto e, em Requisitos, RF01 e RF02 colando com ";" e um RN', async () => {
    await entrar(page, ...GABI)
    await abrirProjetos(page)
    await page.getByRole('button', { name: 'Novo projeto' }).click()
    const dlg = janela(page)
    await campo(dlg, 'Nome').fill(PROJETO)
    await campo(dlg, 'Classe').selectOption({ label: 'CRM' })
    await campo(dlg, 'Descrição').fill('Projeto do e2e da 33b.')
    await campo(dlg, 'Início').fill(br(mais(-14)))
    await campo(dlg, 'Fim').fill(br(FIM))
    await campo(dlg, 'Área').selectOption({ label: 'Projetos' })
    await campo(dlg, 'Líder').selectOption({ label: gabi.nome })
    await dlg.getByRole('button', { name: 'Salvar' }).click()
    await dlg.waitFor({ state: 'detached', timeout: 15000 })
    await page.waitForURL(/visao=cronograma/, { timeout: 15000 })
    codigo = page.url().match(/projetos\/([^?/]+)/)[1]
    await api('POST', `/projetos/${codigo}/membros`, { codigoUsuario: bia.codigo })
    // Pela tela: botão "Requisitos" ao lado de Kanban e Cronograma.
    await page.waitForSelector('.crono .cr-tab', { timeout: 15000 })
    await page.getByRole('button', { name: 'Requisitos', exact: true }).click()
    await page.waitForSelector('.req', { timeout: 15000 })
    await novoRequisito(page, 'RF', 'Login com e-mail; Cadastro de pets; ')
    await page.locator('.req-cod', { hasText: 'RF02' }).waitFor({ timeout: 15000 })
    exigir((await codigosNaTela(page)).join('|') === 'RF01|RF02', `na tela: ${await codigosNaTela(page)}`)
    let lista = await requisitosApi()
    exigir(lista.length === 2, `API com ${lista.length} requisitos: ${JSON.stringify(lista)}`)
    exigir(
      lista.map(r => `${rotuloReq(r)}=${r.texto}`).join('|') === 'RF01=Login com e-mail|RF02=Cadastro de pets',
      `API: ${JSON.stringify(lista.map(r => [rotuloReq(r), r.texto]))}`,
    )
    await novoRequisito(page, 'RN', 'Todo pet tem um tutor')
    await page.locator('.req-cod', { hasText: 'RN01' }).waitFor({ timeout: 15000 })
    lista = await requisitosApi()
    exigir(
      lista.some(r => rotuloReq(r) === 'RN01' && r.texto === 'Todo pet tem um tutor'),
      'API sem o RN01',
    )
    exigir((await page.locator('#req-RN').count()) === 1, 'sem a seção Regra de negócio')
    await page.screenshot({ path: `${PRINTS}requisitos-33b-1.png` })
  })

  await passo('2. tarefa pela linha rápida; pela ficha liga RF01 e RF02; reabre e confere', async () => {
    await page.getByRole('button', { name: 'Cronograma', exact: true }).click()
    await page.waitForSelector('.crono .cr-tab', { timeout: 15000 })
    const linha = page.locator('tr.cr-rapida').filter({ has: page.locator('form[aria-label="Nova tarefa em Sem fase"]') })
    await page.locator('tr.cr-rapida').first().getByRole('button', { name: 'Adicionar tarefa' }).click()
    await linha.waitFor({ timeout: 5000 })
    await linha.getByLabel('Início da nova tarefa', { exact: true }).fill(br(mais(0)))
    await linha.getByLabel('Prazo da nova tarefa', { exact: true }).fill(br(mais(10)))
    const tit = linha.getByLabel('Título da nova tarefa', { exact: true })
    await tit.fill(TAREFA)
    await tit.press('Enter')
    await linhaTarefa(page).waitFor({ timeout: 15000 })
    exigir(await tarefaApi(), 'API sem a tarefa')
    await abrirFicha(page)
    await escolherNoMulti(page, 'Requisitos', 'RF01')
    await escolherNoMulti(page, 'Requisitos', 'RF02')
    await escolherNoMulti(page, 'Responsáveis', bia.nome)
    await modal(page).getByRole('button', { name: 'Salvar alterações' }).click()
    await modal(page)
      .waitFor({ state: 'detached', timeout: 10000 })
      .catch(() => {})
    await fecharFicha(page)
    const lista = await requisitosApi()
    const cod = r => String(lista.find(x => rotuloReq(x) === r)?.codigo)
    const t = await tarefaApi()
    const ligados = (t.requisitos || []).map(String).sort()
    exigir(ligados.join() === [cod('RF01'), cod('RF02')].sort().join(), `requisitos na API: ${JSON.stringify(t.requisitos)}`)
    exigir(
      (t.responsaveis || []).some(r => String(r.codigo ?? r) === String(bia.codigo)),
      `Bia não ficou responsável: ${JSON.stringify(t.responsaveis)}`,
    )
    // Reabre (recarregando) e confere na ficha.
    await abrirVisao(page, 'cronograma')
    await abrirFicha(page)
    const chips = await multiDe(page, 'Requisitos').first().locator('.mc').innerText()
    exigir(chips.includes('RF01') && chips.includes('RF02'), `ficha sem os requisitos: ${chips}`)
    exigir(!chips.includes('RN01'), `ficha com RN01: ${chips}`)
    await fecharFicha(page)
  })

  await passo('3. Cronograma: "RF01–02" na linha; semanas de 25/12 e do Carnaval com feriado (cr-fer)', async () => {
    const req = await page
      .locator('tr')
      .filter({ has: linhaTarefa(page) })
      .locator('td.cr-req')
      .innerText()
    exigir(req.trim() === 'RF01–02', `coluna Requisitos: "${req}"`)
    const cadastradas = await api('GET', '/pausas')
    const cadastrado = d => cadastradas.some(p => p.inicio.slice(0, 10) <= d && p.fim.slice(0, 10) >= d)
    if (cadastrado(NATAL)) console.log('       25/12 já está cadastrado nos dados de dev: o automático se prova pelo Carnaval')
    exigir(!cadastrado(CARNAVAL), 'há cadastro no Carnaval de 2027: o teste não prova o automático')
    for (const [d, nome] of [
      [NATAL, 'Natal'],
      [CARNAVAL, 'Carnaval'],
    ]) {
      const th = page.locator('th.cr-sem-th', { hasText: curta(segunda(d)) }).first()
      exigir(await th.count(), `sem a semana de ${segunda(d)} na grade`)
      const classe = await th.getAttribute('class')
      exigir(classe.includes('cr-fer'), `semana de ${segunda(d)} sem cr-fer (classe: ${classe})`)
      const titulo = (await th.getAttribute('title')) || ''
      exigir(titulo.includes(nome), `title da semana de ${segunda(d)} sem "${nome}": ${titulo}`)
    }
    await page.locator('.cr-grade').scrollIntoViewIfNeeded()
    await page.screenshot({ path: `${PRINTS}requisitos-33b-3.png` })
  })

  await passo('4. Requisitos: "Excluir RF01" desabilitado; RN01 se exclui', async () => {
    await page.getByRole('button', { name: 'Requisitos', exact: true }).click()
    await page.waitForSelector('.req', { timeout: 15000 })
    const rf01 = page.getByRole('button', { name: 'Excluir RF01', exact: true })
    await rf01.waitFor({ timeout: 10000 })
    // A memória da aba pode mostrar por um instante a lista de tarefas sem as arquivadas (outra chave), já velha;
    // a releitura chega logo em seguida.
    await page
      .waitForFunction(() => document.querySelector('[aria-label="Excluir RF01"]')?.disabled, null, { timeout: 8000 })
      .catch(() => {})
    exigir(await rf01.isDisabled(), '"Excluir RF01" habilitado com a tarefa ligada')
    exigir((await page.locator('.req-item', { hasText: 'RF01' }).locator('.req-n').innerText()) === '1 tarefa', 'RF01 sem "1 tarefa"')
    await page.getByRole('button', { name: 'Excluir RN01', exact: true }).click()
    await page.click('.swal2-confirm')
    await page.locator('.req-cod', { hasText: 'RN01' }).waitFor({ state: 'detached', timeout: 15000 })
    exigir(!(await requisitosApi()).some(r => r.tipo === 'RN'), 'API ainda com o RN01')
    exigir((await page.locator('#req-RN').count()) === 0, 'seção Regra de negócio continua vazia na tela')
  })

  await passo('5. PDF Detalhado e Visão geral com "Requisitos do projeto"', async () => {
    await page.getByRole('button', { name: 'Cronograma', exact: true }).click()
    await page.waitForSelector('.crono .cr-tab', { timeout: 15000 })
    const gerar = async versao => {
      const antes = await page.evaluate(() => window.__impressoes)
      await page.getByRole('button', { name: 'PDF' }).click()
      await page.getByRole('menuitem', { name: new RegExp(`^${versao}`) }).click()
      await page.locator('.impressao-raiz').waitFor({ state: 'attached', timeout: 10000 })
      await page.waitForFunction(n => window.__impressoes > n, antes, { timeout: 10000 })
      const texto = await textoPortal(page)
      exigir(texto.includes(PROJETO), `${versao}: sem o nome do projeto`)
      exigir(texto.includes('Requisitos do projeto'), `${versao}: sem "Requisitos do projeto"`)
      exigir(texto.includes('RF01') && texto.includes('Login com e-mail'), `${versao}: sem RF01 e o texto`)
      exigir(!texto.includes('RN01'), `${versao}: com o RN01 excluído`)
      exigir(!texto.includes('·'), `${versao}: tem "·"`)
      // A seção dos requisitos fecha o documento.
      exigir(texto.lastIndexOf('Requisitos do projeto') > texto.lastIndexOf(TAREFA), `${versao}: "Requisitos do projeto" não está no fim`)
      await page.evaluate(() => dispatchEvent(new Event('afterprint')))
      await page.locator('.impressao-raiz').waitFor({ state: 'detached', timeout: 5000 })
      return texto
    }
    const detalhado = await gerar('Detalhado')
    exigir(detalhado.includes('RF01–02'), 'Detalhado sem a coluna Requisitos da tarefa ("RF01–02")')
    await gerar('Visão geral')
  })

  await passo('6. Bia (mesma aba): sem criar requisitos, sem fase/linha rápida; ficha com campos do líder travados', async () => {
    await trocar(page, BIA)
    await abrirVisao(page, 'requisitos')
    await page.locator('.req-cod', { hasText: 'RF01' }).waitFor({ timeout: 15000 })
    exigir(!(await page.getByRole('button', { name: 'Novo requisito' }).count()), 'Bia vê "Novo requisito"')
    exigir(!(await page.locator('[aria-label^="Excluir RF"], [aria-label^="Editar RF"]').count()), 'Bia vê editar/excluir')
    await page.getByRole('button', { name: 'Cronograma', exact: true }).click()
    await page.waitForSelector('.crono .cr-tab', { timeout: 15000 })
    await linhaTarefa(page).waitFor({ timeout: 15000 })
    exigir(!(await page.getByRole('button', { name: 'Nova fase' }).count()), 'Bia vê "Nova fase"')
    exigir(!(await page.locator('tr.cr-rapida').count()), 'Bia vê a linha rápida')
    exigir(!(await page.getByRole('button', { name: 'Adicionar tarefa' }).count()), 'Bia vê "Adicionar tarefa"')
    const tokenBia = await entrarApi(...BIA)
    const podeEditar = Boolean((await tarefaApi(tokenBia))?.pode?.editar)
    console.log(`       API: Bia edita a tarefa = ${podeEditar}`)
    await abrirFicha(page)
    const m = modal(page)
    const fase = m.locator('label').filter({ hasText: /^Fase/ }).locator('select')
    exigir(await fase.isDisabled(), 'Fase habilitada para a Bia')
    const horas = m
      .locator('label')
      .filter({ hasText: /^Horas estimadas/ })
      .locator('input')
    exigir(await horas.isDisabled(), 'Horas estimadas habilitadas para a Bia')
    const req = multiDe(page, 'Requisitos').first()
    exigir(await req.count(), 'ficha da Bia sem o campo Requisitos')
    exigir(await req.locator('.mc > input').isDisabled(), 'Requisitos habilitado para a Bia')
    const chips = await req.locator('.mc').innerText()
    exigir(chips.includes('RF01') && chips.includes('RF02'), `ficha da Bia sem os requisitos: ${chips}`)
    await m
      .getByText('Fase, pronto quando, horas, dependências e requisitos são do líder do projeto e da gestão.')
      .waitFor({ timeout: 5000 })
    const fim = m.getByLabel('Fim', { exact: true })
    const fimHabilitado = !(await fim.isDisabled())
    exigir(fimHabilitado === podeEditar, `Fim habilitado = ${fimHabilitado}, API pode.editar = ${podeEditar}`)
    await page.screenshot({ path: `${PRINTS}requisitos-33b-6.png` })
    await fecharFicha(page)
  })

  await passo('6b. (33c) Bia gera o PDF dos requisitos: sem tarefa, sem nomes, sem contato do cliente', async () => {
    const atual = await api('GET', `/projetos/${codigo}`)
    await api('PUT', `/projetos/${codigo}`, {
      nome: atual.nome,
      descricao: atual.descricao,
      dataInicio: atual.dataInicio,
      dataFim: atual.dataFim,
      clientes: [{ nome: 'Ana Tutora', empresa: 'Pet Feliz Ltda', telefone: '11987654321', email: 'ana@petfeliz.example' }],
    })
    await abrirVisao(page, 'requisitos')
    await page.locator('.req-cod', { hasText: 'RF01' }).waitFor({ timeout: 15000 })
    const antes = await page.evaluate(() => window.__impressoes)
    await page.getByRole('button', { name: 'PDF', exact: true }).click()
    await page.locator('.impressao-raiz.imp-req').waitFor({ state: 'attached', timeout: 10000 })
    await page.waitForFunction(n => window.__impressoes > n, antes, { timeout: 10000 })
    const texto = await textoPortal(page)
    exigir(texto.includes('Requisitos do projeto'), 'PDF sem "Requisitos do projeto"')
    exigir(texto.includes(PROJETO), 'PDF sem o nome do projeto')
    exigir(texto.includes('Ana Tutora (Pet Feliz Ltda)'), 'PDF sem cliente e empresa')
    exigir(!texto.includes('98765') && !texto.includes('petfeliz.example'), 'PDF com contato do cliente')
    exigir(texto.includes('Gerado em'), 'PDF sem a data de geração')
    exigir(texto.includes('Funcional (RF)') && texto.includes('RF01') && texto.includes('Login com e-mail'), 'PDF sem RF01')
    exigir(texto.includes('RF02') && texto.includes('Cadastro de pets'), 'PDF sem RF02')
    exigir(!texto.includes('RN01'), 'PDF com o RN01 excluído')
    exigir(!texto.includes(TAREFA) && !texto.includes('Tela de login'), 'PDF com a tarefa')
    for (const nome of [gabi.nome, bia.nome]) exigir(!texto.includes(nome.split(' ')[0]), `PDF com nome da equipe (${nome})`)
    exigir(!texto.includes('·'), 'PDF tem "·"')
    // Visual: o mesmo portal em PDF (A4 retrato) para conferir à mão.
    await page.emulateMedia({ media: 'print' })
    await page.pdf({ path: `${PRINTS}requisitos-33c.pdf`, printBackground: true, preferCSSPageSize: true })
    await page.emulateMedia({ media: 'screen' })
    await page.evaluate(() => dispatchEvent(new Event('afterprint')))
    await page.locator('.impressao-raiz').waitFor({ state: 'detached', timeout: 5000 })
  })

  await passo('7. presidente: Configurações → "Pausas e feriados" com os feriados nacionais', async () => {
    await trocar(page, PRESIDENTE)
    await page.click('[aria-label="Configurações"]')
    await page.getByRole('button', { name: 'Pausas e feriados', exact: true }).click()
    await page.getByRole('heading', { name: /Feriados nacionais de \d{4}/ }).waitFor({ timeout: 15000 })
    await page.getByRole('cell', { name: 'Natal', exact: true }).first().waitFor({ timeout: 10000 })
    await page.locator('#feriados-nacionais').scrollIntoViewIfNeeded()
    await page.screenshot({ path: `${PRINTS}requisitos-33b-7.png` })
  })

  await passo('8. celular (375 px), escuro: Requisitos sem rolagem lateral da página', async () => {
    const cel = await browser.newContext({ viewport: { width: 375, height: 800 }, colorScheme: 'dark' })
    const p2 = (paginaAtual = await cel.newPage())
    await entrar(p2, ...GABI)
    await abrirVisao(p2, 'requisitos')
    await p2.locator('.req-cod', { hasText: 'RF02' }).waitFor({ timeout: 15000 })
    await p2.waitForTimeout(600)
    const larg = await p2.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth])
    exigir(larg[0] <= larg[1], `rolagem lateral da página: scrollWidth ${larg[0]} > clientWidth ${larg[1]}`)
    await p2.screenshot({ path: `${PRINTS}requisitos-33b-375.png`, fullPage: true })
    await cel.close()
    paginaAtual = page
  })
} finally {
  await browser.close()
  await limpar().catch(e => console.log('limpeza:', e.message))
}
process.exit(falhou ? 1 : 0)
