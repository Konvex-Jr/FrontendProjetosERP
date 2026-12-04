import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  avisoDoCertificado,
  codigoDigitado,
  codigoAindaVale,
  textoQuantos,
  enderecoValidacao,
  professorDoCertificado,
  rotuloSituacao,
  textoAssinatura,
  dataPorExtenso,
  textoAtividades,
  textoCertificado,
  textoHoras,
  textoSemHoras,
} from '../src/lib/certificado.js'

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

test('textoAtividades: título longo é cortado em 80 caracteres com reticências', () => {
  const longo = 'x'.repeat(120)
  const t = textoAtividades({ tarefasConcluidas: 1, destaques: [longo] })
  assert.equal(t, `Concluiu 1 tarefa: ${'x'.repeat(79)}….`)
})

test('professorDoCertificado: apara, põe o e-mail em minúsculas e recusa vazio ou e-mail inválido', () => {
  assert.deepEqual(professorDoCertificado({ orientadorNome: ' Rui ', orientadorEmail: ' Rui@Uni.BR ' }), {
    orientadorNome: 'Rui',
    orientadorEmail: 'rui@uni.br',
  })
  assert.deepEqual(professorDoCertificado({ orientadorNome: '  ', orientadorEmail: 'rui@uni.br' }), {
    erro: 'Preencha o nome do professor orientador.',
  })
  assert.deepEqual(professorDoCertificado({ orientadorNome: 'Rui', orientadorEmail: 'rui' }), {
    erro: 'Preencha um e-mail válido do professor orientador.',
  })
})

test('rotuloSituacao', () => {
  assert.equal(rotuloSituacao('aguardando_presidente'), 'Aguardando o presidente')
  assert.equal(rotuloSituacao('aguardando_orientador'), 'Aguardando o professor')
  assert.equal(rotuloSituacao('disponivel'), 'Disponível')
  assert.equal(rotuloSituacao('assinado'), 'Assinado')
})

test('textoAssinatura: data e hora de São Paulo por extenso', () => {
  assert.equal(
    textoAssinatura({ nome: 'Paula', em: '2026-12-04T23:30:00.000Z' }),
    'Assinado eletronicamente por Paula em 4 de dezembro de 2026, às 20h30.',
  )
  assert.equal(
    textoAssinatura({ nome: 'Rui', em: '2026-12-05T02:05:00.000Z' }),
    'Assinado eletronicamente por Rui em 4 de dezembro de 2026, às 23h05.',
  )
})

test('enderecoValidacao: raiz com ou sem barra', () => {
  assert.equal(enderecoValidacao('https://erp.konvexjr.com.br/', 'AB2C-3D4E-5F6G'), 'https://erp.konvexjr.com.br/#/validar/AB2C-3D4E-5F6G')
  assert.equal(enderecoValidacao('http://localhost:4173', 'X'), 'http://localhost:4173/#/validar/X')
})

test('codigoDigitado: só os 6 dígitos', () => {
  assert.equal(codigoDigitado(' 12 34-56 '), '123456')
  assert.equal(codigoDigitado('1234567'), '123456')
})

test('svgDoQr: devolve um SVG', async () => {
  const { svgDoQr } = await import('../src/lib/qr.js')
  const svg = await svgDoQr('https://erp.konvexjr.com.br/#/validar/AB2C-3D4E-5F6G')
  assert.match(svg, /^<svg [^>]*viewBox="0 0 \d+ \d+"/)
})

test('textoQuantos: singular e plural', () => {
  assert.equal(textoQuantos(1), 'o certificado')
  assert.equal(textoQuantos(3), 'os 3 certificados')
})

test('codigoAindaVale: código pedido há menos de 10 minutos', () => {
  const agora = new Date('2026-12-04T12:00:00Z')
  assert.equal(codigoAindaVale('2026-12-04T11:55:00Z', agora), true)
  assert.equal(codigoAindaVale('2026-12-04T11:49:00Z', agora), false)
  assert.equal(codigoAindaVale(null, agora), false)
})
