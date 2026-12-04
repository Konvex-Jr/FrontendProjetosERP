import { test } from 'node:test'
import assert from 'node:assert/strict'
import { avisoDoCertificado, dataPorExtenso, textoAtividades, textoCertificado, textoHoras, textoSemHoras } from '../src/lib/certificado.js'

test('textoHoras: singular, plural e vírgula', () => {
  assert.equal(textoHoras(3.5), '3,5 horas')
  assert.equal(textoHoras(1), '1 hora')
  assert.equal(textoHoras(0), '0 horas')
  assert.equal(textoHoras(12), '12 horas')
})

test('dataPorExtenso', () => {
  assert.equal(dataPorExtenso('2026-03-01'), '1 de março de 2026')
  assert.equal(dataPorExtenso('2026-12-31'), '31 de dezembro de 2026')
})

test('textoCertificado', () => {
  const d = { pessoa: 'Ana Souza', projeto: 'Site da Padaria', inicio: '2026-03-01', fim: '2026-04-30', horas: 3.5 }
  assert.equal(
    textoCertificado(d),
    'Certificamos que Ana Souza participou do projeto Site da Padaria, da Konvex Jr, de 1 de março de 2026 a 30 de abril de 2026, com carga horária de 3,5 horas.',
  )
  assert.ok(!textoCertificado(d).includes('·'))
})

test('textoAtividades: com e sem destaques', () => {
  assert.equal(textoAtividades({ tarefasConcluidas: 0, destaques: [] }), '')
  assert.equal(textoAtividades({ tarefasConcluidas: 1, destaques: ['Layout'] }), 'Concluiu 1 tarefa: Layout.')
  assert.equal(textoAtividades({ tarefasConcluidas: 7, destaques: ['A', 'B', 'C'] }), 'Concluiu 7 tarefas, entre elas: A, B e C.')
  assert.equal(textoAtividades({ tarefasConcluidas: 2, destaques: ['A', 'B'] }), 'Concluiu 2 tarefas: A e B.')
})

test('textoSemHoras', () => {
  assert.equal(textoSemHoras(0), '')
  assert.equal(textoSemHoras(1), '1 tarefa sem horas estimadas conta como 0.')
  assert.equal(textoSemHoras(3), '3 tarefas sem horas estimadas contam como 0.')
})

test('avisoDoCertificado: sem horas nenhuma avisa; com tarefas sem horas avisa quantas', () => {
  assert.equal(
    avisoDoCertificado({ horas: 0, tarefasSemHoras: 0 }),
    'Nenhuma hora registrada: o certificado sairia com 0 horas. Peça ao líder as horas estimadas das suas tarefas.',
  )
  assert.equal(
    avisoDoCertificado({ horas: 0, tarefasSemHoras: 2 }),
    'Nenhuma hora registrada: o certificado sairia com 0 horas. Peça ao líder as horas estimadas das suas tarefas.',
  )
  assert.equal(avisoDoCertificado({ horas: 3, tarefasSemHoras: 1 }), '1 tarefa sem horas estimadas conta como 0.')
  assert.equal(avisoDoCertificado({ horas: 3, tarefasSemHoras: 0 }), '')
})
