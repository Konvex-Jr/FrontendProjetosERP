import assert from 'node:assert/strict'
import { test } from 'node:test'
import { configuracoes, minhaConta, pessoas, rotuloStatus } from '../src/services/pessoas.js'
import { sessao } from '../src/services/api.js'

const capturar = async fn => {
  const original = globalThis.fetch
  const chamadas = []
  globalThis.fetch = async (url, init) => {
    chamadas.push({
      url: String(url),
      method: init.method,
      body: init.body ? JSON.parse(init.body) : undefined,
      token: init.headers['access-token'],
    })
    return { ok: true, status: 200, text: async () => '{}' }
  }
  try {
    await fn()
  } finally {
    globalThis.fetch = original
  }
  return chamadas
}

test('pessoas e configurações usam a sessão e a rota certa', async () => {
  sessao.salvar({ token: 'tk', refreshToken: 'rt' })
  const chamadas = await capturar(async () => {
    await pessoas.editar('p1', { nome: 'Ana', codigoArea: '', codigoCargo: 'c1' })
    await pessoas.alterarStatus('p1', 'inativo', '')
    await minhaConta.editarPerfil({ telefone: '', bio: 'Oi' })
    await configuracoes.salvarArea(null, { nome: 'Projetos' })
    await configuracoes.salvarCargo('c1', { nome: 'Assessor', ativo: false })
  })
  sessao.limpar()

  assert.deepEqual(
    chamadas.map(c => [c.method, c.url.replace(/^https?:\/\/[^/]+/, '')]),
    [
      ['PUT', '/usuarios/p1'],
      ['PATCH', '/usuarios/p1/status'],
      ['PUT', '/auth/perfil'],
      ['POST', '/areas'],
      ['PUT', '/cargos/c1'],
    ],
  )
  assert.ok(chamadas.every(c => c.token === 'tk'))
  // Campo vazio vira null (a API limpa o valor); data de saída vazia não é enviada.
  assert.deepEqual(chamadas[0].body, { nome: 'Ana', codigoArea: null, codigoCargo: 'c1' })
  assert.deepEqual(chamadas[1].body, { status: 'inativo' })
  assert.deepEqual(chamadas[2].body, { telefone: null, bio: 'Oi' })
})

test('rótulos de status', () => {
  assert.equal(rotuloStatus('trainee'), 'Trainee')
  assert.equal(rotuloStatus(undefined), '—')
})

test('trocar a senha guarda a sessão nova que a API devolve', async () => {
  sessao.salvar({ token: 'velho', refreshToken: 'rt-velho' })
  const geracao = sessao.geracao
  const original = globalThis.fetch
  globalThis.fetch = async () => ({
    ok: true,
    status: 200,
    text: async () => JSON.stringify({ message: 'Senha alterada.', token: 'novo', refreshToken: 'rt-novo' }),
  })
  try {
    const r = await minhaConta.trocarSenha('Atual@123', 'Nova@1234')
    assert.equal(r.message, 'Senha alterada.')
  } finally {
    globalThis.fetch = original
  }
  assert.equal(sessao.token, 'novo')
  assert.equal(sessao.refreshToken, 'rt-novo')
  // Mesma pessoa: as respostas em andamento seguem valendo.
  assert.equal(sessao.geracao, geracao)
  sessao.limpar()
})

test('trocar a senha numa API antiga (sem sessão na resposta) mantém a sessão atual', async () => {
  sessao.salvar({ token: 'tk', refreshToken: 'rt' })
  const original = globalThis.fetch
  globalThis.fetch = async () => ({ ok: true, status: 200, text: async () => '{"message":"Senha alterada."}' })
  try {
    await minhaConta.trocarSenha('Atual@123', 'Nova@1234')
  } finally {
    globalThis.fetch = original
  }
  assert.equal(sessao.token, 'tk')
  assert.equal(sessao.refreshToken, 'rt')
  sessao.limpar()
})

test('trocar a senha não religa a sessão se a aba saiu enquanto a API respondia', async () => {
  sessao.salvar({ token: 'tk', refreshToken: 'rt' })
  const original = globalThis.fetch
  const chamadas = []
  globalThis.fetch = async (url, init) => {
    chamadas.push({ url: String(url), body: init.body ? JSON.parse(init.body) : undefined, credentials: init.credentials })
    if (String(url).endsWith('/auth/senha')) {
      // A sessão expira (ou a pessoa sai) antes de a resposta chegar.
      sessao.limpar()
      return {
        ok: true,
        status: 200,
        text: async () => JSON.stringify({ message: 'Senha alterada.', token: 'novo', refreshToken: 'rt-novo' }),
      }
    }
    return { ok: true, status: 200, text: async () => '{}' }
  }
  try {
    await minhaConta.trocarSenha('Atual@123', 'Nova@1234')
    await new Promise(r => setTimeout(r, 0))
  } finally {
    globalThis.fetch = original
  }
  assert.equal(sessao.ativa, false)
  // A sessão que sobrou sem dono é revogada, sem mandar o cookie de lembrete.
  const saida = chamadas.find(c => c.url.endsWith('/auth/logout'))
  assert.deepEqual(saida?.body, { refreshToken: 'rt-novo' })
  assert.equal(saida?.credentials, 'omit')
  // A troca de senha leva o cookie (a API refaz o lembrete deste navegador).
  assert.equal(chamadas.find(c => c.url.endsWith('/auth/senha')).credentials, 'include')
})
