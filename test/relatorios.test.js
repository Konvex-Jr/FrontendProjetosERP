import test from 'node:test'
import assert from 'node:assert/strict'
import { antesDoHistorico, csvContribuicao, textoNumero, tomDaCelula } from '../src/lib/relatorios.js'

const linha = {
  codigo: 'a',
  nome: 'Ana Souza',
  concluidas: 3,
  comAtraso: 1,
  noPrazo: 67,
  horasEstimadas: null,
  projetos: 2,
  liderou: 1,
  deuCapacitacao: 0,
  assistiu: 4,
}

test('CSV da contribuição: BOM, cabeçalho, nulo vazio e separador ;', () => {
  const csv = csvContribuicao([linha])
  assert.ok(csv.startsWith('﻿'))
  const [cabecalho, primeira] = csv.slice(1).split('\r\n')
  assert.equal(cabecalho, 'Pessoa;Concluídas;Com atraso;No prazo (%);Horas estimadas;Projetos;Liderou;Deu capacitação;Assistiu')
  assert.equal(primeira, 'Ana Souza;3;1;67;;2;1;0;4')
})

test('CSV escapa nome com ; ou aspas', () => {
  const csv = csvContribuicao([{ ...linha, nome: 'Ana "Nina"; Souza' }])
  assert.equal(csv.slice(1).split('\r\n')[1].split(';')[0], '"Ana ""Nina""')
  assert.ok(csv.includes('"Ana ""Nina""; Souza";3'))
})

test('número nulo vira travessão', () => {
  assert.equal(textoNumero(null), '–')
  assert.equal(textoNumero(undefined), '–')
  assert.equal(textoNumero(0), '0')
  assert.equal(textoNumero(12), '12')
})

test('tom da célula de 0 a 4', () => {
  assert.equal(tomDaCelula(0, 10), 0)
  assert.equal(tomDaCelula(null, 10), 0)
  assert.equal(tomDaCelula(10, 10), 4)
  assert.equal(tomDaCelula(1, 10), 1)
  assert.equal(tomDaCelula(5, 0), 0)
})

test('nota do histórico para períodos antes de 29/11/2026', () => {
  assert.equal(antesDoHistorico('2026-11-28'), true)
  assert.equal(antesDoHistorico('2026-11-29'), false)
})
