import test from 'node:test'
import assert from 'node:assert/strict'
import { alvoDoTab, rotuloDoCampo } from '../src/lib/janela.js'

test('Tab no último volta ao primeiro; Shift+Tab no primeiro vai ao último', () => {
  assert.equal(alvoDoTab(2, 3, false), 0)
  assert.equal(alvoDoTab(0, 3, true), 2)
})

test('Tab no meio da lista fica com o navegador', () => {
  assert.equal(alvoDoTab(1, 3, false), null)
  assert.equal(alvoDoTab(1, 3, true), null)
  assert.equal(alvoDoTab(0, 3, false), null)
})

test('foco fora da lista entra pelo começo (Tab) ou pelo fim (Shift+Tab)', () => {
  assert.equal(alvoDoTab(-1, 4, false), 0)
  assert.equal(alvoDoTab(-1, 4, true), 3)
})

test('janela sem focáveis não move o foco', () => {
  assert.equal(alvoDoTab(-1, 0, false), null)
})

test('só o campo opcional ganha "(opcional)", uma vez só', () => {
  assert.equal(rotuloDoCampo('Objetivo', true), 'Objetivo (opcional)')
  assert.equal(rotuloDoCampo('Nome', false), 'Nome')
  assert.equal(rotuloDoCampo('Descrição (opcional)', 1), 'Descrição (opcional)')
  assert.equal(rotuloDoCampo(undefined, true), undefined)
})
