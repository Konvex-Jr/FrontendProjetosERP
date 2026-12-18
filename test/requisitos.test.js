import assert from 'node:assert/strict'
import { test } from 'node:test'
import { dividirTexto, faixas, gruposPorTipo, ordenar, rotulo, TIPOS } from '../src/lib/requisitos.js'
import { corpoNovaTarefa, corpoTarefa, papelNasTarefas } from '../src/services/tarefas.js'

const r = (tipo, numero, codigo = `${tipo}${numero}`) => ({ codigo, tipo, numero, texto: 't' })

test('dividirTexto: ponto e vírgula e quebras de linha, sem vazios', () => {
  assert.deepEqual(dividirTexto('a; b;\n\n c;'), ['a', 'b', 'c'])
  assert.deepEqual(dividirTexto('  ;  ; '), [])
  assert.deepEqual(dividirTexto(undefined), [])
})

test('rotulo e ordem: RF, RNF, RN, AC e número', () => {
  assert.equal(rotulo(r('RF', 1)), 'RF01')
  assert.equal(rotulo(r('AC', 100)), 'AC100')
  assert.deepEqual(
    TIPOS.map(t => t.id),
    ['RF', 'RNF', 'RN', 'AC'],
  )
  assert.deepEqual(ordenar([r('AC', 1), r('RN', 2), r('RF', 3), r('RNF', 1), r('RF', 1)]).map(rotulo), [
    'RF01',
    'RF03',
    'RNF01',
    'RN02',
    'AC01',
  ])
})

test('faixas: consecutivos viram faixa com travessão; sem "·"', () => {
  assert.equal(faixas([r('RF', 4), r('RF', 6), r('RN', 1), r('RF', 5), r('RF', 8)]), 'RF04–06, RF08, RN01')
  assert.equal(faixas([r('AC', 2)]), 'AC02')
  assert.equal(faixas([]), '')
})

test('corpo da tarefa: requisitos só quando preenchidos (criar) ou mudados (editar)', () => {
  const base = { titulo: 'x', inicio: '2026-12-01', fim: '2026-12-02', responsaveis: [], checklist: [] }
  assert.equal('requisitos' in corpoNovaTarefa('p', base), false)
  assert.deepEqual(corpoNovaTarefa('p', { ...base, requisitos: ['a'] }).requisitos, ['a'])
  const antes = { ...base, requisitos: ['a', 'b'] }
  assert.equal('requisitos' in corpoTarefa({ ...antes, requisitos: ['b', 'a'] }, antes), false)
  assert.deepEqual(corpoTarefa({ ...antes, requisitos: [] }, antes).requisitos, [])
})

test('podeCronograma: pela API quando há `pode`; sem ela, quem organiza ou o geral', () => {
  const projeto = { lider: { codigo: 'lid' }, participacoes: [{ usuario: { codigo: 'm' } }] }
  assert.equal(papelNasTarefas({ me: 'm', gestao: false, projeto }).podeCronograma({}), false)
  assert.equal(papelNasTarefas({ me: 'lid', gestao: false, projeto }).podeCronograma({}), true)
  assert.equal(papelNasTarefas({ me: 'm', gestao: false, projeto: { ...projeto, geralDaArea: true } }).podeCronograma({}), true)
  assert.equal(papelNasTarefas({ me: 'm', gestao: false, projeto }).podeCronograma({ pode: { cronograma: true } }), true)
  assert.equal(papelNasTarefas({ me: 'g', gestao: true, projeto }).podeCronograma({ pode: { cronograma: false } }), false)
})

test('gruposPorTipo: só os tipos com requisito, na ordem RF, RNF, RN, AC, itens ordenados', () => {
  const lista = [
    { codigo: 'a', tipo: 'AC', numero: 1, texto: 'x' },
    { codigo: 'b', tipo: 'RF', numero: 2, texto: 'y' },
    { codigo: 'c', tipo: 'RF', numero: 1, texto: 'z' },
  ]
  const grupos = gruposPorTipo(lista)
  assert.deepEqual(
    grupos.map(g => [g.id, g.nome, g.itens.map(rotulo)]),
    [
      ['RF', 'Funcional', ['RF01', 'RF02']],
      ['AC', 'Critério de aceite', ['AC01']],
    ],
  )
  assert.deepEqual(gruposPorTipo(null), [])
})
