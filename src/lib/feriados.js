/** Feriados nacionais (sessão 33b): calculados por ano, sem cadastro. Datas AAAA-MM-DD em UTC. */

const DIA = 86_400_000
const iso = t => new Date(t).toISOString().slice(0, 10)
const doDia = (ano, mes, dia) => Date.UTC(ano, mes - 1, dia)

/** Domingo de Páscoa (algoritmo de Meeus/Jones/Butcher, calendário gregoriano). */
export function pascoa(ano) {
  const a = ano % 19
  const b = Math.floor(ano / 100)
  const c = ano % 100
  const d = Math.floor(b / 4)
  const e = b % 4
  const f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4)
  const k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const mes = Math.floor((h + l - 7 * m + 114) / 31)
  const dia = ((h + l - 7 * m + 114) % 31) + 1
  return iso(doDia(ano, mes, dia))
}

const FIXOS = [
  [1, 1, 'Confraternização Universal'],
  [4, 21, 'Tiradentes'],
  [5, 1, 'Dia do Trabalho'],
  [9, 7, 'Independência'],
  [10, 12, 'Nossa Senhora Aparecida'],
  [11, 2, 'Finados'],
  [11, 15, 'Proclamação da República'],
  [11, 20, 'Consciência Negra'],
  [12, 25, 'Natal'],
]
// Dias a partir do domingo de Páscoa.
const MOVEIS = [
  [-48, 'Carnaval'],
  [-47, 'Carnaval'],
  [-2, 'Sexta-feira Santa'],
  [60, 'Corpus Christi'],
]

const item = (data, nome) => ({ codigo: `nacional-${data}`, nome, tipo: 'feriado', inicio: data, fim: data, nacional: true })

/** Feriados nacionais do ano, em ordem de data, no formato das pausas (com `nacional: true`). */
export function feriadosNacionais(ano) {
  const p = Date.parse(`${pascoa(ano)}T00:00:00Z`)
  return [
    ...FIXOS.map(([mes, dia, nome]) => item(iso(doDia(ano, mes, dia)), nome)),
    ...MOVEIS.map(([n, nome]) => item(iso(p + n * DIA), nome)),
  ].sort((a, b) => (a.inicio < b.inicio ? -1 : a.inicio > b.inicio ? 1 : 0))
}

/**
 * Pausas cadastradas mais os feriados nacionais de `anoDe` a `anoAte`. Nacional cujo dia já está num feriado
 * cadastrado fica de fora (a diretoria pode ter lançado à mão antes da 33b).
 */
export function comFeriadosNacionais(pausas, anoDe, anoAte) {
  const cadastradas = pausas || []
  const dia = s => String(s).slice(0, 10)
  // Feriado cadastrado que cobre o dia, ou o próprio dia cadastrado como pausa de um dia só (33d: a marca saía
  // duas vezes). Pausa longa (recesso) não tira o feriado: ele marca a semana.
  const coberto = d =>
    cadastradas.some(p => (p.tipo === 'feriado' ? dia(p.inicio) <= d && d <= dia(p.fim) : dia(p.inicio) === d && dia(p.fim) === d))
  const nacionais = []
  for (let ano = anoDe; ano <= anoAte; ano++) nacionais.push(...feriadosNacionais(ano).filter(f => !coberto(f.inicio)))
  return [...cadastradas, ...nacionais]
}

/** Anos [de, até] dos feriados para a grade: do menor início (projeto, tarefas, hoje) ao ano seguinte ao maior fim. */
export function anosDaGrade({ inicio, fim, tarefas = [], hoje }) {
  const ano = s => Number(String(s).slice(0, 4))
  const inicios = [inicio, hoje, ...tarefas.map(t => t.inicio)].filter(Boolean).map(ano)
  const fins = [fim, hoje, ...tarefas.map(t => t.fim)].filter(Boolean).map(ano)
  return [Math.min(...inicios), Math.max(...fins) + 1]
}
