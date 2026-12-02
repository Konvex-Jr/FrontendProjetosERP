import test from 'node:test'
import assert from 'node:assert/strict'
import {
  controleGoogleDaReuniao,
  estadoDoCartao,
  textoDoRetorno,
  textoGoogleDaReuniao,
  textoGravarNoGoogle,
  textoSituacaoAgenda,
} from '../src/lib/google.js'

test('textoDoRetorno traduz cada motivo', () => {
  assert.deepEqual(textoDoRetorno('ok'), { tipo: 'sucesso', texto: 'Google Agenda conectado.' })
  assert.deepEqual(textoDoRetorno('cancelado'), { tipo: 'aviso', texto: 'Conexão cancelada.' })
  assert.deepEqual(textoDoRetorno('outra_conta'), { tipo: 'erro', texto: 'Use a mesma conta do seu login no sistema.' })
  assert.deepEqual(textoDoRetorno('fora_do_dominio'), { tipo: 'erro', texto: 'Só contas da Konvex podem conectar.' })
  assert.deepEqual(textoDoRetorno('sem_permissao'), {
    tipo: 'erro',
    texto: 'Marque a permissão da agenda na tela do Google e tente de novo.',
  })
  assert.deepEqual(textoDoRetorno('expirado'), { tipo: 'erro', texto: 'O pedido expirou. Tente conectar de novo.' })
  assert.deepEqual(textoDoRetorno('falhou'), { tipo: 'erro', texto: 'Não foi possível conectar ao Google. Tente de novo.' })
})

test('textoDoRetorno devolve null para motivo desconhecido', () => {
  assert.equal(textoDoRetorno('xyz'), null)
  assert.equal(textoDoRetorno(''), null)
  assert.equal(textoDoRetorno(null), null)
  assert.equal(textoDoRetorno('toString'), null)
})

test('estadoDoCartao', () => {
  assert.equal(estadoDoCartao(null), 'oculto')
  assert.equal(estadoDoCartao({ disponivel: false }), 'oculto')
  assert.equal(estadoDoCartao({ disponivel: true, conectado: false }), 'desconectado')
  assert.equal(estadoDoCartao({ disponivel: true, conectado: true, email: 'a@b.c' }), 'conectado')
  assert.equal(estadoDoCartao({ disponivel: true, conectado: true, precisaReconectar: true }), 'reconectar')
  assert.equal(estadoDoCartao({ disponivel: true, conectado: false, precisaReconectar: true }), 'reconectar')
})

test('textoSituacaoAgenda', () => {
  assert.equal(textoSituacaoAgenda('ok', false), '')
  assert.equal(textoSituacaoAgenda('indisponivel', true), '')
  assert.equal(textoSituacaoAgenda('desconectado', false), 'Conecte seu Google Agenda no perfil para ver seus compromissos aqui.')
  assert.equal(textoSituacaoAgenda('desconectado', true), 'Conecte seu Google Agenda para ver os compromissos do Google.')
  assert.equal(textoSituacaoAgenda('reconectar', false), 'A conexão com o Google Agenda expirou. Conecte de novo no perfil.')
  assert.equal(textoSituacaoAgenda('sem_acesso', true), 'Esta pessoa não compartilha a agenda do Google com você.')
  assert.equal(textoSituacaoAgenda('falhou', false), 'Não foi possível ler o Google Agenda.')
  assert.equal(textoSituacaoAgenda('qualquer', false), '')
  assert.equal(textoSituacaoAgenda(undefined, false), '')
})

test('textoGoogleDaReuniao', () => {
  assert.equal(textoGoogleDaReuniao('falhou'), 'A reunião foi salva, mas não foi possível gravar no Google Agenda.')
  assert.equal(textoGoogleDaReuniao('falhou', true), 'A reunião foi excluída, mas o evento pode ter ficado no Google Agenda.')
  for (const g of ['gravada', 'excluida', 'sem_conexao', 'nao_gravada', 'indisponivel', undefined]) {
    assert.equal(textoGoogleDaReuniao(g), '')
  }
  // Evento que existe no Google e não foi atualizado (quem criou sem conexão, ou recurso desligado).
  const desatualizado = 'A reunião foi salva, mas o evento do Google Agenda não foi atualizado.'
  assert.equal(textoGoogleDaReuniao('sem_conexao', false, 'pendente'), desatualizado)
  assert.equal(textoGoogleDaReuniao('indisponivel', false, 'em_dia'), desatualizado)
  assert.equal(textoGoogleDaReuniao('sem_conexao', false, 'nunca'), '')
  assert.equal(textoGoogleDaReuniao('nao_gravada', false, 'pendente'), '')
  // Na exclusão a API só responde assim quando o evento existia.
  const ficou = 'A reunião foi excluída, mas o evento pode ter ficado no Google Agenda.'
  assert.equal(textoGoogleDaReuniao('sem_conexao', true), ficou)
  assert.equal(textoGoogleDaReuniao('indisponivel', true), ficou)
  for (const g of ['excluida', 'nao_gravada', undefined]) assert.equal(textoGoogleDaReuniao(g, true), '')
})

test('textoGravarNoGoogle', () => {
  assert.equal(
    textoGravarNoGoogle('sem_conexao'),
    'Não foi possível gravar: quem criou a reunião precisa conectar o Google Agenda no perfil.',
  )
  assert.equal(textoGravarNoGoogle('falhou'), 'Não foi possível gravar no Google Agenda.')
  assert.equal(textoGravarNoGoogle(undefined), 'Não foi possível gravar no Google Agenda.')
})

test('controleGoogleDaReuniao', () => {
  assert.equal(controleGoogleDaReuniao({ google: 'gravada', podeAlterar: true }), 'selo')
  assert.equal(controleGoogleDaReuniao({ google: 'gravada', podeAlterar: false }), 'selo')
  assert.equal(controleGoogleDaReuniao({ google: 'falhou', podeAlterar: true }), 'gravar')
  assert.equal(controleGoogleDaReuniao({ google: 'nao_gravada', podeAlterar: true }), 'gravar')
  assert.equal(controleGoogleDaReuniao({ google: 'falhou', podeAlterar: false }), 'nenhum')
  assert.equal(controleGoogleDaReuniao({ google: 'nao_gravada', podeAlterar: false }), 'nenhum')
  // Evento que já existe no Google e ficou desatualizado: nunca o botão antigo (criaria um segundo).
  assert.equal(controleGoogleDaReuniao({ google: 'sem_conexao', googleEstado: 'pendente', podeAlterar: true }), 'gravar')
  assert.equal(controleGoogleDaReuniao({ google: 'sem_conexao', googleEstado: 'pendente', podeAlterar: false }), 'nenhum')
  assert.equal(controleGoogleDaReuniao({ google: 'indisponivel', googleEstado: 'em_dia', podeAlterar: true }), 'gravar')
  assert.equal(controleGoogleDaReuniao({ google: 'sem_conexao', googleEstado: 'nunca', podeAlterar: true }), 'link')
  assert.equal(controleGoogleDaReuniao({ google: 'sem_conexao', podeAlterar: true }), 'link')
  assert.equal(controleGoogleDaReuniao({ google: 'indisponivel', podeAlterar: true }), 'link')
  assert.equal(controleGoogleDaReuniao({ podeAlterar: true }), 'link')
  assert.equal(controleGoogleDaReuniao(null), 'link')
})
