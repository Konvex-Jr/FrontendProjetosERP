import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  COLUNAS_SEMANA,
  atrasada,
  destinoReal,
  motivoProibido,
  moverNoQuadro,
  permitido,
  semanasDe,
  soltarNaSemana,
} from '../src/lib/quadro.js'

const cols = [
  { id: 'a', nome: 'A fazer', papel: 'entrada' },
  { id: 'b', nome: 'Fazendo', papel: 'meio' },
  { id: 'r', nome: 'Em análise', papel: 'analise' },
  { id: 'c', nome: 'Concluído', papel: 'concluida' },
]
const col = id => cols.find(c => c.id === id)
const MEMBRO = { editar: false, mudarStatus: true, reordenar: true, aprovar: false, concluiDireto: false, comentar: true, retirar: true }
// Quem criou a tarefa de outra pessoa: edita e muda a situação, mas não é responsável (não retira o pedido).
const EDITOR = { editar: true, mudarStatus: true, reordenar: true, aprovar: false, concluiDireto: false, comentar: true, retirar: false }
const GESTAO = { editar: true, mudarStatus: true, reordenar: true, aprovar: true, concluiDireto: true, comentar: true }
const LEITOR = { editar: false, mudarStatus: false, reordenar: false, aprovar: false, concluiDireto: false, comentar: false }
const t = (id, colunaId, pode = MEMBRO, extra = {}) => ({ id, coluna: col(colunaId), status: 'andamento', pode, ...extra })
const ids = l => l.map(x => x.id)

test('moverNoQuadro reordena na mesma coluna sem mexer no original', () => {
  const quadro = { a: [t('1', 'a'), t('2', 'a'), t('3', 'a')], b: [] }
  const novo = moverNoQuadro(quadro, '3', 'a', '1')
  assert.deepEqual(ids(novo.a), ['3', '1', '2'])
  assert.deepEqual(ids(quadro.a), ['1', '2', '3'])
})

test('moverNoQuadro leva para o fim de outra coluna e antesDe inexistente cai no fim', () => {
  const quadro = { a: [t('1', 'a'), t('2', 'a')], b: [t('9', 'b')] }
  assert.deepEqual(ids(moverNoQuadro(quadro, '1', 'b', null).b), ['9', '1'])
  assert.deepEqual(ids(moverNoQuadro(quadro, '1', 'b', 'sumiu').b), ['9', '1'])
  assert.deepEqual(ids(moverNoQuadro(quadro, '1', 'b', '9').b), ['1', '9'])
  assert.deepEqual(ids(moverNoQuadro(quadro, '1', 'b', null).a), ['2'])
})

test('moverNoQuadro cria a coluna de destino vazia e ignora tarefa desconhecida', () => {
  const quadro = { a: [t('1', 'a')] }
  assert.deepEqual(ids(moverNoQuadro(quadro, '1', 'c', null).c), ['1'])
  assert.equal(moverNoQuadro(quadro, 'x', 'c', null), quadro)
})

test('destinoReal: membro solta em Concluído e cai em Em análise; gestão conclui direto', () => {
  assert.equal(destinoReal(t('1', 'b'), 'c', cols), 'r')
  assert.equal(destinoReal(t('1', 'b', GESTAO), 'c', cols), 'c')
  assert.equal(destinoReal(t('1', 'b', GESTAO), 'r', cols), 'r')
  assert.equal(destinoReal(t('1', 'a'), 'b', cols), 'b')
})

test('destinoReal: saindo de Em análise ou Concluído vale a coluna pedida', () => {
  assert.equal(destinoReal(t('1', 'r', GESTAO, { status: 'analise' }), 'c', cols), 'c')
  assert.equal(destinoReal(t('1', 'c', GESTAO, { status: 'concluida' }), 'a', cols), 'a')
  // quadro sem coluna de análise (antigo): a pedida
  assert.equal(
    destinoReal(
      t('1', 'b'),
      'c',
      cols.filter(c => c.papel !== 'analise'),
    ),
    'c',
  )
})

test('permitido segue a tabela do quadro', () => {
  // mesma coluna: reordenar
  assert.equal(permitido(t('1', 'a'), col('a'), col('a')), true)
  assert.equal(permitido(t('1', 'a', LEITOR), col('a'), col('a')), false)
  // comum para comum, análise ou concluída: mudar a situação
  assert.equal(permitido(t('1', 'a'), col('a'), col('b')), true)
  assert.equal(permitido(t('1', 'a'), col('a'), col('c')), true)
  assert.equal(permitido(t('1', 'a', LEITOR), col('a'), col('b')), false)
  // análise para concluída: só quem aprova
  assert.equal(permitido(t('1', 'r', MEMBRO, { status: 'analise' }), col('r'), col('c')), false)
  assert.equal(permitido(t('1', 'r', GESTAO, { status: 'analise' }), col('r'), col('c')), true)
  // análise para comum: quem aprova devolve, o responsável retira
  assert.equal(permitido(t('1', 'r', MEMBRO, { status: 'analise' }), col('r'), col('b')), true)
  assert.equal(permitido(t('1', 'r', LEITOR, { status: 'analise' }), col('r'), col('b')), false)
  assert.equal(permitido(t('1', 'r', EDITOR, { status: 'analise' }), col('r'), col('b')), false)
  // concluída para qualquer outra: só quem aprova
  assert.equal(permitido(t('1', 'c', MEMBRO, { status: 'concluida' }), col('c'), col('a')), false)
  assert.equal(permitido(t('1', 'c', GESTAO, { status: 'concluida' }), col('c'), col('a')), true)
  // sem `pode`: a API decide
  assert.equal(permitido({ id: '1', coluna: col('a') }, col('a'), col('c')), true)
})

test('atrasada: prazo antes de hoje, fora de concluída e em análise', () => {
  assert.equal(atrasada({ fim: '2026-11-25', status: 'andamento' }, '2026-11-27'), true)
  assert.equal(atrasada({ fim: '2026-11-27', status: 'andamento' }, '2026-11-27'), false)
  assert.equal(atrasada({ fim: '2026-11-25', status: 'analise' }, '2026-11-27'), false)
  assert.equal(atrasada({ fim: '2026-11-25', status: 'concluida' }, '2026-11-27'), false)
  assert.equal(atrasada({ fim: '', status: 'pendente' }, '2026-11-27'), false)
})

test('motivoProibido explica a recusa', () => {
  assert.equal(motivoProibido(t('1', 'a', LEITOR), col('a'), col('a')), 'Você não pode mudar a ordem desta tarefa.')
  assert.equal(
    motivoProibido(t('1', 'c', MEMBRO, { status: 'concluida' }), col('c'), col('a')),
    'Só quem aprova reabre uma tarefa concluída.',
  )
  assert.equal(
    motivoProibido(t('1', 'r', MEMBRO, { status: 'analise' }), col('r'), col('c')),
    'Só quem aprova conclui uma tarefa em análise.',
  )
  assert.equal(motivoProibido(t('1', 'a', LEITOR), col('a'), col('b')), 'Você não pode mudar esta tarefa de coluna.')
})

// 27/11/2026 é sexta: a semana começa em 23/11.
const sem = semanasDe('2026-11-27')
const tudo = { editar: true, mudarStatus: true, aprovar: true }
const responsavel = { editar: false, mudarStatus: true, aprovar: false }

test('semanasDe: colunas pelo prazo, em análise na 3 e concluída na 4', () => {
  assert.equal(COLUNAS_SEMANA[3], 'Em análise')
  assert.equal(sem.col({ fim: '2026-11-10', status: 'andamento' }), 0)
  assert.equal(sem.col({ fim: '2026-11-29', status: 'pendente' }), 0)
  assert.equal(sem.col({ fim: '2026-11-30', status: 'pendente' }), 1)
  assert.equal(sem.col({ fim: '2026-12-10', status: 'pendente' }), 2)
  assert.equal(sem.col({ fim: '2027-03-01', status: 'pendente' }), 2)
  assert.equal(sem.col({ fim: '2026-11-10', status: 'analise' }), 3)
  assert.equal(sem.col({ fim: '2026-11-10', status: 'concluida' }), 4)
})

test('soltarNaSemana: semanas mudam o prazo, as fixas mudam a situação', () => {
  const aberta = { fim: '2026-11-27', inicio: '2026-11-20', status: 'andamento' }
  assert.deepEqual(soltarNaSemana(aberta, 0, sem, tudo), { tipo: 'nada' })
  assert.deepEqual(soltarNaSemana(aberta, 1, sem, tudo), { tipo: 'prazo', fim: '2026-12-04' })
  assert.deepEqual(soltarNaSemana({ ...aberta, inicio: '2026-12-20' }, 2, sem, tudo), {
    tipo: 'prazo',
    fim: '2026-12-11',
    inicio: '2026-12-07',
  })
  assert.equal(soltarNaSemana(aberta, 1, sem, responsavel).tipo, 'proibido')
  assert.deepEqual(soltarNaSemana(aberta, 4, sem, responsavel), { tipo: 'status', status: 'concluida' })
  assert.deepEqual(soltarNaSemana(aberta, 3, sem, responsavel), { tipo: 'status', status: 'analise' })
  assert.equal(soltarNaSemana(aberta, 4, sem, { editar: false, mudarStatus: false, aprovar: false }).tipo, 'proibido')
})

test('soltarNaSemana: aprovar, devolver e reabrir', () => {
  const pedida = { fim: '2026-11-27', status: 'analise' },
    feita = { fim: '2026-11-27', status: 'concluida' }
  assert.deepEqual(soltarNaSemana(pedida, 4, sem, tudo), { tipo: 'status', status: 'concluida' })
  assert.equal(soltarNaSemana(pedida, 4, sem, responsavel).tipo, 'proibido')
  assert.deepEqual(soltarNaSemana(pedida, 1, sem, responsavel), { tipo: 'status', status: 'andamento' })
  assert.equal(soltarNaSemana(pedida, 1, sem, { editar: true, mudarStatus: true, aprovar: false, retirar: false }).tipo, 'proibido')
  assert.deepEqual(soltarNaSemana(feita, 0, sem, tudo), { tipo: 'status', status: 'andamento' })
  assert.equal(soltarNaSemana(feita, 0, sem, responsavel).tipo, 'proibido')
  assert.deepEqual(soltarNaSemana(feita, 3, sem, tudo), { tipo: 'nada' })
})
