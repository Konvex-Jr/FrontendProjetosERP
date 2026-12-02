import test from 'node:test'
import assert from 'node:assert/strict'
import { erroNascimento, fraseParabens, mesDiaDe, textoAniversario, tituloParabens } from '../src/lib/aniversario.js'

test('textoAniversario escreve dia e mês por extenso', () => {
  assert.equal(textoAniversario('03-15'), '15 de março')
  assert.equal(textoAniversario('12-01'), '1º de dezembro')
  assert.equal(textoAniversario('02-29'), '29 de fevereiro')
})

test('textoAniversario devolve vazio para valor estranho', () => {
  assert.equal(textoAniversario(''), '')
  assert.equal(textoAniversario(null), '')
  assert.equal(textoAniversario('13-01'), '')
  assert.equal(textoAniversario('2001-03-15'), '')
})

test('mesDiaDe tira o ano da data completa', () => {
  assert.equal(mesDiaDe('2001-03-15'), '03-15')
  assert.equal(mesDiaDe('2001-03-15T00:00:00.000Z'), '03-15')
  assert.equal(mesDiaDe(null), '')
})

const bia = { codigo: 'b', nome: 'Bia Barros' }
const caio = { codigo: 'c', nome: 'Caio Costa' }

test('tituloParabens fala com o aniversariante pelo primeiro nome', () => {
  assert.equal(tituloParabens([bia], 'b'), 'Parabéns, Bia!')
})

test('tituloParabens apresenta o aniversariante aos outros', () => {
  assert.equal(tituloParabens([bia], 'c'), 'Hoje é aniversário de Bia Barros')
})

test('tituloParabens com vários e sem ninguém', () => {
  assert.equal(tituloParabens([bia, caio], 'x'), 'Aniversariantes de hoje')
  assert.equal(tituloParabens([], 'x'), '')
  assert.equal(tituloParabens(null, 'x'), '')
})

test('fraseParabens muda quando a pessoa está entre os aniversariantes', () => {
  assert.equal(fraseParabens([bia], 'b'), 'A Konvex deseja um ótimo dia para você.')
  assert.equal(fraseParabens([bia], 'c'), 'Aproveite para dar os parabéns.')
  assert.equal(fraseParabens([bia, caio], 'c'), 'Hoje o dia também é seu. Parabéns!')
  assert.equal(fraseParabens([bia, caio], 'x'), 'Aproveite para dar os parabéns.')
})

test('erroNascimento exige data, no passado, entre 14 e 100 anos', () => {
  const hoje = '2026-12-02'
  assert.equal(erroNascimento('', hoje), 'Informe a sua data de nascimento.')
  assert.equal(erroNascimento('2026-12-02', hoje), 'A data de nascimento precisa estar no passado.')
  assert.equal(erroNascimento('2027-01-01', hoje), 'A data de nascimento precisa estar no passado.')
  assert.equal(erroNascimento('2012-12-03', hoje), 'Confira o ano da data de nascimento.') // 13 anos
  assert.equal(erroNascimento('2012-12-02', hoje), '') // 14 hoje
  assert.equal(erroNascimento('1926-12-02', hoje), '') // 100 hoje
  assert.equal(erroNascimento('1925-12-02', hoje), 'Confira o ano da data de nascimento.') // 101
  assert.equal(erroNascimento('2001-03-15', hoje), '')
})
