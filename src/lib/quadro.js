/**
 * Quadro do projeto (sessão 32a): cálculos puros do arrastar, sem tela nem chamadas.
 * As regras espelham a API (`destinoNoQuadro` do backend) e usam o `pode` que vem em cada tarefa;
 * a API sempre confere de novo, e a tela desfaz o movimento se ela recusar.
 */

import { DAY, d, iso } from './utils.js'

const FIXAS = ['analise', 'concluida']

/**
 * Tira do Em análise sem aprovar (o responsável retira o próprio pedido; quem só edita não tira).
 * Resposta sem `retirar` (API antiga): vale `mudarStatus`.
 */
export const podeRetirar = pode => Boolean(pode && (pode.retirar ?? pode.mudarStatus))

/** Papel da coluna onde a tarefa está; sem coluna conhecida, pelo status (`analise`/`concluida`) ou `entrada`. */
const papelDeOrigem = (tarefa, colunaOrigem) =>
  colunaOrigem?.papel || tarefa.coluna?.papel || (FIXAS.includes(tarefa.status) ? tarefa.status : 'entrada')

/**
 * Leva a tarefa `codigo` para a coluna `colunaDestino`, logo antes da tarefa `antesDe` (null ou ausente da
 * coluna = fim). `porColuna` é { [colunaId]: tarefa[] }; devolve outro objeto, sem mexer no recebido.
 */
export function moverNoQuadro(porColuna, codigo, colunaDestino, antesDe) {
  let tarefa = null
  const novo = {}
  for (const [id, lista] of Object.entries(porColuna)) {
    novo[id] = lista.filter(t => {
      if (t.id !== codigo) return true
      tarefa = t
      return false
    })
  }
  if (!tarefa) return porColuna
  const destino = [...(novo[colunaDestino] || [])]
  const i = antesDe == null ? -1 : destino.findIndex(t => t.id === antesDe)
  if (i < 0) destino.push(tarefa)
  else destino.splice(i, 0, tarefa)
  novo[colunaDestino] = destino
  return novo
}

/**
 * Coluna onde o cartão cai de verdade ao ser solto em `colunaDestino` (id): vindo de uma coluna comum, soltar em
 * Concluído sem poder concluir direto (ou soltar em Em análise) vira pedido de revisão e cai na coluna `analise`.
 */
export function destinoReal(tarefa, colunaDestino, colunas) {
  const destino = (colunas || []).find(c => c.id === colunaDestino)
  if (!destino || tarefa.coluna?.id === colunaDestino) return colunaDestino
  if (FIXAS.includes(papelDeOrigem(tarefa))) return colunaDestino
  const analise = colunas.find(c => c.papel === 'analise')
  if (!analise) return colunaDestino
  if (destino.papel === 'analise') return analise.id
  if (destino.papel === 'concluida' && tarefa.pode && !tarefa.pode.concluiDireto) return analise.id
  return colunaDestino
}

/**
 * A pessoa pode soltar a tarefa saindo de `colunaOrigem` em `colunaDestino` (colunas com `id` e `papel`)?
 * Mesma coluna = reordenar; saindo de Concluído = reabrir (quem aprova); de Em análise para Concluído = aprovar;
 * de Em análise para outra = devolver (quem aprova) ou retirar o pedido (o responsável); o resto = mudar a situação.
 * Tarefa sem `pode` (resposta antiga): a tela deixa e a API decide.
 */
export function permitido(tarefa, colunaOrigem, colunaDestino) {
  const pode = tarefa.pode
  if (!pode) return true
  if (!colunaDestino) return false
  const origemId = colunaOrigem?.id ?? tarefa.coluna?.id
  if (origemId === colunaDestino.id) return Boolean(pode.reordenar)
  const origem = papelDeOrigem(tarefa, colunaOrigem)
  if (origem === 'concluida') return Boolean(pode.aprovar)
  if (origem === 'analise') return colunaDestino.papel === 'concluida' ? Boolean(pode.aprovar) : Boolean(pode.aprovar) || podeRetirar(pode)
  return Boolean(pode.mudarStatus)
}

/** Por que `permitido` recusou (texto do aviso da tela). */
export function motivoProibido(tarefa, colunaOrigem, colunaDestino) {
  const origem = papelDeOrigem(tarefa, colunaOrigem)
  if ((colunaOrigem?.id ?? tarefa.coluna?.id) === colunaDestino?.id) return 'Você não pode mudar a ordem desta tarefa.'
  if (origem === 'concluida') return 'Só quem aprova reabre uma tarefa concluída.'
  if (origem === 'analise' && colunaDestino?.papel === 'concluida') return 'Só quem aprova conclui uma tarefa em análise.'
  return 'Você não pode mudar esta tarefa de coluna.'
}

/** Prazo ('AAAA-MM-DD') antes de `hoje` ('AAAA-MM-DD') e a tarefa nem concluída nem em análise (trabalho entregue). */
export const atrasada = (tarefa, hoje) =>
  Boolean(tarefa.fim) && Boolean(hoje) && !FIXAS.includes(tarefa.status) && String(tarefa.fim).slice(0, 10) < String(hoje).slice(0, 10)

/** Colunas do quadro da tela Tarefas: três semanas e as duas da aprovação. */
export const COLUNAS_SEMANA = ['Essa semana', 'Semana que vem', 'Daqui a duas semanas', 'Em análise', 'Concluído']
const ANALISE = 3,
  CONCLUIDO = 4

/**
 * Segunda-feira da semana de `hoje` ('AAAA-MM-DD') e a coluna de cada tarefa: em análise na 3, concluída na 4;
 * as demais pelo prazo (atrasadas em "Essa semana"; depois de duas semanas, em "Daqui a duas semanas").
 */
export function semanasDe(hoje) {
  const h = d(hoje),
    m = +h - ((h.getDay() + 6) % 7) * DAY
  const col = t =>
    t.status == 'concluida'
      ? CONCLUIDO
      : t.status == 'analise'
        ? ANALISE
        : Math.min(2, Math.max(0, Math.floor((+d(t.fim) - m) / (7 * DAY))))
  return { h, m, col }
}

/**
 * O que soltar a tarefa `t` na coluna `i` do quadro por semana faz. `pode` = { editar, mudarStatus, aprovar, retirar }.
 * Devolve { tipo: 'nada' } | { tipo: 'proibido', motivo } | { tipo: 'status', status } | { tipo: 'prazo', fim, inicio? }.
 * - Em Concluído: conclui (a API pode guardar como pedido); vinda de Em análise, aprova (só quem aprova).
 * - Em Em análise: pede a revisão (quem muda a situação).
 * - Numa semana, vinda de Em análise ou Concluído: devolve/reabre (o prazo fica); vinda de outra semana: o prazo vira
 *   a sexta daquela semana (quem edita a tarefa) e o início recua para a segunda se ficaria depois do prazo.
 */
export function soltarNaSemana(t, i, { col, m }, pode) {
  const de = col(t)
  if (de === i) return { tipo: 'nada' }
  const proibido = motivo => ({ tipo: 'proibido', motivo })
  if (de === CONCLUIDO) {
    if (i === ANALISE) return { tipo: 'nada' }
    return pode.aprovar ? { tipo: 'status', status: 'andamento' } : proibido('Só quem aprova reabre uma tarefa concluída.')
  }
  if (de === ANALISE) {
    if (i === CONCLUIDO)
      return pode.aprovar ? { tipo: 'status', status: 'concluida' } : proibido('Só quem aprova conclui uma tarefa em análise.')
    return pode.aprovar || podeRetirar(pode) ? { tipo: 'status', status: 'andamento' } : proibido('Você não pode devolver esta tarefa.')
  }
  if (i === CONCLUIDO || i === ANALISE) {
    if (!pode.mudarStatus) return proibido('Você não pode mudar a situação desta tarefa.')
    return { tipo: 'status', status: i === CONCLUIDO ? 'concluida' : 'analise' }
  }
  if (!pode.editar) return proibido('Só quem pode editar a tarefa muda o prazo.')
  const seg = m + 7 * i * DAY,
    fim = iso(seg + 4 * DAY)
  return t.inicio > fim ? { tipo: 'prazo', fim, inicio: iso(seg) } : { tipo: 'prazo', fim }
}
