/** Textos e posições do cronograma (33a) que a tela e o PDF compartilham. Funções puras sobre o resultado de `montarCronograma`. */

const DIA = 86_400_000
const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
const dia = s => (s ? String(s).slice(0, 10) : null)
const tempo = s => Date.parse(`${s}T00:00:00Z`)

export const curta = s => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}` : '—')
export const longa = s => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : '—')
export const diaDaSemana = s => (s ? DIAS[new Date(`${dia(s)}T00:00:00Z`).getUTCDay()] : '')
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`

/** Largura mínima de um rótulo "dd/mm" no PDF, em px. */
const ROTULO = 34

/**
 * Cartões do topo (como a planilha da Konvex): marcos, folga e equipe. Com `hoje` (AAAA-MM-DD), o prazo final
 * ganha `alerta` só depois de vencido (a tela pinta de vermelho só então; o PDF segue pelo `tipo`).
 */
export function cartoesResumo(c, hoje) {
  const folga =
    c.folga == null
      ? '—'
      : c.folga < 0
        ? `${plural(-c.folga, 'dia útil', 'dias úteis')} de atraso`
        : plural(c.folga, 'dia útil', 'dias úteis')
  return [
    { rotulo: 'Início', valor: longa(c.inicio), nota: diaDaSemana(c.inicio) },
    {
      rotulo: 'Prazo final',
      valor: longa(c.prazoFinal),
      nota: diaDaSemana(c.prazoFinal),
      tipo: 'prazo',
      alerta: !!(hoje && c.prazoFinal && dia(c.prazoFinal) < hoje),
    },
    {
      rotulo: 'Conclusão prevista',
      valor: longa(c.conclusaoPrevista),
      nota: c.conclusaoPrevista ? 'maior prazo entre as tarefas' : 'sem tarefas ainda',
    },
    {
      rotulo: 'Folga até o prazo',
      valor: folga,
      nota: c.folga == null ? '' : c.folga < 0 ? 'conclusão depois do prazo final' : 'em dias úteis',
      tipo: c.folga < 0 ? 'atraso' : '',
    },
    { rotulo: 'Equipe', valor: plural(c.equipe, 'pessoa', 'pessoas'), nota: 'equipe atual do projeto' },
  ]
}

/** O dia cai dentro da grade (da primeira segunda ao último domingo)? Fora dela, nada de linha de hoje. */
export function dentroDaGrade(semanas, d) {
  if (!semanas?.length || !d) return false
  const t = tempo(dia(d))
  return t >= tempo(semanas[0].segunda) && t < tempo(semanas[semanas.length - 1].segunda) + 7 * DIA
}

/** Posição de [inicio, fim] (inclusivos) na grade, em % da largura do calendário; cortada nas bordas. */
export function posicaoNaGrade(semanas, inicio, fim) {
  if (!semanas?.length || !inicio || !fim) return null
  const total = semanas.length * 7
  const base = tempo(semanas[0].segunda)
  const de = Math.min(Math.max((tempo(dia(inicio)) - base) / DIA, 0), total - 1)
  const ate = Math.max(Math.min((tempo(dia(fim)) - base) / DIA + 1, total), de + 1)
  return { esquerda: (de / total) * 100, largura: ((ate - de) / total) * 100 }
}

/** Rótulo "dd/mm" de cada semana; com pouco espaço, só de k em k (as outras ficam vazias). */
export function rotulosDasSemanas(semanas, larguraPx) {
  const k = Math.max(1, Math.ceil(ROTULO / (larguraPx / Math.max(semanas.length, 1))))
  return semanas.map((s, i) => (i % k === 0 ? curta(s.segunda) : ''))
}

/** Meses do topo: cada um cobre as semanas seguidas que começam nele. */
export function mesesDaGrade(semanas) {
  const meses = []
  for (const s of semanas) {
    if (s.rotuloMes || !meses.length) meses.push({ rotulo: s.rotuloMes, n: 1 })
    else meses[meses.length - 1].n++
  }
  return meses
}

/** Linha da fase: "FASE 2", nome, "de 04/11 a 17/02" e o que fica pronto. `i` = posição na ordem (-1 = Sem fase). */
export function linhaDaFase(g, i) {
  return {
    rotulo: g.fase ? `FASE ${i + 1}` : 'SEM FASE',
    nome: g.fase?.nome || '',
    periodo: g.inicio ? `de ${curta(g.inicio)} a ${curta(g.fim)}` : '',
    entrega: g.fase?.entrega || '',
  }
}

/** Nomes dos clientes para o PDF: só nome e empresa (telefone e e-mail nunca saem do sistema). */
export function nomesDosClientes(clientes) {
  return (clientes || [])
    .filter(c => c?.nome)
    .map(c => (c.empresa ? `${c.nome} (${c.empresa})` : c.nome))
    .join(', ')
}

/** Marcos do projeto: prazo final e conclusão prevista (só os que existem). */
export function marcosDoCronograma(c) {
  return [
    c.prazoFinal && { tipo: 'prazo', texto: 'Prazo final', data: c.prazoFinal },
    c.conclusaoPrevista && { tipo: 'conclusao', texto: 'Conclusão prevista', data: c.conclusaoPrevista },
  ].filter(Boolean)
}
