import assert from 'node:assert/strict'
import { test } from 'node:test'
import { comFase, moverFase, pausasNoTrecho, semFase, trechoNaGrade } from '../src/lib/cronograma.js'

const fases = [
  { codigo: 'b', nome: 'B', entrega: null, cor: 'azul', ordem: 2 },
  { codigo: 'a', nome: 'A', entrega: 'x', cor: 'verde', ordem: 1 },
]

test('comFase troca pelo código ou acrescenta no fim, na ordem', () => {
  assert.deepEqual(comFase(fases, { codigo: 'a', nome: 'A2', entrega: '', cor: 'roxo' }), [
    { codigo: 'a', nome: 'A2', entrega: null, cor: 'roxo' },
    { codigo: 'b', nome: 'B', entrega: null, cor: 'azul' },
  ])
  assert.deepEqual(comFase(fases, { nome: ' C ', entrega: 'pronto', cor: 'cinza' }).at(-1), { nome: 'C', entrega: 'pronto', cor: 'cinza' })
})

test('semFase e moverFase', () => {
  assert.deepEqual(
    semFase(fases, 'a').map(f => f.codigo),
    ['b'],
  )
  assert.deepEqual(
    moverFase(fases, 'b', -1).map(f => f.codigo),
    ['b', 'a'],
  )
  assert.deepEqual(
    moverFase(fases, 'b', 1).map(f => f.codigo),
    ['a', 'b'],
  )
})

test('trechoNaGrade em semanas a partir da primeira segunda (fim inclusivo)', () => {
  assert.deepEqual(trechoNaGrade('2026-11-09', '2026-11-09', '2026-11-15'), { de: 0, ate: 1 })
  const r = trechoNaGrade('2026-11-09', '2026-11-16T15:00:00Z', '2026-11-16')
  assert.equal(r.de, 1)
  assert.ok(Math.abs(r.ate - (1 + 1 / 7)) < 1e-9)
})

test('pausasNoTrecho recorta só as pausas (não feriados)', () => {
  const pausas = [
    { tipo: 'pausa', inicio: '2026-11-20', fim: '2026-11-30' },
    { tipo: 'feriado', inicio: '2026-11-18', fim: '2026-11-18' },
    { tipo: 'pausa', inicio: '2026-12-10', fim: '2026-12-11' },
  ]
  assert.deepEqual(pausasNoTrecho('2026-11-16', '2026-11-25', pausas), [{ inicio: '2026-11-20', fim: '2026-11-25' }])
})
