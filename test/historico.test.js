import assert from 'node:assert/strict'
import { test } from 'node:test'
import { linhaEvento, textoEvento } from '../src/lib/historico.js'

const ana = { codigo: 'a', nome: 'Ana Souza' }
const col = nome => ({ codigo: nome, nome })
const ev = (tipo, dados = {}, autor = ana) => ({ tipo, dados, autor, em: '2026-11-28T17:05:00.000Z' })

test('um texto para cada tipo', () => {
  const casos = [
    [ev('criada', { coluna: col('A fazer') }), 'Ana Souza criou a tarefa em A fazer'],
    [ev('movida', { colunaDe: col('A fazer'), colunaPara: col('Fazendo') }), 'Ana Souza moveu de A fazer para Fazendo'],
    [ev('enviada_analise', { colunaDe: col('Fazendo'), colunaPara: col('Em análise') }), 'Ana Souza enviou para análise'],
    [ev('aprovada'), 'Ana Souza aprovou'],
    [ev('devolvida', { colunaPara: col('Fazendo') }), 'Ana Souza devolveu para Fazendo'],
    [ev('concluida'), 'Ana Souza concluiu'],
    [ev('reaberta', { colunaPara: col('Fazendo') }), 'Ana Souza reabriu em Fazendo'],
    [
      ev('prazo', {
        antes: { dataInicio: '2026-12-01', dataFim: '2026-12-01' },
        depois: { dataInicio: '2026-12-01', dataFim: '2026-12-05' },
      }),
      'Ana Souza mudou o prazo de 01/12 para 05/12',
    ],
    [
      ev('responsaveis', { incluidos: [{ codigo: 'b', nome: 'Bia' }], retirados: [{ codigo: 'c', nome: 'Caio' }] }),
      'Ana Souza incluiu Bia e tirou Caio dos responsáveis',
    ],
    [ev('conclusao_corrigida', { antes: '2026-11-20', depois: '2026-11-18' }), 'Ana Souza corrigiu a conclusão para 18/11'],
    [ev('titulo', { antes: 'A', depois: 'B' }), 'Ana Souza mudou o título para “B”'],
    [ev('descricao', { antes: 'x', depois: 'y' }), 'Ana Souza editou a descrição'],
    [ev('checklist', { acao: 'marcado', texto: 'Item 1' }), 'Ana Souza marcou “Item 1” no checklist'],
    [ev('comentario', { acao: 'incluido', texto: 'Feito' }), 'Ana Souza comentou: “Feito”'],
    [ev('excluida'), 'Ana Souza mandou para a lixeira'],
    [ev('restaurada'), 'Ana Souza restaurou da lixeira'],
  ]
  for (const [e, esperado] of casos) assert.equal(textoEvento(e), esperado, e.tipo)
})

test('checklist: as outras ações', () => {
  assert.equal(textoEvento(ev('checklist', { acao: 'incluido', depois: 'Novo' })), 'Ana Souza incluiu “Novo” no checklist')
  assert.equal(textoEvento(ev('checklist', { acao: 'retirado', antes: 'Velho' })), 'Ana Souza tirou “Velho” do checklist')
  assert.equal(textoEvento(ev('checklist', { acao: 'renomeado', antes: 'A', depois: 'B' })), 'Ana Souza renomeou “A” para “B” no checklist')
  assert.equal(textoEvento(ev('checklist', { acao: 'desmarcado', texto: 'X' })), 'Ana Souza desmarcou “X” no checklist')
  assert.equal(
    textoEvento(ev('checklist', { acao: 'responsavel', texto: 'X', depois: { codigo: 'b', nome: 'Bia' } })),
    'Ana Souza passou “X” para Bia no checklist',
  )
})

test('sem autor = Sistema; coluna ou pessoa sumida = nome genérico', () => {
  assert.equal(textoEvento(ev('concluida', {}, null)), 'Sistema concluiu')
  assert.equal(
    textoEvento(ev('movida', { colunaDe: { codigo: 'x', nome: null }, colunaPara: col('B') })),
    'Ana Souza moveu de uma etapa removida para B',
  )
  assert.equal(textoEvento(ev('comentario', { acao: 'excluido', texto: 'Ops' })), 'Ana Souza apagou o comentário “Ops”')
})

test('linhaEvento: data e hora locais antes do texto', () => {
  const linha = linhaEvento(ev('aprovada'))
  assert.match(linha.quando, /^28\/11 \d{2}:05$/)
  assert.equal(linha.texto, 'Ana Souza aprovou')
})

test('cronograma (33a): fase, pronto quando, horas e dependências', () => {
  const t = (tipo, dados) => textoEvento({ tipo, dados, autor: { nome: 'Ana' } })
  assert.equal(t('fase', { antes: null, depois: 'f1' }), 'Ana mudou a fase')
  assert.equal(t('fase', { antes: 'f1', depois: null }), 'Ana tirou da fase')
  assert.equal(t('pronto_quando', { antes: null, depois: 'Site no ar' }), 'Ana mudou o pronto quando para “Site no ar”')
  assert.equal(t('horas', { antes: 2, depois: 2.5 }), 'Ana mudou as horas estimadas para 2,5 h')
  assert.equal(t('horas', { antes: 2, depois: null }), 'Ana apagou as horas estimadas')
  assert.equal(t('dependencias', { incluidas: ['a', 'b'], retiradas: [] }), 'Ana ligou 2 dependências')
  assert.equal(t('dependencias', { incluidas: [], retiradas: ['a'] }), 'Ana tirou uma dependência')
  assert.equal(t('dependencias', { incluidas: ['a'], retiradas: ['b'] }), 'Ana mudou as dependências')
  assert.equal(t('requisitos', { incluidos: ['a', 'b'], retirados: [] }), 'Ana ligou 2 requisitos')
  assert.equal(t('requisitos', { incluidos: [], retirados: ['a'] }), 'Ana tirou um requisito')
  assert.equal(t('requisitos', { incluidos: ['a'], retirados: ['b'] }), 'Ana mudou os requisitos')
})
