import assert from 'node:assert/strict'
import { test } from 'node:test'
import { guardarPreferencia, lerPreferencia } from '../src/lib/preferenciasTela.js'
import { definirPessoa } from '../src/lib/memoriasDaAba.js'

test('preferência é da pessoa: outra pessoa lê o padrão', () => {
  definirPessoa('a')
  guardarPreferencia('a', 'periodo', { tipo: 'mes' })
  assert.deepEqual(lerPreferencia('a', 'periodo', null), { tipo: 'mes' })
  assert.equal(lerPreferencia('b', 'periodo', 'padrao'), 'padrao')
})

test('trocar de pessoa apaga as preferências', () => {
  definirPessoa('a')
  guardarPreferencia('a', 'arquivadas', true)
  definirPessoa('b')
  assert.equal(lerPreferencia('a', 'arquivadas', false), false)
})

test('sem pessoa não guarda', () => {
  guardarPreferencia(null, 'x', 1)
  assert.equal(lerPreferencia(null, 'x', 0), 0)
})
