import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  cartoesResumo,
  dentroDaGrade,
  linhaDaFase,
  marcosDoCronograma,
  mesesDaGrade,
  nomesDosClientes,
  posicaoNaGrade,
  rotulosDasSemanas,
} from '../src/lib/cronogramaImpressao.js'

const semanas = ['2026-11-02', '2026-11-09', '2026-11-16', '2026-11-23'].map((segunda, i) => ({
  segunda,
  rotuloMes: i === 0 ? 'nov 2026' : '',
}))

test('posição em % da grade: início e fim inclusivos', () => {
  const p = posicaoNaGrade(semanas, '2026-11-09', '2026-11-15')
  assert.equal(p.esquerda, 25)
  assert.equal(Math.round(p.largura * 1000) / 1000, 25)
  assert.equal(posicaoNaGrade(semanas, null, '2026-11-15'), null)
  assert.equal(posicaoNaGrade([], '2026-11-09', '2026-11-15'), null)
})

test('posição corta o que sai da grade e mantém largura mínima de um dia', () => {
  const p = posicaoNaGrade(semanas, '2026-10-20', '2026-11-02')
  assert.equal(p.esquerda, 0)
  assert.ok(Math.abs(p.largura - 100 / 28) < 1e-9)
  const q = posicaoNaGrade(semanas, '2026-11-30', '2026-12-10')
  assert.equal(q.esquerda + q.largura, 100)
})

test('rótulos das semanas: de k em k conforme a largura disponível', () => {
  assert.deepEqual(rotulosDasSemanas(semanas, 400), ['02/11', '09/11', '16/11', '23/11'])
  assert.deepEqual(rotulosDasSemanas(semanas, 100), ['02/11', '', '16/11', ''])
})

test('meses da grade: quantas semanas cada um cobre', () => {
  const s = [...semanas, { segunda: '2026-11-30', rotuloMes: '' }, { segunda: '2026-12-07', rotuloMes: 'dez 2026' }]
  assert.deepEqual(mesesDaGrade(s), [
    { rotulo: 'nov 2026', n: 5 },
    { rotulo: 'dez 2026', n: 1 },
  ])
})

test('linha da fase: rótulo, nome, período e entrega, sem ponto médio', () => {
  const g = { fase: { nome: 'Tutores e serviços', entrega: 'Cadastros prontos' }, inicio: '2026-11-04', fim: '2027-02-17' }
  assert.deepEqual(linhaDaFase(g, 1), {
    rotulo: 'FASE 2',
    nome: 'Tutores e serviços',
    periodo: 'de 04/11 a 17/02',
    entrega: 'Cadastros prontos',
  })
  assert.deepEqual(linhaDaFase({ fase: null, inicio: null, fim: null }, -1), {
    rotulo: 'SEM FASE',
    nome: '',
    periodo: '',
    entrega: '',
  })
})

test('clientes só com nome e empresa, nunca telefone ou e-mail', () => {
  const t = nomesDosClientes([
    { nome: 'Ana', empresa: 'Padaria Sol', telefone: '11999990000', email: 'ana@x.com' },
    { nome: 'Bruno', telefone: '1133334444' },
  ])
  assert.equal(t, 'Ana (Padaria Sol), Bruno')
  assert.equal(nomesDosClientes([]), '')
  assert.equal(nomesDosClientes(undefined), '')
})

const c = {
  inicio: '2026-11-02',
  prazoFinal: '2026-11-27',
  conclusaoPrevista: '2026-12-01',
  folga: -2,
  esforco: { horas: 12.5, comHoras: 1, total: 3 },
  equipe: 1,
}

test('cartões do resumo: atraso e equipe no singular; sem esforço (horas saíram da tela)', () => {
  const k = cartoesResumo(c)
  assert.deepEqual(
    k.map(x => x.rotulo),
    ['Início', 'Prazo final', 'Conclusão prevista', 'Folga até o prazo', 'Equipe'],
  )
  assert.equal(k[0].valor, '02/11/2026')
  assert.equal(k[0].nota, 'seg')
  assert.equal(k[1].tipo, 'prazo')
  assert.equal(k[3].valor, '2 dias úteis de atraso')
  assert.equal(k[3].tipo, 'atraso')
  assert.equal(k[4].valor, '1 pessoa')
})

test('prazo final só em alerta depois de vencido', () => {
  assert.equal(cartoesResumo(c)[1].alerta, false)
  assert.equal(cartoesResumo(c, '2026-11-27')[1].alerta, false)
  assert.equal(cartoesResumo(c, '2026-11-28')[1].alerta, true)
  assert.equal(cartoesResumo({ ...c, prazoFinal: null }, '2026-11-28')[1].alerta, false)
})

test('cartões sem tarefas: traço e nota de sem tarefas', () => {
  const k = cartoesResumo({ ...c, conclusaoPrevista: null, folga: null, esforco: { horas: 0, comHoras: 0, total: 0 } })
  assert.equal(k[2].valor, '—')
  assert.equal(k[2].nota, 'sem tarefas ainda')
  assert.equal(k[3].valor, '—')
  assert.equal(k[3].nota, '')
})

test('marcos: prazo final e conclusão prevista, só os que existem', () => {
  assert.deepEqual(marcosDoCronograma(c), [
    { tipo: 'prazo', texto: 'Prazo final', data: '2026-11-27' },
    { tipo: 'conclusao', texto: 'Conclusão prevista', data: '2026-12-01' },
  ])
  assert.deepEqual(marcosDoCronograma({ prazoFinal: null, conclusaoPrevista: null }), [])
})

test('dentroDaGrade: hoje fora do período não ganha linha no PDF', () => {
  const semanas = [{ segunda: '2026-11-09' }, { segunda: '2026-11-16' }]
  assert.equal(dentroDaGrade(semanas, '2026-11-09'), true)
  assert.equal(dentroDaGrade(semanas, '2026-11-22'), true)
  assert.equal(dentroDaGrade(semanas, '2026-11-23'), false)
  assert.equal(dentroDaGrade(semanas, '2026-11-08'), false)
  assert.equal(dentroDaGrade([], '2026-11-10'), false)
})
