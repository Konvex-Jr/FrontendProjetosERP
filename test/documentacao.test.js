import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'

const RAIZ = new URL('../', import.meta.url).pathname
const docs = [
  'README.md',
  'CONTRIBUTING.md',
  'SECURITY.md',
  ...readdirSync(join(RAIZ, 'docs'))
    .filter(n => n.endsWith('.md'))
    .map(n => `docs/${n}`),
]

test('links e imagens da documentação apontam para arquivos que existem', () => {
  const quebrados = docs.flatMap(doc => {
    const texto = readFileSync(join(RAIZ, doc), 'utf8')
    return [...texto.matchAll(/\]\(([^)\s]+)\)|src="([^"]+)"/g)]
      .map(m => (m[1] ?? m[2]).split('#')[0])
      .filter(alvo => alvo && !/^[a-z]+:/.test(alvo) && !existsSync(join(RAIZ, dirname(doc), alvo)))
      .map(alvo => `${doc}: ${alvo}`)
  })
  assert.deepEqual(quebrados, [])
})
