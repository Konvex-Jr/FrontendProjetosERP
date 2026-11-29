import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { destinoAviso, temAlerta, textoAviso } from '../src/lib/avisos.js'

const tarefa = { codigo: 't1', titulo: 'Revisar proposta', dataFim: '2026-11-25', projeto: { codigo: 'p1', nome: 'X' } }
const capacitacao = { codigo: 'c1', titulo: 'Git', data: '2026-11-25', hora: '19:00' }

describe('textoAviso', () => {
  it('tarefa recebida', () => {
    assert.equal(textoAviso({ tipo: 'tarefa_recebida', autor: { codigo: 'u', nome: 'Lia' }, tarefa }), 'Lia te deu “Revisar proposta”')
    assert.equal(textoAviso({ tipo: 'tarefa_recebida', autor: null, tarefa }), 'Você recebeu “Revisar proposta”')
  })
  it('aprovação (32a)', () => {
    const lia = { codigo: 'u', nome: 'Lia' }
    assert.equal(textoAviso({ tipo: 'tarefa_para_aprovar', autor: lia, tarefa }), 'Tarefa para aprovar: “Revisar proposta”, de Lia')
    assert.equal(textoAviso({ tipo: 'tarefa_para_aprovar', autor: null, tarefa }), 'Tarefa para aprovar: “Revisar proposta”')
    assert.equal(textoAviso({ tipo: 'tarefa_aprovada', autor: lia, tarefa }), 'Tarefa aprovada: “Revisar proposta”')
    assert.equal(textoAviso({ tipo: 'tarefa_devolvida', autor: lia, tarefa }), 'Tarefa devolvida: “Revisar proposta”, por Lia')
  })
  it('capacitação nova e próxima', () => {
    assert.equal(textoAviso({ tipo: 'capacitacao_nova', capacitacao }), 'Nova capacitação: Git, 25/11')
    assert.equal(textoAviso({ tipo: 'capacitacao_proxima', capacitacao }), 'Capacitação: Git, 25/11 às 19:00')
  })
  it('grupos de tarefas, singular e plural', () => {
    assert.equal(textoAviso({ tipo: 'tarefas_atrasadas', tarefas: [tarefa] }), '1 tarefa atrasada')
    assert.equal(textoAviso({ tipo: 'tarefas_atrasadas', tarefas: [tarefa, tarefa, tarefa] }), '3 tarefas atrasadas')
    assert.equal(textoAviso({ tipo: 'tarefas_a_vencer', tarefas: [tarefa] }), '1 tarefa a vencer')
    assert.equal(textoAviso({ tipo: 'tarefas_a_vencer', tarefas: [tarefa, tarefa] }), '2 tarefas a vencer')
  })
})

describe('destinoAviso', () => {
  it('cada tipo', () => {
    assert.equal(destinoAviso({ tipo: 'tarefa_recebida', tarefa }), '/tarefas?tarefa=t1')
    assert.equal(destinoAviso({ tipo: 'tarefa_aprovada', tarefa }), '/tarefas?tarefa=t1')
    assert.equal(destinoAviso({ tipo: 'tarefa_devolvida', tarefa }), '/tarefas?tarefa=t1')
    assert.equal(destinoAviso({ tipo: 'tarefa_para_aprovar', tarefa }), '/tarefas?tarefa=t1&projeto=p1')
    assert.equal(destinoAviso({ tipo: 'capacitacao_nova', capacitacao }), '/capacitacoes/c1')
    assert.equal(destinoAviso({ tipo: 'capacitacao_proxima', capacitacao }), '/capacitacoes/c1')
    assert.equal(destinoAviso({ tipo: 'tarefas_atrasadas', tarefas: [tarefa] }), null)
  })
})

describe('temAlerta', () => {
  it('só atrasadas (a sobrecarga saiu na 32b)', () => {
    assert.equal(temAlerta([{ tipo: 'tarefas_a_vencer', tarefas: [tarefa] }]), false)
    assert.equal(temAlerta([{ tipo: 'tarefas_atrasadas', tarefas: [tarefa] }]), true)
    assert.equal(temAlerta([{ tipo: 'sobrecarga', pessoas: [{}] }]), false)
    assert.equal(temAlerta(undefined), false)
  })
})
