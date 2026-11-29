import assert from 'node:assert/strict'
import { test } from 'node:test'
import { diasRestantes, textoEsvaziada, textoPrazoLixeira } from '../src/lib/lixeira.js'

test('diasRestantes: dias inteiros até a data, nunca negativo', () => {
  const agora = new Date('2026-11-29T12:00:00.000Z')
  assert.equal(diasRestantes('2026-12-05T12:00:00.000Z', agora), 6)
  assert.equal(diasRestantes('2026-11-29T20:00:00.000Z', agora), 0)
  assert.equal(diasRestantes('2026-11-28T12:00:00.000Z', agora), 0)
})

test('textoPrazoLixeira', () => {
  const agora = new Date('2026-11-29T12:00:00.000Z')
  assert.equal(textoPrazoLixeira('2026-12-05T12:00:00.000Z', agora), 'Apagada de vez em 6 dias')
  assert.equal(textoPrazoLixeira('2026-11-30T12:00:00.000Z', agora), 'Apagada de vez em 1 dia')
  assert.equal(textoPrazoLixeira('2026-11-29T20:00:00.000Z', agora), 'Apagada de vez hoje')
})

test('textoEsvaziada: quantas saíram e quantas ficaram', () => {
  assert.equal(textoEsvaziada({ apagadas: 3, mantidas: 0 }), '3 tarefas apagadas de vez.')
  assert.equal(textoEsvaziada({ apagadas: 1, mantidas: 2 }), '1 tarefa apagada de vez. 2 ficaram (você não pode apagá-las).')
  assert.equal(textoEsvaziada({ apagadas: 0, mantidas: 1 }), 'Nenhuma tarefa apagada. 1 ficou (você não pode apagá-la).')
})
