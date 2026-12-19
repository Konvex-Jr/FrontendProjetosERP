import assert from 'node:assert/strict'
import { test } from 'node:test'
import { areaECargo, cargosQuePodeDar, lerPosicao, periodoTrainee, rotuloCargo, rotuloMotivo, textoTrainee } from '../src/lib/periodos.js'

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
  assert.equal(rotuloMotivo({ status: 'inativo', motivoSaida: null }), 'Não informado')
  // A API só manda o motivo a quem cuida do cadastro de pessoas; sem o campo, a linha não aparece.
  assert.equal(rotuloMotivo({ status: 'inativo' }), null)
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

test('areaECargo: área e cargo numa coluna (pacote 7)', () => {
  const exec = { area: { nome: 'Execução' }, cargo: { nome: 'Assessor' } }
  const inov = { area: { nome: 'Inovação' }, cargo: null }
  assert.equal(areaECargo(exec), 'Execução, Assessor')
  assert.equal(areaECargo(inov), 'Inovação')
})

test('textoTrainee: período numa linha; sem período, null', () => {
  assert.equal(textoTrainee({ inicio: '2026-03-01', fim: '2026-08-31' }), '01/03/2026 a 31/08/2026')
  assert.equal(textoTrainee({ inicio: '2026-03-01', fim: null }), '01/03/2026 a hoje')
  assert.equal(textoTrainee(null), null)
})
