#!/usr/bin/env node
/**
 * Cronograma do projeto (sessão 33a), ponta a ponta pela tela (a API só prepara, confere e limpa).
 *
 *   1. Gabi (gerente de projetos) cria pela tela um projeto de cliente (classe, área Projetos, ela como líder)
 *      e cai direto no Cronograma (?visao=cronograma)
 *   2. cria as fases "Preparação" e "Entrega" (Nova fase)
 *   3. lança 3 tarefas pela linha rápida; o foco volta ao título depois de cada uma
 *   4. abre a 3ª tarefa, liga duas dependências e põe horas estimadas; salva, reabre e confere;
 *      põe a Bia como responsável da 1ª
 *   5. Bia (assessora, responsável) conclui a 1ª: vai para Em análise; Gabi (ou a presidente) aprova pela ficha
 *   6. presidente gera o PDF Visão geral e o Detalhado (window.print trocado): nome do projeto e fases, sem "·",
 *      sem telefone/e-mail do cliente, Detalhado sem nomes da equipe; o afterprint tira o portal
 *   7. presidente cadastra uma pausa em Configurações → "Pausas e feriados" cobrindo uma semana do projeto;
 *      no cronograma a semana fica cinza (cr-pau)
 *   8. troca de conta na mesma aba (presidente -> Gabi abre o cronograma -> Caio): Caio, fora da equipe,
 *      vê só o cartão do projeto pela URL
 *   9. Caio não vê fases nem tarefas de Gabi em nenhuma tela (memória da aba)
 *  10. celular (375 px), tema escuro: cronograma sem rolagem lateral da página; coluna Tarefa visível
 *  11. Gabi: aba Equipe → ⋯ da Bia → "Editar datas", entrada numa data passada; a coluna Entrada mostra a data
 *
 * A API prepara: Bia na equipe e um cliente com telefone e e-mail (Gabi não tem clientes.ver).
 * Pré-requisitos: dados fictícios (npm run dados:ficticios no backend) e Playwright à parte:
 *   NODE_PATH=<pasta>/node_modules API_URL=http://localhost:5002 APP_URL=http://localhost:4173 node e2e/cronograma-33a.mjs
 * Ao final apaga o projeto e a pausa criados (pela API): pode rodar de novo.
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
const CAIO = ['caio@dev.konvex', SENHA]
const PROJETO = 'Cronograma Aurora (e2e)'
const PAUSA = 'Semana livre (e2e 33a)'
const MARCA = `E2E 33a ${Date.now()}`
const titulo = n => `${MARCA} ${n}`
const FASES = ['Preparação', 'Entrega']
const TELEFONE = '34988887777'
const EMAIL_CLIENTE = 'contato@aurora-e2e.com'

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
const domingo = seg => iso(Date.parse(`${seg}T12:00:00Z`) + 6 * DIA)
/** Semana da pausa do passo 7: a primeira, de 1 a 8 semanas à frente, sem pausa nem feriado já cadastrado. */
let SEG_PAUSA, DOM_PAUSA
const ENTRADA_PASSADA = mais(-7)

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
const tarefasApi = async (token = tokenPres) => api('GET', `/tarefas?codigoProjeto=${codigo}&arquivadas=incluir`, null, token)
const tarefaApi = async (n, token) => (await tarefasApi(token)).find(t => t.titulo === titulo(n))
async function esperarApi(n, cond, msg) {
  const fim = Date.now() + 8000
  let t = await tarefaApi(n)
  while (!cond(t) && Date.now() < fim) {
    await new Promise(r => setTimeout(r, 300))
    t = await tarefaApi(n)
  }
  if (!cond(t)) throw new Error(`${msg} (API: ${JSON.stringify(t && { status: t.status, coluna: t.coluna?.nome })})`)
  return t
}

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
    await paginaAtual?.screenshot({ path: `${PRINTS}cronograma-33a-falha.png` }).catch(() => {})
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
async function abrirCronograma(page) {
  await page.goto(`${APP}/#/projetos/${codigo}?visao=cronograma`)
  await page.getByRole('heading', { name: PROJETO }).first().waitFor({ timeout: 15000 })
  if (!(await page.locator('.crono').count())) {
    const b = page.getByRole('button', { name: 'Cronograma', exact: true })
    if (await b.count()) await b.click()
  }
  await page.waitForSelector('.crono .cr-tab', { timeout: 15000 })
}
const linhaTarefa = (page, n) => page.locator('button.cr-tit', { hasText: titulo(n) })
const modal = page => page.locator('.modal-dialog')
async function abrirFicha(page, n) {
  await linhaTarefa(page, n).click()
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
const textoPortal = page => page.locator('.impressao-raiz').evaluate(e => e.innerText || e.textContent)

async function limpar() {
  const projetos = await api('GET', '/projetos?busca=cronograma')
  for (const p of projetos.filter(x => x.nome === PROJETO)) await api('DELETE', `/projetos/${p.codigo}`).catch(() => {})
  const pausas = await api('GET', '/pausas')
  if (pausas.some(p => p.nome === PAUSA))
    await api('PUT', '/config/pausas', {
      pausas: pausas
        .filter(p => p.nome !== PAUSA)
        .map(p => ({ codigo: p.codigo, nome: p.nome, tipo: p.tipo, inicio: p.inicio.slice(0, 10), fim: p.fim.slice(0, 10) })),
    })
}

// ---------- principal ----------
const { chromium } = carregarPlaywright()
mkdirSync(PRINTS, { recursive: true })
tokenPres = await entrarApi(...PRESIDENTE)
await limpar()
const usuarios = await api('GET', '/usuarios')
const pessoa = email => usuarios.find(u => u.email === email)
const [gabi, bia, caio] = [GABI[0], BIA[0], CAIO[0]].map(pessoa)
if (!gabi || !bia || !caio) throw new Error('Rode antes: npm run dados:ficticios (no backend)')
{
  const existentes = await api('GET', '/pausas')
  for (let i = 1; i <= 8 && !SEG_PAUSA; i++) {
    const seg = segunda(mais(7 * i))
    if (!existentes.some(p => p.inicio.slice(0, 10) <= domingo(seg) && p.fim.slice(0, 10) >= seg)) SEG_PAUSA = seg
  }
  if (!SEG_PAUSA) throw new Error('Sem semana livre de pausas nas próximas 8 semanas')
  DOM_PAUSA = domingo(SEG_PAUSA)
}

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

  await passo('1. Gabi cria o projeto de cliente pela tela e cai direto no Cronograma', async () => {
    await entrar(page, ...GABI)
    await abrirProjetos(page)
    await page.getByRole('button', { name: 'Novo projeto' }).click()
    const dlg = janela(page)
    await campo(dlg, 'Nome').fill(PROJETO)
    await campo(dlg, 'Classe').selectOption({ label: 'CRM' })
    await campo(dlg, 'Descrição').fill('Projeto do e2e da 33a.')
    await campo(dlg, 'Início').fill(br(mais(-14)))
    await campo(dlg, 'Fim').fill(br(mais(60)))
    await campo(dlg, 'Área').selectOption({ label: 'Projetos' })
    await campo(dlg, 'Líder').selectOption({ label: gabi.nome })
    await dlg.getByRole('button', { name: 'Salvar' }).click()
    await dlg.waitFor({ state: 'detached', timeout: 15000 })
    await page.waitForURL(/visao=cronograma/, { timeout: 15000 })
    await page.waitForSelector('.crono .cr-tab', { timeout: 15000 })
    codigo = page.url().match(/projetos\/([^?/]+)/)[1]
    const criado = await api('GET', `/projetos/${codigo}`)
    exigir(criado.nome === PROJETO && criado.classe?.codigo === 'crm', `API: ${JSON.stringify(criado.classe)}`)
    exigir(criado.lider?.codigo === gabi.codigo, `líder na API: ${JSON.stringify(criado.lider)}`)
    // Preparação pela API: Bia na equipe e um cliente com contato (Gabi não tem clientes.ver).
    await api('POST', `/projetos/${codigo}/membros`, { codigoUsuario: bia.codigo })
    await api('PUT', `/projetos/${codigo}`, {
      nome: criado.nome,
      descricao: criado.descricao,
      dataInicio: criado.dataInicio,
      dataFim: criado.dataFim,
      status: criado.status,
      clientes: [{ nome: 'Ana Aurora', empresa: 'Aurora Doces', telefone: TELEFONE, email: EMAIL_CLIENTE }],
    })
    await page.screenshot({ path: `${PRINTS}cronograma-33a-1.png` })
  })

  await passo('2. cria as fases "Preparação" e "Entrega"', async () => {
    await page.reload()
    await page.waitForSelector('.crono .cr-tab', { timeout: 15000 })
    for (const nome of FASES) {
      await page.getByRole('button', { name: 'Nova fase' }).click()
      const dlg = janela(page)
      await campo(dlg, 'Nome').fill(nome)
      await dlg.getByRole('button', { name: 'Salvar' }).click()
      await dlg.waitFor({ state: 'detached', timeout: 15000 })
      await page.locator('.cr-fase-nome', { hasText: nome }).waitFor({ timeout: 15000 })
    }
    const fases = await api('GET', `/projetos/${codigo}/fases`)
    exigir(fases.map(f => f.nome).join('|') === FASES.join('|'), `fases na API: ${JSON.stringify(fases.map(f => f.nome))}`)
  })

  await passo('3. lança 3 tarefas pela linha rápida; o foco volta ao título', async () => {
    const lancar = async (fase, n, inicio, fim) => {
      const linha = page.locator('tr.cr-rapida').filter({ has: page.locator(`form[aria-label="Nova tarefa em ${fase}"]`) })
      if (!(await linha.count())) {
        // A linha rápida da fase é a que vem logo depois das tarefas dela: abre a de índice igual ao da fase.
        await page.locator('tr.cr-rapida').nth(FASES.indexOf(fase)).getByRole('button', { name: 'Adicionar tarefa' }).click()
        await linha.waitFor({ timeout: 5000 })
      }
      await linha.getByLabel('Início da nova tarefa', { exact: true }).fill(br(inicio))
      await linha.getByLabel('Prazo da nova tarefa', { exact: true }).fill(br(fim))
      const tit = linha.getByLabel('Título da nova tarefa', { exact: true })
      await tit.fill(titulo(n))
      await tit.press('Enter')
      await linhaTarefa(page, n).waitFor({ timeout: 15000 })
      await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Título da nova tarefa', null, {
        timeout: 5000,
      })
      exigir((await linha.getByLabel('Título da nova tarefa', { exact: true }).inputValue()) === '', 'título não foi limpo')
    }
    await lancar('Preparação', 'T1', mais(0), mais(6))
    await lancar('Preparação', 'T2', mais(7), mais(13))
    await lancar('Entrega', 'T3', mais(14), mais(27))
    const lista = await tarefasApi()
    const fases = await api('GET', `/projetos/${codigo}/fases`)
    const fasePor = nome => fases.find(f => f.nome === nome)?.codigo
    for (const [n, f] of [
      ['T1', 'Preparação'],
      ['T2', 'Preparação'],
      ['T3', 'Entrega'],
    ]) {
      const t = lista.find(x => x.titulo === titulo(n))
      exigir(t, `API sem a tarefa ${n}`)
      exigir(String(t.codigoFase) === String(fasePor(f)), `${n} na fase errada: ${t.codigoFase}`)
    }
    await page.screenshot({ path: `${PRINTS}cronograma-33a-3.png` })
  })

  await passo('4. liga duas dependências e horas estimadas na 3ª; reabre e confere; Bia responsável da 1ª', async () => {
    await abrirFicha(page, 'T3')
    await escolherNoMulti(page, 'Depende de', titulo('T1'))
    await escolherNoMulti(page, 'Depende de', titulo('T2'))
    const horas = modal(page)
      .locator('label')
      .filter({ hasText: /^Horas estimadas/ })
      .locator('input')
    await horas.click()
    await horas.fill('6')
    await modal(page).getByRole('button', { name: 'Salvar alterações' }).click()
    await modal(page)
      .waitFor({ state: 'detached', timeout: 10000 })
      .catch(() => {})
    await fecharFicha(page)
    const [t1, t2] = [await tarefaApi('T1'), await tarefaApi('T2')]
    const t3 = await tarefaApi('T3')
    exigir(Number(t3.horasEstimadas) === 6, `horas na API: ${t3.horasEstimadas}`)
    const deps = (t3.dependeDe || []).map(String).sort()
    exigir(deps.join() === [t1.codigo, t2.codigo].map(String).sort().join(), `dependências na API: ${JSON.stringify(t3.dependeDe)}`)
    // Reabre (recarregando) e confere na ficha e na grade.
    await abrirCronograma(page)
    const linha = page.locator('tr').filter({ has: linhaTarefa(page, 'T3') })
    const textoLinha = await linha.innerText()
    exigir(/\b1, 2\b/.test(textoLinha) && /\b6\b/.test(textoLinha), `grade sem dependências/horas: ${textoLinha}`)
    await abrirFicha(page, 'T3')
    const chips = await multiDe(page, 'Depende de').first().locator('.mc').innerText()
    exigir(chips.includes(titulo('T1')) && chips.includes(titulo('T2')), `ficha sem as dependências: ${chips}`)
    exigir((await horas.inputValue()) === '6', `ficha com horas ${await horas.inputValue()}`)
    await fecharFicha(page)
    // Bia responsável da 1ª (para o passo 5).
    await abrirFicha(page, 'T1')
    await escolherNoMulti(page, 'Responsáveis', bia.nome)
    await modal(page).getByRole('button', { name: 'Salvar alterações' }).click()
    await modal(page)
      .waitFor({ state: 'detached', timeout: 10000 })
      .catch(() => {})
    await fecharFicha(page)
    const r1 = await tarefaApi('T1')
    exigir(
      (r1.responsaveis || []).some(r => String(r.codigo ?? r) === String(bia.codigo)),
      `Bia não ficou responsável: ${JSON.stringify(r1.responsaveis)}`,
    )
  })

  // Quem aprova a 1ª: Gabi (líder, gerente) se a API disser que ela pode; senão a presidente.
  let aprovador = GABI
  await passo('5. Bia conclui a 1ª (Em análise); quem aprova aprova pela ficha', async () => {
    const tokenGabi = await entrarApi(...GABI)
    const gabiAprova = Boolean((await tarefaApi('T1', tokenGabi))?.pode?.aprovar)
    aprovador = gabiAprova ? GABI : PRESIDENTE
    console.log(`       quem aprova: ${gabiAprova ? 'Gabi' : 'presidente'}`)
    await trocar(page, BIA)
    await abrirCronograma(page)
    await abrirFicha(page, 'T1')
    await modal(page).getByRole('button', { name: 'Concluir' }).click()
    await esperarApi('T1', t => t?.status === 'analise', 'T1 não foi para Em análise')
    await fecharFicha(page)
    await abrirCronograma(page)
    const st = await page
      .locator('tr')
      .filter({ has: linhaTarefa(page, 'T1') })
      .locator('td.cr-st')
      .innerText()
    exigir(st === 'Em análise', `status na grade: ${st}`)
    await trocar(page, aprovador)
    await abrirCronograma(page)
    await abrirFicha(page, 'T1')
    await page.locator('.aprovacao button', { hasText: 'Aprovar' }).click()
    await esperarApi('T1', t => t?.status === 'concluida', 'T1 não foi aprovada')
    await fecharFicha(page)
    await abrirCronograma(page)
    const st2 = await page
      .locator('tr')
      .filter({ has: linhaTarefa(page, 'T1') })
      .locator('td.cr-st')
      .innerText()
    exigir(st2 === 'Concluído', `status na grade depois de aprovar: ${st2}`)
  })

  await passo('6. presidente gera o PDF Visão geral e o Detalhado', async () => {
    if (aprovador !== PRESIDENTE) await trocar(page, PRESIDENTE)
    await abrirCronograma(page)
    const projetoApi = await api('GET', `/projetos/${codigo}`)
    const equipe = [gabi.nome, bia.nome, ...(projetoApi.membros || []).map(m => m.nome || m.usuario?.nome).filter(Boolean)]
    const gerar = async versao => {
      const antes = await page.evaluate(() => window.__impressoes)
      await page.getByRole('button', { name: 'PDF' }).click()
      await page.getByRole('menuitem', { name: new RegExp(`^${versao}`) }).click()
      await page.locator('.impressao-raiz').waitFor({ state: 'attached', timeout: 10000 })
      await page.waitForFunction(n => window.__impressoes > n, antes, { timeout: 10000 })
      const texto = await textoPortal(page)
      exigir(texto.includes(PROJETO), `${versao}: sem o nome do projeto`)
      for (const f of FASES) exigir(texto.includes(f), `${versao}: sem a fase ${f}`)
      exigir(!texto.includes('·'), `${versao}: tem "·"`)
      exigir(!/9\s?8888|88887777/.test(texto), `${versao}: tem o telefone do cliente`)
      exigir(!texto.includes(EMAIL_CLIENTE), `${versao}: tem o e-mail do cliente`)
      exigir(texto.includes('Ana Aurora'), `${versao}: sem o nome do cliente`)
      await page.evaluate(() => dispatchEvent(new Event('afterprint')))
      await page.locator('.impressao-raiz').waitFor({ state: 'detached', timeout: 5000 })
      return texto
    }
    const geral = await gerar('Visão geral')
    const detalhado = await gerar('Detalhado')
    exigir(detalhado.includes(titulo('T3')), 'Detalhado sem as tarefas')
    for (const nome of equipe) exigir(!detalhado.includes(nome), `Detalhado com o nome de ${nome}`)
    exigir(geral !== detalhado, 'as duas versões saíram iguais')
  })

  await passo('7. presidente cadastra uma pausa; a semana fica cinza no cronograma', async () => {
    const th = () => page.locator('th.cr-sem-th', { hasText: curta(SEG_PAUSA) }).first()
    exigir(!(await th().getAttribute('class')).includes('cr-pau'), `semana de ${SEG_PAUSA} já estava em pausa`)
    await page.click('[aria-label="Configurações"]')
    await page.getByRole('button', { name: 'Pausas e feriados', exact: true }).click()
    await page.getByRole('button', { name: 'Nova pausa ou feriado' }).click()
    const dlg = janela(page)
    await campo(dlg, 'Nome').fill(PAUSA)
    await campo(dlg, 'Tipo').selectOption('pausa')
    await campo(dlg, 'De').fill(br(SEG_PAUSA))
    await campo(dlg, 'Até').fill(br(DOM_PAUSA))
    await dlg.getByRole('button', { name: 'Salvar' }).click()
    await dlg.waitFor({ state: 'detached', timeout: 15000 })
    await page.getByRole('cell', { name: PAUSA, exact: true }).waitFor({ timeout: 15000 })
    exigir(
      (await api('GET', '/pausas')).some(p => p.nome === PAUSA),
      'API sem a pausa',
    )
    // Volta ao cronograma pelo menu (sem recarregar a página: vale a memória da aba).
    await page.locator('#menu a[aria-label="Projetos"]').click()
    await page.getByRole('heading', { name: 'Projetos' }).first().waitFor({ timeout: 15000 })
    await page.goto(`${APP}/#/projetos/${codigo}?visao=cronograma`)
    await page.waitForSelector('.crono .cr-tab', { timeout: 15000 })
    const t0 = Date.now()
    await page
      .waitForFunction(
        rot => [...document.querySelectorAll('th.cr-sem-th')].some(t => t.textContent.trim() === rot && t.classList.contains('cr-pau')),
        curta(SEG_PAUSA),
        { timeout: 8000 },
      )
      .catch(() => {})
    if (Date.now() - t0 > 1500) console.log(`       a semana ficou cinza só depois de ${Date.now() - t0} ms (memória da aba)`)
    const classe = await th().getAttribute('class')
    exigir(classe.includes('cr-pau'), `semana de ${SEG_PAUSA} sem cr-pau no topo (classe: ${classe})`)
    exigir((await page.locator('td.cr-sem.cr-pau').count()) > 0, 'nenhuma célula cinza na grade')
    await page.waitForTimeout(600)
    await page.screenshot({ path: `${PRINTS}cronograma-33a-7.png` })
  })

  await passo('8. troca na mesma aba (Gabi -> Caio): Caio fora da equipe vê só o cartão', async () => {
    await trocar(page, GABI)
    await abrirCronograma(page)
    await page.locator('.cr-fase-nome', { hasText: 'Preparação' }).waitFor({ timeout: 10000 })
    await trocar(page, CAIO)
    await page.goto(`${APP}/#/projetos/${codigo}?visao=cronograma`)
    await page.locator('.pj-cartao, .aviso-cartao, .tela-aviso').first().waitFor({ timeout: 15000 })
    await page.waitForTimeout(800)
    exigir(!(await page.locator('.crono').count()), 'Caio vê o cronograma')
    exigir(!(await page.locator('[aria-label="Título da nova tarefa"], button.cr-tit').count()), 'Caio vê tarefas do cronograma')
    await page.screenshot({ path: `${PRINTS}cronograma-33a-8.png` })
  })

  await passo('9. Caio não vê fases nem tarefas do projeto em nenhuma tela', async () => {
    const semRastro = async onde => {
      const texto = await page.locator('body').innerText()
      exigir(!texto.includes(MARCA), `${onde}: aparece tarefa do projeto`)
      exigir(!/Preparação/.test(texto), `${onde}: aparece a fase Preparação`)
    }
    await semRastro('cartão do projeto')
    await abrirProjetos(page)
    await page.locator('.pj-cartao', { hasText: PROJETO }).first().waitFor({ timeout: 15000 })
    await semRastro('Projetos')
    await page.locator('#menu a[aria-label="Tarefas"]').click()
    await page.waitForTimeout(1500)
    await semRastro('Tarefas')
  })

  await passo('10. celular (375 px), escuro: sem rolagem lateral da página; coluna Tarefa visível', async () => {
    const cel = await browser.newContext({ viewport: { width: 375, height: 800 }, colorScheme: 'dark' })
    const p2 = (paginaAtual = await cel.newPage())
    await entrar(p2, ...GABI)
    await abrirCronograma(p2)
    await p2.waitForTimeout(600)
    const larg = await p2.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth])
    exigir(larg[0] <= larg[1], `rolagem lateral da página: ${larg}`)
    const th = await p2.locator('th.cr-tarefa').boundingBox()
    const tit = await linhaTarefa(p2, 'T1').boundingBox()
    exigir(th && th.x >= 0 && th.x + 20 < 375, `coluna Tarefa fora da tela: ${JSON.stringify(th)}`)
    exigir(tit && tit.x >= 0 && tit.x + 20 < 375 && tit.width > 20, `título fora da tela: ${JSON.stringify(tit)}`)
    // Rola a grade por dentro: a coluna Tarefa (fixa) continua no lugar.
    await p2.locator('.cr-rolagem').evaluate(e => (e.scrollLeft = 600))
    await p2.waitForTimeout(200)
    const depois = await linhaTarefa(p2, 'T1').boundingBox()
    exigir(Math.abs(depois.x - tit.x) < 2, `coluna Tarefa saiu do lugar ao rolar: ${tit.x} -> ${depois.x}`)
    await p2.locator('.cr-rolagem').evaluate(e => (e.scrollLeft = 0))
    await p2.locator('.cr-grade').scrollIntoViewIfNeeded()
    await p2.screenshot({ path: `${PRINTS}cronograma-33a-375.png` })
    await cel.close()
    paginaAtual = page
  })

  await passo('11. Gabi: aba Equipe → "Editar datas" da Bia; a coluna Entrada mostra a data passada', async () => {
    await trocar(page, GABI)
    await page.goto(`${APP}/#/projetos/${codigo}`)
    await page.getByRole('heading', { name: PROJETO }).first().waitFor({ timeout: 15000 })
    await page.locator('main').getByRole('button', { name: 'Equipe', exact: true }).click()
    const linha = page.getByRole('row').filter({ hasText: bia.nome })
    await linha.first().waitFor({ timeout: 15000 })
    await linha.first().getByRole('button', { name: 'Ações' }).click()
    await page.getByRole('menuitem', { name: 'Editar datas' }).click()
    const dlg = janela(page)
    await campo(dlg, 'Entrada no projeto').fill(br(ENTRADA_PASSADA))
    await dlg.getByRole('button', { name: 'Salvar' }).click()
    await dlg.waitFor({ state: 'detached', timeout: 15000 })
    await linha.first().getByText(br(ENTRADA_PASSADA)).waitFor({ timeout: 15000 })
    const p = await api('GET', `/projetos/${codigo}`)
    const part = (p.participacoes || []).find(x => String(x.usuario?.codigo) === String(bia.codigo) && !x.dataSaida)
    exigir(part, 'API sem a participação da Bia')
    exigir(String(part.dataEntrada).slice(0, 10) === ENTRADA_PASSADA, `API: entrada ${part.dataEntrada}`)
    await page.screenshot({ path: `${PRINTS}cronograma-33a-11.png` })
  })
} finally {
  await browser.close()
  await limpar().catch(e => console.log('limpeza:', e.message))
}
process.exit(falhou ? 1 : 0)
