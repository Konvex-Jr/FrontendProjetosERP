import assert from 'node:assert/strict'
import { test } from 'node:test'
import { destinoAposEntrar, destinoPorPendencia, pedidoAntesDoLogin, podeAbrirSecao, situacaoDaSecao } from '../src/lib/rotas.js'

const nav = [['projetos', 'Projetos', '/projetos']]

test('podeAbrirSecao libera o início e as telas do menu', () => {
  assert.equal(podeAbrirSecao('', nav), true)
  assert.equal(podeAbrirSecao('projetos', nav), true)
  assert.equal(podeAbrirSecao('pessoas', nav), false)
})

test('podeAbrirSecao libera o perfil mesmo fora do menu', () => {
  assert.equal(podeAbrirSecao('perfil', []), true)
})

test('destinoPorPendencia leva quem tem pendência à tela de completar', () => {
  assert.equal(destinoPorPendencia(['curso']), '/completar-perfil')
  assert.equal(destinoPorPendencia([]), null)
  assert.equal(destinoPorPendencia(undefined), null)
})

test('situacaoDaSecao separa tela sem acesso de endereço que não existe', () => {
  assert.equal(situacaoDaSecao('projetos', nav), 'liberada')
  assert.equal(situacaoDaSecao('', nav), 'liberada')
  assert.equal(situacaoDaSecao('usuarios', nav), 'sem-acesso')
  assert.equal(situacaoDaSecao('xyz', nav), 'inexistente')
})

test('a guarda ignora maiúsculas, como o React Router', () => {
  assert.equal(podeAbrirSecao('PROJETOS', nav), true)
  assert.equal(situacaoDaSecao('Usuarios', nav), 'sem-acesso')
})

test('endereço antigo da agenda (fora do menu desde 25/11) passa pela guarda e vai ao Dashboard', () => {
  assert.equal(situacaoDaSecao('agenda', [['dashboard', 'Dashboard', '/']]), 'liberada')
})

test('destinoAposEntrar volta ao endereço interno pedido', () => {
  assert.equal(destinoAposEntrar('/tarefas?tarefa=t1&projeto=p1'), '/tarefas?tarefa=t1&projeto=p1')
  assert.equal(destinoAposEntrar('/projetos/abc'), '/projetos/abc')
  assert.equal(destinoAposEntrar('/'), '/')
})

test('destinoAposEntrar recusa o que não é caminho interno', () => {
  for (const de of [undefined, null, '', 42, {}, 'tarefas', 'https://mal.com', '//mal.com', '/\\mal.com', 'javascript:alert(1)']) {
    assert.equal(destinoAposEntrar(de), '/', String(de))
  }
})

test('destinoAposEntrar não volta para telas de conta', () => {
  for (const de of ['/login', '/LOGIN?x=1', '/senha/abc', '/esqueci-senha', '/completar-perfil']) {
    assert.equal(destinoAposEntrar(de), '/', de)
  }
})

test('pedidoAntesDoLogin ignora a tela de onde a pessoa clicou em Sair', () => {
  assert.equal(pedidoAntesDoLogin('/perfil', '/perfil'), undefined)
  assert.equal(pedidoAntesDoLogin('/tarefas?tarefa=t1', '/perfil'), '/tarefas?tarefa=t1')
  assert.equal(pedidoAntesDoLogin('/tarefas?tarefa=t1', null), '/tarefas?tarefa=t1')
  assert.equal(pedidoAntesDoLogin(undefined, null), undefined)
  assert.equal(destinoAposEntrar(pedidoAntesDoLogin('/perfil', '/perfil')), '/')
})
