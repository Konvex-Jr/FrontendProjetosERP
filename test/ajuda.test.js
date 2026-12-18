import test from 'node:test'
import assert from 'node:assert/strict'
import {
  lideraAlgum,
  passosVisiveis,
  proximaAjuda,
  rotaAoComecar,
  rotaSemDados,
  soPassoDoDash,
  telaDaRota,
  tutoriaisDaPessoa,
  validarSugestao,
} from '../src/lib/ajuda.js'

test('telaDaRota: telas com passeio pelo caminho; o resto é null', () => {
  assert.equal(telaDaRota('/'), 'dashboard')
  assert.equal(telaDaRota('/tarefas'), 'tarefas')
  assert.equal(telaDaRota('/projetos'), 'projetos')
  assert.equal(telaDaRota('/projetos/abc'), 'projeto')
  assert.equal(telaDaRota('/projetos/x/qualquer'), 'projeto')
  assert.equal(telaDaRota('/capacitacoes'), 'capacitacoes')
  assert.equal(telaDaRota('/biblioteca'), 'biblioteca')
  assert.equal(telaDaRota('/perfil'), 'perfil')
  assert.equal(telaDaRota('/perfil/u-1'), 'perfil')
  assert.equal(telaDaRota('/configuracoes'), null)
  assert.equal(telaDaRota('/usuarios'), null)
  assert.equal(telaDaRota(''), null)
})

test('rotaSemDados troca códigos por marcadores', () => {
  assert.equal(rotaSemDados('/projetos/9f1c2b'), '/projetos/:id')
  assert.equal(rotaSemDados('/perfil/u-1'), '/perfil/:id')
  assert.equal(rotaSemDados('/certificados/l-1'), '/certificados/:id')
  assert.equal(rotaSemDados('/tarefas'), '/tarefas')
  assert.equal(rotaSemDados('/'), '/')
})

const pode = lista => p => lista.includes(p)

test('passosVisiveis tira passo sem alvo na tela e passo sem permissão', () => {
  const passos = [
    { alvo: 'menu', titulo: 'a', texto: 'a' },
    { alvo: 'quadro', titulo: 'b', texto: 'b' },
    { alvo: 'nova-tarefa', titulo: 'c', texto: 'c', permissao: 'tarefas.aprovar' },
  ]
  const existe = alvo => alvo !== 'quadro'
  assert.deepEqual(
    passosVisiveis(passos, { pode: pode([]), existe }).map(p => p.titulo),
    ['a'],
  )
  assert.deepEqual(
    passosVisiveis(passos, { pode: pode(['tarefas.aprovar']), existe }).map(p => p.titulo),
    ['a', 'c'],
  )
  assert.deepEqual(passosVisiveis(undefined, { pode: pode([]), existe }), [])
})

test('tutoriaisDaPessoa: aprovar aparece para quem lidera algum projeto e some para o membro comum', () => {
  const tutoriais = [
    { id: 'criar', tela: 'tarefas', titulo: 'Criar', passos: [{ texto: 'x' }] },
    {
      id: 'aprovar',
      tela: 'tarefas',
      titulo: 'Aprovar',
      quando: c => c.pode('tarefas.aprovar') || c.lideraAlgum,
      passos: [{ texto: 'y' }],
    },
    {
      id: 'misto',
      tela: 'tarefas',
      titulo: 'Misto',
      passos: [{ texto: 'todos' }, { texto: 'gestão', quando: c => c.pode('projetos.abrirTodos') }],
    },
    { id: 'vazio', tela: 'tarefas', titulo: 'Vazio', passos: [{ texto: 'z', quando: () => false }] },
  ]
  const membro = tutoriaisDaPessoa(tutoriais, { pode: pode([]), lideraAlgum: false })
  assert.deepEqual(
    membro.map(t => t.id),
    ['criar', 'misto'],
  )
  assert.equal(membro[1].passos.length, 1)
  const lider = tutoriaisDaPessoa(tutoriais, { pode: pode([]), lideraAlgum: true })
  assert.deepEqual(
    lider.map(t => t.id),
    ['criar', 'aprovar', 'misto'],
  )
  const gestao = tutoriaisDaPessoa(tutoriais, { pode: pode(['projetos.abrirTodos']), lideraAlgum: false })
  assert.equal(gestao.find(t => t.id === 'misto').passos.length, 2)
})

test('lideraAlgum: só projeto ativo liderado pela pessoa conta', () => {
  const projetos = [
    { id: 'p1', liderId: 'u-1', status: 'concluido' },
    { id: 'p2', liderId: 'u-2', status: 'em_execucao' },
  ]
  assert.equal(lideraAlgum(projetos, 'u-1'), false)
  // Status reais da API: em_execucao, atencao e bloqueado contam como ativos.
  for (const status of ['em_execucao', 'atencao', 'bloqueado'])
    assert.equal(lideraAlgum([...projetos, { id: 'p3', liderId: 'u-1', status }], 'u-1'), true, status)
  assert.equal(lideraAlgum([{ id: 'p4', liderId: 'u-1', status: 'arquivado' }], 'u-1'), false)
  assert.equal(lideraAlgum(null, 'u-1'), false)
  assert.equal(lideraAlgum(projetos, null), false)
})

test('proximaAjuda: parabéns primeiro, depois boas-vindas, depois o passeio da tela', () => {
  const base = { vistas: new Set(), parabensAberto: false, tela: 'tarefas', temPasseio: true }
  assert.equal(proximaAjuda({ ...base, parabensAberto: true }), null)
  assert.equal(proximaAjuda(base), 'boas-vindas')
  const viuBoasVindas = new Set(['boas-vindas'])
  assert.equal(proximaAjuda({ ...base, vistas: viuBoasVindas }), 'passeio')
  assert.equal(proximaAjuda({ ...base, vistas: new Set(['boas-vindas', 'passeio:tarefas']) }), null)
  assert.equal(proximaAjuda({ ...base, vistas: new Set(['boas-vindas', 'passeios:desligados']) }), null)
  assert.equal(proximaAjuda({ ...base, vistas: viuBoasVindas, temPasseio: false }), null)
  assert.equal(proximaAjuda({ ...base, vistas: viuBoasVindas, tela: null }), null)
  // Vistas ainda não carregadas: nada aparece.
  assert.equal(proximaAjuda({ ...base, vistas: null }), null)
})

test('proximaAjuda: chegada por link de fora (?tarefa=) adia boas-vindas e passeio', () => {
  const base = { vistas: new Set(), parabensAberto: false, tela: 'tarefas', temPasseio: true, adiada: true }
  assert.equal(proximaAjuda(base), null)
  assert.equal(proximaAjuda({ ...base, vistas: new Set(['boas-vindas']) }), null)
})

test('validarSugestao segue as regras do servidor', () => {
  assert.equal(validarSugestao({ tipo: 'melhoria', texto: 'Filtro por data' }), null)
  assert.match(validarSugestao({ tipo: 'melhoria', texto: '   ' }), /Escreva/)
  assert.match(validarSugestao({ tipo: 'melhoria', texto: 'a'.repeat(2001) }), /2000/)
  assert.equal(validarSugestao({ tipo: 'melhoria', texto: 'a'.repeat(2000) }), null)
  assert.match(validarSugestao({ tipo: 'bug', texto: 'x' }), /tipo/i)
})

test('o Layout carrega a ajuda só sob demanda (fora do pacote de entrada)', async () => {
  const { readFileSync } = await import('node:fs')
  const layout = readFileSync('src/components/Layout.jsx', 'utf8')
  assert.match(layout, /lazy\(\(\) => import\('\.\/ajuda\/Ajuda'\)\)/)
  assert.doesNotMatch(layout, /^import .*ajuda/m)
})

test('posicaoDoBalao: embaixo do alvo quando cabe, em cima quando não; sempre dentro da tela', async () => {
  const { posicaoDoBalao } = await import('../src/lib/ajuda.js')
  const tela = { largura: 1280, altura: 800 }
  const balao = { largura: 380, altura: 180 }
  const embaixo = posicaoDoBalao({ top: 100, bottom: 140, left: 50, right: 250 }, balao, tela)
  assert.deepEqual(embaixo, { top: 152, left: 50, lado: 'baixo' })
  const emCima = posicaoDoBalao({ top: 700, bottom: 760, left: 1200, right: 1260 }, balao, tela)
  assert.deepEqual(emCima, { top: 508, left: 1280 - 380 - 12, lado: 'cima' })
  // Celular: balão mais largo que a folga vira a largura da tela menos as margens.
  const celular = posicaoDoBalao(
    { top: 300, bottom: 340, left: 10, right: 60 },
    { largura: 351, altura: 180 },
    { largura: 375, altura: 700 },
  )
  assert.equal(celular.left, 12)
  // Dash no rodapé do menu lateral: sem lugar embaixo, o balão vai à direita, alinhado embaixo com ele.
  const dash = posicaoDoBalao({ top: 708, bottom: 756, left: 12, right: 228 }, balao, { largura: 1366, altura: 768 })
  assert.deepEqual(dash, { top: 756 - 180, left: 240, lado: 'direita' })
  // Celular: a barra de baixo não tem lugar à direita; o balão fica em cima.
  const barra = posicaoDoBalao(
    { top: 790, bottom: 834, left: 330, right: 374 },
    { largura: 366, altura: 180 },
    { largura: 390, altura: 844 },
  )
  assert.equal(barra.lado, 'cima')
})

test('linhaSugestao: data e hora de São Paulo, tipo escrito e tela', async () => {
  const { linhaSugestao } = await import('../src/lib/ajuda.js')
  const l = linhaSugestao({
    codigo: 's1',
    tipo: 'problema',
    texto: 'x',
    tela: '/tarefas',
    autorNome: 'Ana',
    criadaEm: '2026-12-10T02:50:00.000Z',
  })
  assert.deepEqual(l, {
    id: 's1',
    tipo: 'Problema',
    texto: 'x',
    tela: '/tarefas',
    autor: 'Ana',
    quando: '09/12/2026 23:50',
    ordem: '2026-12-10T02:50:00.000Z',
  })
  assert.equal(
    linhaSugestao({ codigo: 's2', tipo: 'melhoria', texto: 'y', tela: '', autorNome: 'Bia', criadaEm: '2026-12-10T12:00:00Z' }).tela,
    'Não informada',
  )
})

test('rotaAoComecar: tela sem passeio leva ao Dashboard; com passeio fica', () => {
  const passeios = { dashboard: [1], tarefas: [1] }
  assert.equal(rotaAoComecar('tarefas', passeios), null)
  assert.equal(rotaAoComecar(null, passeios), '/')
  assert.equal(rotaAoComecar('pessoas', passeios), '/')
})

test('soPassoDoDash: tela com passos próprios em que só o do Dash apareceu (carregando, sem acesso)', () => {
  const todos = [{ alvo: 'abas-projeto' }, { alvo: 'nova-tarefa' }, { alvo: 'dash' }]
  assert.equal(soPassoDoDash([{ alvo: 'dash' }], todos), true)
  assert.equal(soPassoDoDash([], todos), true)
  assert.equal(soPassoDoDash([{ alvo: 'nova-tarefa' }, { alvo: 'dash' }], todos), false)
  // Tela cujo passeio é só o do Dash: abre normalmente.
  assert.equal(soPassoDoDash([{ alvo: 'dash' }], [{ alvo: 'dash' }]), false)
})
