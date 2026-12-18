import test from 'node:test'
import assert from 'node:assert/strict'
import { corDaSituacao, textoVagasLivres } from '../src/lib/situacao.js'

test('cor da situação pela tabela da proposta', () => {
  assert.equal(corDaSituacao('pendente'), 'cinza')
  assert.equal(corDaSituacao('arquivado'), 'cinza')
  assert.equal(corDaSituacao('em_execucao'), 'azul')
  assert.equal(corDaSituacao('andamento'), 'azul')
  assert.equal(corDaSituacao('atencao'), 'amarelo')
  assert.equal(corDaSituacao('analise'), 'roxo')
  assert.equal(corDaSituacao('bloqueado'), 'roxo')
  assert.equal(corDaSituacao('concluido'), 'verde')
  assert.equal(corDaSituacao('concluida'), 'verde')
  assert.equal(corDaSituacao('ativo'), 'verde')
  assert.equal(corDaSituacao('atrasada'), 'vermelho')
})

test('situação desconhecida ou vazia fica cinza', () => {
  assert.equal(corDaSituacao('qualquer'), 'cinza')
  assert.equal(corDaSituacao(undefined), 'cinza')
})

test('vagas livres: o que sobra, nunca negativo, singular', () => {
  assert.equal(textoVagasLivres(10, 0), '10 de 10 vagas livres')
  assert.equal(textoVagasLivres(10, 4), '6 de 10 vagas livres')
  assert.equal(textoVagasLivres(2, 3), '0 de 2 vagas livres')
  assert.equal(textoVagasLivres(1, 0), '1 de 1 vaga livre')
})
