import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  buscarProjetos,
  pessoasNoProjeto,
  separarGerais,
  areasDosProjetos,
  classesDosProjetos,
  comArea,
  erroDoFormularioProjeto,
  filtrarProjetos,
  gruposDeProjetos,
  rotuloTipo,
} from '../src/lib/projetosInternos.js'

const area = (areaId, areaNome) => ({ areaId, areaNome })
const projetos = [
  { id: 1, nome: 'Site', tipo: 'cliente' },
  { id: 2, nome: 'App', tipo: 'cliente' },
  { id: 3, nome: 'Robô', tipo: 'interno', ...area(10, 'Inovação') },
  { id: 4, nome: 'Geral Inovação', tipo: 'interno', geralDaArea: true, ...area(10, 'Inovação') },
  { id: 5, nome: 'Geral Execução', tipo: 'interno', geralDaArea: true, ...area(11, 'Execução') },
]

test('rotuloTipo', () => {
  assert.equal(rotuloTipo(projetos[3]), 'Geral da área')
  assert.equal(rotuloTipo(projetos[2]), 'Interno')
  assert.equal(rotuloTipo(projetos[0]), 'Cliente')
})

test('filtrarProjetos por tipo e área', () => {
  assert.equal(filtrarProjetos(projetos, {}).length, 5)
  assert.deepEqual(
    filtrarProjetos(projetos, { tipo: 'interno' }).map(p => p.id),
    [3, 4, 5],
  )
  assert.deepEqual(
    filtrarProjetos(projetos, { tipo: 'cliente' }).map(p => p.id),
    [1, 2],
  )
  assert.deepEqual(
    filtrarProjetos(projetos, { areaId: 10 }).map(p => p.id),
    [3, 4],
  )
  assert.deepEqual(
    filtrarProjetos(projetos, { areaId: '11', tipo: 'interno' }).map(p => p.id),
    [5],
  )
})

test('gruposDeProjetos: clientes, depois áreas em ordem alfabética, geral primeiro', () => {
  const grupos = gruposDeProjetos(projetos)
  assert.deepEqual(
    grupos.map(g => g.rotulo),
    ['Clientes', 'Execução', 'Inovação'],
  )
  assert.deepEqual(
    grupos[2].projetos.map(p => p.id),
    [4, 3],
  )
  assert.deepEqual(
    gruposDeProjetos(projetos.slice(2, 3)).map(g => g.rotulo),
    ['Inovação'],
  )
})

test('gruposDeProjetos agrupa pelo id da área, não pelo nome', () => {
  const g = gruposDeProjetos([
    { id: 1, nome: 'A', tipo: 'interno', ...area(1, 'Mesma') },
    { id: 2, nome: 'B', tipo: 'interno', ...area(2, 'Mesma') },
  ])
  assert.equal(g.length, 2)
})

test('comArea achata a área e assume cliente sem tipo', () => {
  assert.deepEqual(comArea({ codigo: 'p', area: { codigo: 'a', nome: 'Tec' } }), {
    codigo: 'p',
    area: { codigo: 'a', nome: 'Tec' },
    tipo: 'cliente',
    areaId: 'a',
    areaNome: 'Tec',
  })
  assert.equal(comArea({ tipo: 'interno', area: null }).areaId, null)
})

test('areasDosProjetos lista cada área uma vez, em ordem', () => {
  const ps = [area('b', 'Vendas'), area('a', 'Tecnologia'), area('b', 'Vendas'), area(null, null)]
  assert.deepEqual(areasDosProjetos(ps), [
    ['a', 'Tecnologia'],
    ['b', 'Vendas'],
  ])
})

test('projeto interno exige área; cliente não', () => {
  assert.match(erroDoFormularioProjeto({ tipo: 'interno', codigoArea: '' }), /área/)
  assert.equal(erroDoFormularioProjeto({ tipo: 'interno', codigoArea: 'a' }), '')
  assert.equal(erroDoFormularioProjeto({ tipo: 'cliente', codigoArea: '' }), '')
})

test('gruposDeProjetos agrupa por área também o projeto cru da API (area aninhada)', () => {
  const crus = [
    { nome: 'Site', tipo: 'cliente', area: null },
    { nome: 'Inovação geral', tipo: 'interno', geralDaArea: true, area: { codigo: 'a1', nome: 'Inovação' } },
  ]
  assert.deepEqual(
    gruposDeProjetos(crus).map(g => g.rotulo),
    ['Clientes', 'Inovação'],
  )
})

test('filtrarProjetos por classe: cartão (nome) e projeto completo (objeto)', () => {
  const lista = [
    { id: 1, nome: 'A', tipo: 'cliente', classe: 'Site' },
    { id: 2, nome: 'B', tipo: 'cliente', classe: { codigo: 'c1', nome: 'Site' } },
    { id: 3, nome: 'C', tipo: 'cliente', classe: { codigo: 'c2', nome: 'CRM' } },
    { id: 4, nome: 'D', tipo: 'cliente', classe: null },
  ]
  assert.deepEqual(
    filtrarProjetos(lista, { classe: 'Site' }).map(p => p.id),
    [1, 2],
  )
  assert.deepEqual(classesDosProjetos(lista), ['CRM', 'Site'])
})

test('buscarProjetos: nome, líder, área e classe, sem acento (pacote 7)', () => {
  const ps = [
    { nome: 'Site institucional', lider: { nome: 'Bia Membro' }, classe: { nome: 'Site' } },
    { nome: 'Robô', areaNome: 'Inovação', classe: 'Pesquisa' },
  ]
  assert.equal(buscarProjetos(ps, '').length, 2)
  assert.deepEqual(
    buscarProjetos(ps, 'robo').map(p => p.nome),
    ['Robô'],
  )
  assert.deepEqual(
    buscarProjetos(ps, 'BIA').map(p => p.nome),
    ['Site institucional'],
  )
  assert.deepEqual(
    buscarProjetos(ps, 'inovacao').map(p => p.nome),
    ['Robô'],
  )
  assert.deepEqual(
    buscarProjetos(ps, 'pesquisa').map(p => p.nome),
    ['Robô'],
  )
  assert.deepEqual(
    buscarProjetos(ps, 'site').map(p => p.nome),
    ['Site institucional'],
  )
  assert.deepEqual(buscarProjetos(undefined, 'x'), [])
})

test('separarGerais e pessoasNoProjeto (pacote 7)', () => {
  const geral = { nome: 'Execução geral', geralDaArea: true, participacoes: [{}, { dataSaida: '2026-01-01' }] }
  const site = { nome: 'Site' }
  assert.deepEqual(separarGerais([geral, site]), { projetos: [site], gerais: [geral] })
  assert.equal(pessoasNoProjeto(geral), 1)
  assert.equal(pessoasNoProjeto({ cartao: true, membros: [{}, {}] }), 2)
  assert.equal(pessoasNoProjeto({}), 0)
})
