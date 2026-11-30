import assert from 'node:assert/strict'
import { test } from 'node:test'
import { hojeEmSaoPaulo, montarCronograma } from '../src/lib/cronograma.js'

const gente = [
  { id: 'u1', senioridade: 'senior', senioridadeRef: { nome: 'Sênior' } },
  { id: 'u2', senioridade: 'senior', senioridadeRef: { nome: 'Sênior' } },
  { id: 'u3', senioridade: 'junior', senioridadeRef: { nome: 'Júnior' } },
  { id: 'u4' },
]
const fases = [
  { codigo: 'B', nome: 'B', ordem: 2 },
  { codigo: 'A', nome: 'A', ordem: 1 },
]
const t = (id, o = {}) => ({ id, inicio: '2026-11-10', fim: '2026-11-12', status: 'pendente', responsaveis: [], dependeDe: [], ...o })
const base = { projeto: { inicio: '2026-11-09', fim: '2026-12-04', membros: ['u1', 'u3'] }, fases, pausas: [], gente, hoje: '2026-11-20' }

test('numera por fase e por início; Sem fase por último', () => {
  const r = montarCronograma({
    ...base,
    tarefas: [
      t('x', { faseId: 'B' }),
      t('b', { faseId: 'A', inicio: '2026-11-16', fim: '2026-11-17' }),
      t('a', { faseId: 'A', inicio: '2026-11-11' }),
      t('s'),
    ],
  })
  assert.deepEqual(
    r.grupos.map(g => g.fase?.codigo ?? null),
    ['A', 'B', null],
  )
  assert.deepEqual(
    r.grupos[0].tarefas.map(x => [x.id, x.n]),
    [
      ['a', 1],
      ['b', 2],
    ],
  )
  assert.equal(r.grupos[2].tarefas[0].n, 4)
})

test('dependência fora da lista é omitida; as demais viram nº', () => {
  const r = montarCronograma({
    ...base,
    tarefas: [t('a', { faseId: 'A' }), t('b', { faseId: 'A', inicio: '2026-11-11', dependeDe: ['a', 'zzz'] })],
  })
  assert.deepEqual(r.grupos[0].tarefas[1].dependeDeN, [1])
})

test('dependências em ordem crescente de nº', () => {
  const r = montarCronograma({
    ...base,
    tarefas: [
      t('a', { faseId: 'A' }),
      t('b', { faseId: 'A', inicio: '2026-11-11' }),
      t('c', { faseId: 'A', inicio: '2026-11-12', dependeDe: ['b', 'a'] }),
    ],
  })
  assert.deepEqual(r.grupos[0].tarefas[2].dependeDeN, [1, 2])
})

test('tarefa de 30/11 com horário conta como dia 30', () => {
  const r = montarCronograma({ ...base, tarefas: [t('a', { faseId: 'A', inicio: '2026-11-30T15:00:00Z', fim: '2026-11-30T15:00:00Z' })] })
  assert.equal(r.grupos[0].inicio, '2026-11-30')
  assert.equal(r.grupos[0].tarefas[0].diasUteis, 1)
})

test('sem tarefas: conclusão e folga nulas, fases vazias', () => {
  const r = montarCronograma({ ...base, tarefas: [] })
  assert.equal(r.conclusaoPrevista, null)
  assert.equal(r.folga, null)
  assert.equal(r.grupos.length, 2)
  assert.equal(r.grupos[0].inicio, null)
  assert.equal(r.grupos[0].progresso, null)
})

test('perfil, pessoas, esforço, equipe e atraso', () => {
  const r = montarCronograma({
    ...base,
    tarefas: [
      t('a', { faseId: 'A', responsaveis: ['u3', 'u1', 'u2'], horas: 8, fim: '2026-11-12' }),
      t('b', { faseId: 'A', responsaveis: ['u4'], status: 'concluida', fim: '2026-11-12', horas: 2.5 }),
      t('c', { faseId: 'A', fim: '2026-11-30' }),
    ],
  })
  const [a, b, c] = r.grupos[0].tarefas
  assert.equal(a.perfil, 'Sênior (2) + Júnior (1)')
  assert.equal(a.pessoas, 3)
  assert.equal(b.perfil, 'Sem senioridade (1)')
  assert.equal(c.perfil, '—')
  assert.deepEqual([a.atrasada, b.atrasada, c.atrasada], [true, false, false])
  assert.deepEqual(r.esforco, { horas: 10.5, comHoras: 2, total: 3 })
  assert.equal(r.equipe, 2)
  assert.equal(r.grupos[0].progresso, 33)
})

test('marcos e folga', () => {
  const r = montarCronograma({ ...base, tarefas: [t('a', { faseId: 'A', fim: '2026-12-02' })] })
  assert.equal(r.prazoFinal, '2026-12-04')
  assert.equal(r.conclusaoPrevista, '2026-12-02')
  assert.equal(r.folga, 2)
})

test('semanas: pausa inteira, feriado e intervalo', () => {
  const pausas = [
    { nome: 'Recesso', tipo: 'pausa', inicio: '2026-11-23', fim: '2026-11-27' },
    { nome: 'Consciência Negra', tipo: 'feriado', inicio: '2026-11-20', fim: '2026-11-20' },
  ]
  const r = montarCronograma({ ...base, pausas, tarefas: [t('a', { faseId: 'A' })] })
  assert.equal(r.semanas[0].segunda, '2026-11-09')
  assert.equal(r.semanas.at(-1).segunda, '2026-11-30')
  assert.equal(r.semanas[0].rotuloMes, 'nov 2026')
  assert.equal(r.semanas[1].rotuloMes, '')
  const s23 = r.semanas.find(s => s.segunda === '2026-11-23')
  assert.equal(s23.pausa, true)
  assert.equal(s23.feriado, false)
  assert.equal(r.semanas.find(s => s.segunda === '2026-11-16').feriado, true)
  assert.equal(r.semanas.find(s => s.segunda === '2026-11-16').pausa, false)
  assert.deepEqual(
    r.datasImportantes.map(d => d.tipo),
    ['inicio', 'conclusao', 'feriado', 'pausa', 'prazo'],
  )
})

test('hoje em São Paulo, não em UTC', () => {
  assert.equal(hojeEmSaoPaulo(new Date('2026-12-01T02:30:00Z')), '2026-11-30')
  assert.equal(hojeEmSaoPaulo(new Date('2026-12-01T03:30:00Z')), '2026-12-01')
})
