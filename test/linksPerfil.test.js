import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cartoesDeLinks } from '../src/lib/linksPerfil.js'

test('cartoesDeLinks só traz os links preenchidos', () => {
  const cartoes = cartoesDeLinks({ githubUrl: 'https://github.com/ana', linkedinUrl: '' })
  assert.equal(cartoes.length, 1)
  assert.deepEqual(cartoes[0], { tipo: 'github', rotulo: 'GitHub', url: 'https://github.com/ana', texto: 'github.com/ana' })
  assert.deepEqual(cartoesDeLinks({}), [])
  assert.deepEqual(cartoesDeLinks(null), [])
})

test('cartoesDeLinks segue a ordem LinkedIn, GitHub e ignora calendarioUrl', () => {
  const cartoes = cartoesDeLinks({
    calendarioUrl: 'https://calendly.com/ana',
    githubUrl: 'https://github.com/ana',
    linkedinUrl: 'https://linkedin.com/in/ana',
  })
  assert.deepEqual(
    cartoes.map(c => c.tipo),
    ['linkedin', 'github'],
  )
  assert.deepEqual(cartoesDeLinks({ calendarioUrl: 'https://calendar.google.com/x' }), [])
})

test('cartoesDeLinks encurta o texto: sem protocolo, sem www, sem barra final, até 40 caracteres', () => {
  assert.equal(cartoesDeLinks({ linkedinUrl: 'https://www.linkedin.com/in/ana/' })[0].texto, 'linkedin.com/in/ana')
  const longo = cartoesDeLinks({ githubUrl: 'https://github.com/' + 'a'.repeat(60) })[0].texto
  assert.equal(longo.length, 40)
  assert.ok(longo.endsWith('…'))
  assert.ok(longo.startsWith('github.com/aaa'))
})

test('cartoesDeLinks descarta o que não for http(s)', () => {
  assert.deepEqual(cartoesDeLinks({ githubUrl: 'javascript:alert(1)', linkedinUrl: ' data:text/html,x' }), [])
})
