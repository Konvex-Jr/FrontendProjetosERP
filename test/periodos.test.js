import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  areaECargo,
  areasSemOCargo,
  textoAreasECargos,
  cargosQuePodeDar,
  lerPosicao,
  erroDatas,
  erroTroca,
  periodoTrainee,
  rotuloArea,
  rotuloCargo,
  rotuloMotivo,
  separarPeriodos,
} from '../src/lib/periodos.js'

const periodo = (area, inicio, fim = null, cargo = null) => ({
  codigo: `${area}-${inicio}`,
  area: { codigo: area, nome: area },
  cargo: cargo ? { codigo: cargo, nome: cargo } : null,
  inicio: `${inicio}T00:00:00.000Z`,
  fim: fim ? `${fim}T00:00:00.000Z` : null,
})

test('separa atuais (por nome da área) e anteriores (fim mais recente primeiro)', () => {
  const { atuais, anteriores } = separarPeriodos([
    periodo('Marketing', '2025-01-01', '2025-06-01'),
    periodo('Projetos', '2026-01-01'),
    periodo('Execução', '2025-08-01'),
    periodo('Marketing', '2025-07-01', '2026-01-01'),
  ])
  assert.deepEqual(
    atuais.map(p => p.area.nome),
    ['Execução', 'Projetos'],
  )
  assert.deepEqual(
    anteriores.map(p => p.inicio.slice(0, 10)),
    ['2025-07-01', '2025-01-01'],
  )
})

test('separar aceita lista vazia ou ausente', () => {
  assert.deepEqual(separarPeriodos(undefined), { atuais: [], anteriores: [] })
})

test('rótulo com e sem cargo', () => {
  assert.equal(rotuloArea({ area: { nome: 'Inovação' }, cargo: { nome: 'Gerente' } }), 'Gerente de Inovação')
  assert.equal(rotuloArea({ area: { nome: 'Inovação' }, cargo: null }), 'Inovação')
})

test('erroDatas segue as regras do back', () => {
  const hoje = '2026-11-18'
  assert.match(erroDatas({ inicio: '', fim: '' }, hoje), /início/i)
  assert.match(erroDatas({ inicio: '2026-11-19', fim: '' }, hoje), /futuro/i)
  assert.match(erroDatas({ inicio: '2026-01-01', fim: '2026-11-19' }, hoje), /futuro/i)
  assert.match(erroDatas({ inicio: '2026-01-01', fim: '2026-01-01' }, hoje), /depois do início/i)
  assert.match(erroDatas({ inicio: '2026-02-01', fim: '2026-01-01' }, hoje), /depois do início/i)
  assert.equal(erroDatas({ inicio: '2026-01-01', fim: '' }, hoje), null)
  assert.equal(erroDatas({ inicio: '2026-01-01', fim: '2026-11-18' }, hoje), null)
  assert.equal(erroDatas({ inicio: '2026-11-18', fim: null }, hoje), null)
})

test('periodoTrainee', () => {
  assert.equal(periodoTrainee({ status: 'trainee' }), null)
  assert.deepEqual(periodoTrainee({ status: 'trainee', dataEntrada: '2026-01-05' }), { inicio: '2026-01-05', fim: null })
  assert.deepEqual(periodoTrainee({ status: 'ativo', dataEntrada: '2026-01-05', fimTrainee: '2026-06-01' }), {
    inicio: '2026-01-05',
    fim: '2026-06-01',
  })
  assert.equal(periodoTrainee({ status: 'ativo', dataEntrada: '2026-01-05' }), null)
})

test('rotuloMotivo', () => {
  assert.equal(rotuloMotivo({ status: 'inativo', motivoSaida: 'Mudou de cidade' }), 'Mudou de cidade')
  assert.equal(rotuloMotivo({ status: 'inativo' }), 'Não informado')
  assert.equal(rotuloMotivo({ status: 'ativo', motivoSaida: 'x' }), null)
})

test('rotuloCargo: "Gerente de Pessoas"; sem cargo, vazio', () => {
  assert.equal(rotuloCargo({ nome: 'Gerente', area: 'Pessoas' }), 'Gerente de Pessoas')
  assert.equal(rotuloCargo({ nome: 'Assessor', area: null }), 'Assessor')
  assert.equal(rotuloCargo(null), '')
  // Nome que já diz a área não repete (pacote 8).
  assert.equal(rotuloCargo({ nome: 'Presidente', area: 'Presidência' }), 'Presidente')
  assert.equal(rotuloCargo({ nome: 'Diretor', area: 'Diretoria' }), 'Diretor')
})

test('erroTroca: cargo diferente e data entre o dia seguinte ao início e hoje', () => {
  const p = { inicio: '2026-03-01T00:00:00.000Z', cargo: { codigo: 'c-ass' } }
  assert.equal(erroTroca({ codigoCargo: 'c-ass', data: '2026-05-01' }, p, '2026-11-28'), 'Escolha um cargo diferente do atual.')
  assert.equal(erroTroca({ codigoCargo: 'c-ger', data: '' }, p, '2026-11-28'), 'Informe a data da troca.')
  assert.match(erroTroca({ codigoCargo: 'c-ger', data: '2026-03-01' }, p, '2026-11-28'), /depois do início/)
  assert.match(erroTroca({ codigoCargo: 'c-ger', data: '2026-12-01' }, p, '2026-11-28'), /futuro/)
  assert.equal(erroTroca({ codigoCargo: 'c-ger', data: '2026-03-02' }, p, '2026-11-28'), null)
  assert.equal(erroTroca({ codigoCargo: '', data: '2026-05-01' }, p, '2026-11-28'), null)
  assert.equal(
    erroTroca({ codigoCargo: '', data: '2026-05-01' }, { ...p, cargo: null }, '2026-11-28'),
    'Escolha um cargo diferente do atual.',
  )
})

test('areasSemOCargo: as outras áreas, sem repetir a do cargo que aparece', () => {
  const areas = [
    { area: { nome: 'Inovação' }, cargo: { nome: 'Gerente' } },
    { area: { nome: 'Projetos' }, cargo: null },
  ]
  assert.deepEqual(areasSemOCargo(areas, { nome: 'Gerente', area: 'Inovação' }), ['Projetos'])
  assert.deepEqual(areasSemOCargo(areas, null), ['Gerente de Inovação', 'Projetos'])
  assert.deepEqual(areasSemOCargo([areas[0]], { nome: 'Gerente', area: 'Inovação' }), [])
})

test('cargosQuePodeDar: presidente dá todos; os demais só abaixo; sem cargo nenhum; o atual fica', () => {
  const cargos = [
    { codigo: 'pres', posicao: 1 },
    { codigo: 'dir', posicao: 2 },
    { codigo: 'ger', posicao: 3 },
    { codigo: 'ass', posicao: 4 },
  ]
  const codigos = (meu, manter) => cargosQuePodeDar(cargos, meu, manter).map(c => c.codigo)
  assert.deepEqual(codigos({ posicao: 1 }), ['pres', 'dir', 'ger', 'ass'])
  assert.deepEqual(codigos({ posicao: 2 }), ['ger', 'ass'])
  assert.deepEqual(codigos({ posicao: 3 }), ['ass'])
  assert.deepEqual(codigos(null), [])
  assert.deepEqual(codigos({ posicao: 3 }, 'dir'), ['dir', 'ass'])
})

test('lerPosicao: inteiro de 1 em diante; vazio, zero e decimal = null', () => {
  assert.equal(lerPosicao('3'), 3)
  assert.equal(lerPosicao(' 12 '), 12)
  for (const v of ['', ' ', null, undefined, '0', '1.5', '-2', 'abc']) assert.equal(lerPosicao(v), null, String(v))
})

test('erroPedido aceita só período já encerrado', async () => {
  const { erroPedido } = await import('../src/lib/periodos.js')
  const hoje = '2026-12-02'
  assert.equal(erroPedido({ inicio: '', fim: '2026-01-01' }, hoje), 'Informe o início do período.')
  assert.equal(erroPedido({ inicio: '2025-01-01', fim: '' }, hoje), 'Informe quando o período terminou.')
  assert.equal(erroPedido({ inicio: '2025-01-01', fim: '2026-12-03' }, hoje), 'O pedido é só para períodos já encerrados.')
  assert.equal(erroPedido({ inicio: '2025-06-01', fim: '2025-06-01' }, hoje), 'O fim do período deve ser depois do início.')
  assert.equal(erroPedido({ inicio: '2025-01-01', fim: '2026-12-02' }, hoje), null)
})

test('ordenarPedidos põe pendentes antes dos recusados e esconde os aprovados', async () => {
  const { ordenarPedidos } = await import('../src/lib/periodos.js')
  const lista = [
    { codigo: 'r', situacao: 'recusado', inicio: '2025-01-01T00:00:00.000Z' },
    { codigo: 'a', situacao: 'aprovado', inicio: '2025-02-01T00:00:00.000Z' },
    { codigo: 'p1', situacao: 'pendente', inicio: '2023-01-01T00:00:00.000Z' },
    { codigo: 'p2', situacao: 'pendente', inicio: '2024-01-01T00:00:00.000Z' },
  ]
  assert.deepEqual(
    ordenarPedidos(lista).map(p => p.codigo),
    ['p2', 'p1', 'r'],
  )
  assert.deepEqual(ordenarPedidos(null), [])
})

test('areaECargo e textoAreasECargos: área e cargo numa coluna (pacote 7)', () => {
  const exec = { area: { nome: 'Execução' }, cargo: { nome: 'Assessor' } }
  const inov = { area: { nome: 'Inovação' }, cargo: null }
  assert.equal(areaECargo(exec), 'Execução, Assessor')
  assert.equal(areaECargo(inov), 'Inovação')
  assert.equal(textoAreasECargos([exec, inov]), 'Execução, Assessor; Inovação')
  assert.equal(textoAreasECargos([]), '—')
  assert.equal(textoAreasECargos(undefined), '—')
})
