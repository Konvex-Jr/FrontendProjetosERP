import assert from 'node:assert/strict'
import { test } from 'node:test'
import { comContagem, contagemPorPessoa, ordenarPorLivre, resumoOcupacao, textoContagem } from '../src/lib/ocupacao.js'

const c = (extra = {}) => ({ codigoUsuario: 'u', nome: 'U', abertas: 0, vencem: 0, atrasadas: 0, emAnalise: 0, projetos: 0, ...extra })

test('textoContagem: abertas e atrasadas, no singular e no plural', () => {
  assert.equal(textoContagem(c({ abertas: 7, atrasadas: 1 })), '7 abertas, 1 atrasada')
  assert.equal(textoContagem(c({ abertas: 1 })), '1 aberta')
  assert.equal(textoContagem(c({ atrasadas: 2 })), '2 atrasadas')
})

test('textoContagem: tudo zero = Livre; sem dado = travessão', () => {
  assert.equal(textoContagem(c()), 'Livre')
  assert.equal(textoContagem(null), '—')
})

test('ordenarPorLivre: menos abertas, depois menos que vencem, depois nome', () => {
  const lista = [
    c({ nome: 'Caio', abertas: 3 }),
    c({ nome: 'Bia', abertas: 1, vencem: 1 }),
    c({ nome: 'Ana', abertas: 1 }),
    c({ nome: 'Duda' }),
  ]
  assert.deepEqual(
    ordenarPorLivre(lista).map(x => x.nome),
    ['Duda', 'Ana', 'Bia', 'Caio'],
  )
})

test('contagemPorPessoa e comContagem', () => {
  const mapa = contagemPorPessoa([c({ codigoUsuario: 'a', abertas: 2 })])
  assert.equal(mapa.a.abertas, 2)
  assert.deepEqual(
    comContagem(
      [
        { id: 'a', nome: 'Ana' },
        { id: 'b', nome: 'Bia' },
      ],
      mapa,
    ).map(u => [u.nome, u.detalhe]),
    [
      ['Ana', '2 abertas'],
      ['Bia', undefined],
    ],
  )
  assert.deepEqual(contagemPorPessoa(null), {})
})

test('resumoOcupacao: livres (até 5, menos abertas) e quem tem atrasadas', () => {
  const lista = [
    c({ codigoUsuario: 'a', nome: 'Ana', abertas: 4, atrasadas: 2 }),
    c({ codigoUsuario: 'b', nome: 'Bia' }),
    c({ codigoUsuario: 'c', nome: 'Caio', abertas: 1, atrasadas: 1 }),
  ]
  const r = resumoOcupacao(lista)
  assert.deepEqual(
    r.livres.map(x => x.nome),
    ['Bia', 'Caio', 'Ana'],
  )
  assert.deepEqual(
    r.comAtrasadas.map(x => x.nome),
    ['Ana', 'Caio'],
  )
  assert.deepEqual(resumoOcupacao(null), { livres: [], comAtrasadas: [] })
})
