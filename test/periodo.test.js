import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PERIODOS, intervaloDoPeriodo, rotuloIntervalo, tituloDoPeriodo, PERIODOS_RELATORIO } from '../src/lib/periodo.js'

const QUINTA = '2026-11-26'

test('PERIODOS na ordem do seletor', () => {
  assert.deepEqual(
    PERIODOS.map(([v]) => v),
    ['semana', 'duasSemanas', 'mes', 'ano', 'anoPassado', 'datas'],
  )
})

test('semana = segunda a domingo; duas semanas = segunda a domingo da seguinte', () => {
  assert.deepEqual(intervaloDoPeriodo('semana', QUINTA), { de: '2026-11-23', ate: '2026-11-29' })
  assert.deepEqual(intervaloDoPeriodo('duasSemanas', QUINTA), { de: '2026-11-23', ate: '2026-12-06' })
})

test('mês, ano e ano passado', () => {
  assert.deepEqual(intervaloDoPeriodo('mes', QUINTA), { de: '2026-11-01', ate: '2026-11-30' })
  assert.deepEqual(intervaloDoPeriodo('mes', '2028-02-10'), { de: '2028-02-01', ate: '2028-02-29' })
  assert.deepEqual(intervaloDoPeriodo('ano', QUINTA), { de: '2026-01-01', ate: '2026-12-31' })
  assert.deepEqual(intervaloDoPeriodo('anoPassado', QUINTA), { de: '2025-01-01', ate: '2025-12-31' })
})

test('datas: usa as informadas; invertidas são trocadas; incompletas caem na semana', () => {
  assert.deepEqual(intervaloDoPeriodo('datas', QUINTA, { de: '2024-03-01', ate: '2024-05-10' }), { de: '2024-03-01', ate: '2024-05-10' })
  assert.deepEqual(intervaloDoPeriodo('datas', QUINTA, { de: '2024-05-10', ate: '2024-03-01' }), { de: '2024-03-01', ate: '2024-05-10' })
  assert.deepEqual(intervaloDoPeriodo('datas', QUINTA, { de: '', ate: '' }), { de: '2026-11-23', ate: '2026-11-29' })
})

test('rotuloIntervalo: dd/mm no mesmo ano; com ano quando muda', () => {
  assert.equal(rotuloIntervalo({ de: '2026-11-23', ate: '2026-11-29' }), '23/11 a 29/11')
  assert.equal(rotuloIntervalo({ de: '2025-12-29', ate: '2026-01-04' }), '29/12/2025 a 04/01/2026')
})

test('tituloDoPeriodo: segue o período escolhido', () => {
  assert.equal(tituloDoPeriodo('semana'), 'Tarefas da semana')
  assert.equal(tituloDoPeriodo('duasSemanas'), 'Tarefas das próximas 2 semanas')
  assert.equal(tituloDoPeriodo('mes'), 'Tarefas do mês')
  assert.equal(tituloDoPeriodo('ano'), 'Tarefas do ano')
  assert.equal(tituloDoPeriodo('anoPassado'), 'Tarefas do ano passado')
  assert.equal(tituloDoPeriodo('datas'), 'Tarefas do período')
})

test('semestres para Relatórios (sessão 35a)', () => {
  assert.deepEqual(intervaloDoPeriodo('semestre', '2026-12-02'), { de: '2026-07-01', ate: '2026-12-31' })
  assert.deepEqual(intervaloDoPeriodo('semestre', '2026-03-10'), { de: '2026-01-01', ate: '2026-06-30' })
  assert.deepEqual(intervaloDoPeriodo('semestrePassado', '2026-03-10'), { de: '2025-07-01', ate: '2025-12-31' })
  assert.deepEqual(intervaloDoPeriodo('semestrePassado', '2026-12-02'), { de: '2026-01-01', ate: '2026-06-30' })
  assert.ok(PERIODOS_RELATORIO.some(([v]) => v === 'semestre'))
  assert.ok(!PERIODOS_RELATORIO.some(([v]) => v === 'duasSemanas'))
})
