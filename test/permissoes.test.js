import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  abasConfiguracoes,
  alternar,
  colunasAlteradas,
  desligadas,
  linhasPorGrupo,
  mudou,
  textoBotaoSalvar,
} from '../src/lib/permissoes.js'

const catalogo = [
  { chave: 'pessoas.ver', grupo: 'Pessoas', rotulo: 'Ver Pessoas', descricao: 'd' },
  { chave: 'projetos.ver', grupo: 'Projetos', rotulo: 'Ver Projetos', descricao: 'd' },
  { chave: 'pessoas.gerir', grupo: 'Pessoas', rotulo: 'Gerir pessoas', descricao: 'd' },
]

test('linhasPorGrupo agrupa na ordem em que o grupo aparece no catálogo', () => {
  assert.deepEqual(
    linhasPorGrupo(catalogo).map(g => [g.grupo, g.itens.map(i => i.chave)]),
    [
      ['Pessoas', ['pessoas.ver', 'pessoas.gerir']],
      ['Projetos', ['projetos.ver']],
    ],
  )
  assert.deepEqual(linhasPorGrupo(undefined), [])
})

test('alternar liga e desliga sem mudar a lista original', () => {
  const antes = ['a', 'b']
  assert.deepEqual(alternar(antes, 'c'), ['a', 'b', 'c'])
  assert.deepEqual(alternar(antes, 'a'), ['b'])
  assert.deepEqual(antes, ['a', 'b'])
})

test('mudou ignora a ordem; desligadas lista o que saiu', () => {
  assert.equal(mudou(['a', 'b'], ['b', 'a']), false)
  assert.equal(mudou(['a'], ['a', 'b']), true)
  assert.equal(mudou(['a', 'b'], ['a']), true)
  assert.deepEqual(desligadas(['a', 'b', 'c'], ['b']), ['a', 'c'])
})

test('aba Sugestões só com sugestoes.ver (29b)', () => {
  const pode = lista => p => lista.includes(p)
  assert.deepEqual(
    abasConfiguracoes(pode(['sugestoes.ver'])).map(([k]) => k),
    ['sugestoes'],
  )
  assert.ok(!abasConfiguracoes(pode(['config.estrutura'])).some(([k]) => k === 'sugestoes'))
})

test('abasConfiguracoes mostra só as abas que a pessoa pode usar', () => {
  const pode = lista => p => lista.includes(p)
  assert.deepEqual(
    abasConfiguracoes(pode(['config.estrutura', 'permissoes.gerir'])).map(([k]) => k),
    ['areas', 'cargos', 'senioridades', 'classes', 'avisos', 'pausas', 'permissoes'],
  )
  assert.deepEqual(
    abasConfiguracoes(pode(['config.dificuldade'])).map(([k]) => k),
    [],
  )
  assert.deepEqual(abasConfiguracoes(pode([])), [])
})

test('colunasAlteradas: só as que a pessoa altera e mudaram, com o que sai', () => {
  const colunas = [
    { chave: 'pres', nome: 'Presidente', podeAlterar: false },
    { chave: 'dir', nome: 'Diretor', podeAlterar: true },
    { chave: 'ger', nome: 'Gerente', podeAlterar: true },
    { chave: 'ass', nome: 'Assessor', podeAlterar: true },
  ]
  const original = { pres: ['a'], dir: ['a', 'b'], ger: ['a'], ass: ['a'] }
  const rascunho = { pres: ['a', 'x'], dir: ['b', 'a'], ger: ['a', 'c'], ass: [] }
  assert.deepEqual(colunasAlteradas(colunas, original, rascunho), [
    { chave: 'ger', nome: 'Gerente', permissoes: ['a', 'c'], saem: [] },
    { chave: 'ass', nome: 'Assessor', permissoes: [], saem: ['a'] },
  ])
})

test('textoBotaoSalvar', () => {
  assert.equal(textoBotaoSalvar(0, false), 'Salvar alterações')
  assert.equal(textoBotaoSalvar(1, false), 'Salvar alterações (1 cargo)')
  assert.equal(textoBotaoSalvar(3, false), 'Salvar alterações (3 cargos)')
  assert.equal(textoBotaoSalvar(3, true), 'Salvando…')
})
