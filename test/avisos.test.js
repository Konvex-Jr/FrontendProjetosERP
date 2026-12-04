import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  destinoAcao,
  detalheAcao,
  destinoAviso,
  fraseEquipe,
  fraseNovidade,
  haQuanto,
  seloAcao,
  textoLimiteSobrecarga,
  textoNumero,
  tituloAcao,
} from '../src/lib/avisos.js'
import { avisos } from '../src/services/avisos.js'
import { sessao } from '../src/services/api.js'

const tarefa = (titulo = 'Ata') => ({ codigo: 't1', titulo, dataFim: '2026-11-25', projeto: { codigo: 'p1', nome: 'Projeto Alfa' } })
const capacitacao = { codigo: 'c1', titulo: 'Excel', data: '2026-12-03', hora: '14:00' }
const bia = { codigo: 'u1', nome: 'Bia', foto: null }
const caio = { codigo: 'u2', nome: 'Caio', foto: null }

const textos = []
const guardar = t => (textos.push(t), t)

describe('seloAcao', () => {
  it('atrasada no singular e no plural, em vermelho', () => {
    assert.deepEqual(guardar(seloAcao({ motivo: 'atrasada', dias: 1, tarefa: tarefa() })), { texto: 'Atrasada há 1 dia', tom: 'perigo' })
    assert.deepEqual(guardar(seloAcao({ motivo: 'atrasada', dias: 3, tarefa: tarefa() })), { texto: 'Atrasada há 3 dias', tom: 'perigo' })
  })
  it('para aprovar, vence hoje e vence amanhã', () => {
    assert.deepEqual(guardar(seloAcao({ motivo: 'para_aprovar', tarefa: tarefa() })), { texto: 'Para aprovar', tom: 'info' })
    assert.deepEqual(guardar(seloAcao({ motivo: 'vence_hoje', tarefa: tarefa() })), { texto: 'Vence hoje', tom: 'alerta' })
    assert.deepEqual(guardar(seloAcao({ motivo: 'vence_amanha', tarefa: tarefa() })), { texto: 'Vence amanhã', tom: 'info' })
  })
  it('capacitação hoje e amanhã', () => {
    assert.equal(guardar(seloAcao({ motivo: 'capacitacao', quando: 'hoje', capacitacao })).texto, 'Capacitação hoje')
    assert.equal(guardar(seloAcao({ motivo: 'capacitacao', quando: 'amanha', capacitacao })).texto, 'Capacitação amanhã')
  })
})

describe('tituloAcao', () => {
  it('tarefa ou capacitação', () => {
    assert.equal(tituloAcao({ motivo: 'vence_hoje', tarefa: tarefa('Revisar proposta') }), 'Revisar proposta')
    assert.equal(tituloAcao({ motivo: 'capacitacao', quando: 'hoje', capacitacao }), 'Excel')
  })
})

describe('fraseNovidade', () => {
  it('tarefa recebida, com e sem autor', () => {
    assert.equal(guardar(fraseNovidade({ tipo: 'tarefa_recebida', autor: bia, tarefa: tarefa() })), 'Bia passou a tarefa "Ata" para você')
    assert.equal(guardar(fraseNovidade({ tipo: 'tarefa_recebida', autor: null, tarefa: tarefa() })), 'Você recebeu a tarefa "Ata"')
  })
  it('aprovação', () => {
    assert.equal(guardar(fraseNovidade({ tipo: 'tarefa_aprovada', autor: caio, tarefa: tarefa('Logo novo') })), 'Caio aprovou "Logo novo"')
    assert.equal(
      guardar(fraseNovidade({ tipo: 'tarefa_devolvida', autor: caio, tarefa: tarefa('Logo novo') })),
      'Caio devolveu "Logo novo"',
    )
    assert.equal(guardar(fraseNovidade({ tipo: 'tarefa_para_aprovar', autor: bia, tarefa: tarefa('X') })), 'Bia pediu aprovação de "X"')
    assert.equal(guardar(fraseNovidade({ tipo: 'tarefa_aprovada', autor: null, tarefa: tarefa('X') })), 'A tarefa "X" foi aprovada')
    assert.equal(guardar(fraseNovidade({ tipo: 'tarefa_devolvida', autor: null, tarefa: tarefa('X') })), 'A tarefa "X" foi devolvida')
    assert.equal(guardar(fraseNovidade({ tipo: 'tarefa_para_aprovar', autor: null, tarefa: tarefa('X') })), 'Pedido de aprovação de "X"')
  })
  it('capacitação nova com data e hora curta', () => {
    assert.equal(guardar(fraseNovidade({ tipo: 'capacitacao_nova', autor: caio, capacitacao })), 'Capacitação nova: Excel, 03/12 às 14h')
    assert.equal(
      fraseNovidade({ tipo: 'capacitacao_nova', capacitacao: { ...capacitacao, hora: '09:30' } }),
      'Capacitação nova: Excel, 03/12 às 9h30',
    )
    assert.equal(fraseNovidade({ tipo: 'capacitacao_nova', capacitacao: { ...capacitacao, hora: null } }), 'Capacitação nova: Excel, 03/12')
  })
})

describe('fraseEquipe', () => {
  it('singular e plural', () => {
    assert.equal(guardar(fraseEquipe({ nome: 'Caio', carga: 9 })), 'Caio está com 9 tarefas abertas nesta semana')
    assert.equal(guardar(fraseEquipe({ nome: 'Caio', carga: 1 })), 'Caio está com 1 tarefa aberta nesta semana')
  })
})

describe('haQuanto', () => {
  const agora = new Date(2026, 10, 30, 15, 0)
  const antes = ms => new Date(agora.getTime() - ms).toISOString()
  it('agora, minutos e horas', () => {
    assert.equal(guardar(haQuanto(antes(20e3), agora)), 'agora')
    assert.equal(guardar(haQuanto(antes(5 * 60e3), agora)), 'há 5 min')
    assert.equal(guardar(haQuanto(antes(2 * 3600e3 + 60e3), agora)), 'há 2 h')
  })
  it('ontem e data', () => {
    assert.equal(guardar(haQuanto(new Date(2026, 10, 29, 9, 0).toISOString(), agora)), 'ontem')
    assert.equal(guardar(haQuanto(new Date(2026, 10, 25, 9, 0).toISOString(), agora)), '25/11')
  })
})

describe('detalheAcao', () => {
  const agora = new Date(2026, 10, 30, 15, 0)
  it('projeto, quem enviou e hora da capacitação', () => {
    assert.equal(guardar(detalheAcao({ motivo: 'vence_hoje', tarefa: tarefa() }, agora)), 'Projeto Alfa')
    const pedidoEm = new Date(2026, 10, 30, 14, 0).toISOString()
    assert.equal(guardar(detalheAcao({ motivo: 'para_aprovar', pedidoPor: bia, pedidoEm, tarefa: tarefa() }, agora)), 'Bia enviou há 1 h')
    assert.equal(guardar(detalheAcao({ motivo: 'capacitacao', quando: 'hoje', capacitacao }, agora)), 'às 14h')
  })
})

describe('destinos', () => {
  it('itens de "Precisa de você"', () => {
    assert.equal(destinoAcao({ motivo: 'atrasada', dias: 2, tarefa: tarefa() }), '/tarefas?tarefa=t1')
    assert.equal(destinoAcao({ motivo: 'vence_hoje', tarefa: tarefa() }), '/tarefas?tarefa=t1')
    assert.equal(destinoAcao({ motivo: 'para_aprovar', tarefa: tarefa() }), '/tarefas?tarefa=t1&projeto=p1')
    assert.equal(destinoAcao({ motivo: 'capacitacao', quando: 'hoje', capacitacao }), '/capacitacoes/c1')
  })
  it('novidades', () => {
    assert.equal(destinoAviso({ tipo: 'tarefa_recebida', tarefa: tarefa() }), '/tarefas?tarefa=t1')
    assert.equal(destinoAviso({ tipo: 'tarefa_aprovada', tarefa: tarefa() }), '/tarefas?tarefa=t1')
    assert.equal(destinoAviso({ tipo: 'tarefa_devolvida', tarefa: tarefa() }), '/tarefas?tarefa=t1')
    assert.equal(destinoAviso({ tipo: 'tarefa_para_aprovar', tarefa: tarefa() }), '/tarefas?tarefa=t1&projeto=p1')
    assert.equal(destinoAviso({ tipo: 'capacitacao_nova', capacitacao }), '/capacitacoes/c1')
  })
})

describe('textoNumero', () => {
  it('vazio, número e 99+', () => {
    assert.equal(textoNumero(0), '')
    assert.equal(textoNumero(undefined), '')
    assert.equal(textoNumero(7), '7')
    assert.equal(textoNumero(99), '99')
    assert.equal(textoNumero(100), '99+')
  })
})

describe('sem ponto médio', () => {
  it('nenhum texto tem "·"', () => {
    assert.ok(textos.length > 10)
    for (const t of textos) assert.ok(!JSON.stringify(t).includes('·'), t)
  })
})

describe('limite de sobrecarga', () => {
  it('singular com 1, plural nos outros', () => {
    assert.equal(textoLimiteSobrecarga(1), 'Sobrecarga: mais de 1 tarefa aberta na semana')
    assert.equal(textoLimiteSobrecarga(8), 'Sobrecarga: mais de 8 tarefas abertas na semana')
  })
})

describe('aprovar pelo painel', () => {
  it('manda statusEsperado analise (painel velho não conclui tarefa que saiu de análise)', async () => {
    const original = globalThis.fetch
    const chamadas = []
    globalThis.fetch = async (url, init) => {
      chamadas.push({ url: String(url).replace(/^https?:\/\/[^/]+/, ''), method: init.method, body: JSON.parse(init.body) })
      return { ok: true, status: 200, text: async () => '{}' }
    }
    sessao.salvar({ token: 'tk', refreshToken: 'rt' })
    try {
      await avisos.aprovar('t9')
    } finally {
      globalThis.fetch = original
      sessao.limpar()
    }
    assert.deepEqual(chamadas, [{ url: '/tarefas/t9/status', method: 'PATCH', body: { status: 'concluida', statusEsperado: 'analise' } }])
  })
})

it('pedido de período (34a): item de ação leva ao perfil de quem pediu', () => {
  const item = {
    motivo: 'periodo_para_aprovar',
    pessoa: { codigo: 'u1', nome: 'Bia Barros', foto: null },
    pedido: {
      codigo: 'p1',
      area: { codigo: 'a', nome: 'Execução' },
      cargo: { codigo: 'c', nome: 'Assessor' },
      inicio: '2025-03-01',
      fim: '2025-09-01',
    },
  }
  assert.deepEqual(seloAcao(item), { texto: 'Aprovar período', tom: 'info' })
  assert.equal(tituloAcao(item), 'Bia Barros')
  assert.equal(detalheAcao(item), 'Assessor de Execução, de 01/03/2025 a 01/09/2025')
  assert.equal(destinoAcao(item), '/perfil/u1')
  assert.equal(detalheAcao({ ...item, pedido: { ...item.pedido, cargo: null } }), 'Execução, de 01/03/2025 a 01/09/2025')
})

it('pedido de período (34a): novidades de aprovado e recusado levam ao próprio perfil', () => {
  const pedido = { codigo: 'p1', area: { codigo: 'a', nome: 'Execução' }, cargo: null, inicio: '2025-03-01', fim: '2025-09-01' }
  assert.equal(fraseNovidade({ tipo: 'periodo_aprovado', pedido }), 'Seu período em Execução foi aprovado')
  assert.equal(
    fraseNovidade({ tipo: 'periodo_recusado', pedido, motivo: 'As datas não batem' }),
    'Seu pedido de período em Execução foi recusado: As datas não batem',
  )
  assert.equal(fraseNovidade({ tipo: 'periodo_recusado', pedido }), 'Seu pedido de período em Execução foi recusado')
  assert.equal(destinoAviso({ tipo: 'periodo_aprovado', pedido }), '/perfil')
})

describe('avisos do certificado (sessão 36)', () => {
  const lote = { codigo: 'l1', projeto: 'Site' }
  it('frase', () => {
    assert.equal(fraseNovidade({ tipo: 'certificados_para_assinar', lote }), 'Certificados do projeto Site para assinar')
    assert.equal(fraseNovidade({ tipo: 'certificado_disponivel', lote }), 'Seu certificado do projeto Site está disponível')
  })
  it('destino: presidente vai ao lote, pessoa ao perfil', () => {
    assert.equal(destinoAviso({ tipo: 'certificados_para_assinar', lote }), '/certificados/l1')
    assert.equal(destinoAviso({ tipo: 'certificado_disponivel', lote }), '/perfil')
  })
})
