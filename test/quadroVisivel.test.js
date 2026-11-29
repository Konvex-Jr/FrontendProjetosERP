import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CARTOES_POR_VEZ, cartoesVisiveis } from '../src/lib/quadroVisivel.js'

const cartoes = n => Array.from({ length: n }, (_, i) => ({ id: `t${i}` }))

test('20 por vez', () => assert.equal(CARTOES_POR_VEZ, 20))

test('cartoesVisiveis: corta e conta o resto', () => {
  const r = cartoesVisiveis(cartoes(45), 20)
  assert.equal(r.visiveis.length, 20)
  assert.equal(r.restantes, 25)
  assert.equal(r.visiveis[19].id, 't19')
  assert.deepEqual([cartoesVisiveis(cartoes(45), 40).visiveis.length, cartoesVisiveis(cartoes(45), 40).restantes], [40, 5])
  assert.deepEqual([cartoesVisiveis(cartoes(10), 20).visiveis.length, cartoesVisiveis(cartoes(10), 20).restantes], [10, 0])
})

test('cartoesVisiveis: sem quantidade usa 20', () => {
  assert.equal(cartoesVisiveis(cartoes(30)).visiveis.length, 20)
})
