// Teste de invasão de 18/12/2026: o site não mandava HSTS nem política de conteúdo. Estes testes guardam
// o que foi posto no nginx.conf e a condição para a política valer (nenhum script em linha no index.html).
import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'

const ler = caminho => readFileSync(new URL(`../${caminho}`, import.meta.url), 'utf8')
const nginx = ler('nginx.conf')
const OBRIGATORIOS = [
  'X-Content-Type-Options',
  'X-Frame-Options',
  'Referrer-Policy',
  'Strict-Transport-Security',
  'Content-Security-Policy',
  'Permissions-Policy',
]

/** Blocos `{ ... }` do nginx.conf que têm algum add_header (o servidor e cada location). */
function blocosComCabecalho() {
  const blocos = []
  const pilha = []
  nginx.split('\n').forEach(linha => {
    const limpa = linha.replace(/#.*$/, '')
    // Abre bloco a linha que termina em `{` (o `{8}` da expressão de /assets/ não conta); fecha a que é só `}`.
    if (limpa.trimEnd().endsWith('{')) pilha.push({ nome: limpa.trim(), cabecalhos: [] })
    const m = /add_header\s+(\S+)/.exec(limpa)
    if (m && pilha.length) pilha[pilha.length - 1].cabecalhos.push(m[1])
    if (limpa.trim() === '}') {
      const bloco = pilha.pop()
      if (bloco?.cabecalhos.length) blocos.push(bloco)
    }
  })
  return blocos
}

test('todo bloco do nginx com add_header repete os cabeçalhos de segurança', () => {
  // O nginx não herda add_header de cima quando o location tem o seu: esquecer um deles tira a proteção daquela rota.
  const blocos = blocosComCabecalho()
  assert.ok(blocos.length >= 5)
  for (const bloco of blocos) for (const nome of OBRIGATORIOS) assert.ok(bloco.cabecalhos.includes(nome), `${bloco.nome} sem ${nome}`)
})

test('a política de conteúdo só aceita script do próprio site', () => {
  const csp = /set \$csp "([^"]+)"/.exec(nginx)?.[1] ?? ''
  const diretiva = nome =>
    csp
      .split(';')
      .map(d => d.trim())
      .find(d => d.startsWith(nome + ' ')) ?? ''
  assert.equal(diretiva('script-src'), "script-src 'self'")
  assert.equal(diretiva('object-src'), "object-src 'none'")
  assert.equal(diretiva('frame-ancestors'), "frame-ancestors 'none'")
  assert.equal(diretiva('connect-src'), "connect-src 'self'")
  assert.equal(diretiva('base-uri'), "base-uri 'self'")
  assert.ok(!/unsafe-eval/.test(csp))
})

test('o nginx não anuncia a versão', () => {
  assert.match(nginx, /^\s*server_tokens off;/m)
})

test('o index.html não tem script em linha (a política o barraria)', () => {
  const scripts = [...ler('index.html').matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)]
  assert.ok(scripts.length >= 2)
  for (const [, atributos, corpo] of scripts) {
    assert.match(atributos, /\bsrc=/)
    assert.equal(corpo.trim(), '')
  }
  assert.ok(existsSync(new URL('../public/tema.js', import.meta.url)))
})
