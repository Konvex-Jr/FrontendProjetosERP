import assert from 'node:assert/strict'
import { test } from 'node:test'
import { anosDaGrade, comFeriadosNacionais, feriadosNacionais, pascoa } from '../src/lib/feriados.js'
import { diasUteis } from '../src/lib/diasUteis.js'

test('pascoa: datas conhecidas', () => {
  assert.equal(pascoa(2025), '2025-04-20')
  assert.equal(pascoa(2026), '2026-04-05')
  assert.equal(pascoa(2027), '2027-03-28')
  assert.equal(pascoa(2038), '2038-04-25')
})

test('feriadosNacionais 2026: 13 dias em ordem, móveis pela Páscoa', () => {
  const lista = feriadosNacionais(2026)
  assert.equal(lista.length, 13)
  const dias = lista.map(f => f.inicio)
  assert.deepEqual([...dias].sort(), dias)
  for (const d of ['2026-01-01', '2026-02-16', '2026-02-17', '2026-04-03', '2026-04-21', '2026-06-04', '2026-11-20', '2026-12-25'])
    assert.ok(dias.includes(d), d)
  const natal = lista.find(f => f.inicio === '2026-12-25')
  assert.deepEqual(natal, {
    codigo: 'nacional-2026-12-25',
    nome: 'Natal',
    tipo: 'feriado',
    inicio: '2026-12-25',
    fim: '2026-12-25',
    nacional: true,
  })
  assert.ok(lista.every(f => !f.nome.includes('·')))
})

test('comFeriadosNacionais: soma os anos e não repete dia já cadastrado como feriado', () => {
  const cadastrado = { codigo: 'x', nome: 'Natal', tipo: 'feriado', inicio: '2026-12-25', fim: '2026-12-25' }
  const pausa = { codigo: 'p', nome: 'Recesso', tipo: 'pausa', inicio: '2026-12-21', fim: '2027-01-08' }
  const r = comFeriadosNacionais([cadastrado, pausa], 2026, 2027)
  assert.equal(r.filter(f => f.inicio === '2026-12-25').length, 1)
  assert.equal(r.length, 2 + 12 + 13)
  // Pausa não tira o feriado nacional do mesmo dia (o feriado marca a semana).
  assert.ok(r.some(f => f.inicio === '2027-01-01' && f.nacional))
  assert.deepEqual(comFeriadosNacionais(null, 2026, 2026).length, 13)
})

test('comFeriadosNacionais: o dia cadastrado como pausa de um dia só não repete o nacional', () => {
  const pausa = { codigo: 'p', nome: 'Tiradentes', tipo: 'pausa', inicio: '2026-04-21', fim: '2026-04-21' }
  const r = comFeriadosNacionais([pausa], 2026, 2026)
  assert.deepEqual(
    r.filter(f => f.inicio === '2026-04-21').map(f => f.codigo),
    ['p'],
  )
  assert.equal(r.length, 1 + 12)
})

test('dias úteis descontam os nacionais', () => {
  assert.equal(diasUteis('2026-12-21', '2026-12-25', comFeriadosNacionais([], 2026, 2026)), 4)
})

test('anosDaGrade: do menor início (projeto, tarefas, hoje) ao ano seguinte ao maior fim', () => {
  const tarefas = [{ inicio: '2025-12-15T15:00:00Z', fim: '2026-01-10' }]
  assert.deepEqual(anosDaGrade({ inicio: '2026-02-01', fim: '2026-06-30', tarefas, hoje: '2026-03-01' }), [2025, 2027])
  assert.deepEqual(anosDaGrade({ inicio: null, fim: null, tarefas: [], hoje: '2026-03-01' }), [2026, 2027])
})
