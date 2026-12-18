import { aoTrocarPessoa } from './memoriasDaAba.js'

// Filtros e visão da tela Tarefas, guardados só na memória da aba (nada em localStorage). Cada
// registro é de uma pessoa: outra pessoa não lê, e a troca de conta ou o fim da sessão apagam tudo.
const guardados = new Map()

/** Filtros guardados da pessoa ({ filtro, visao }) ou undefined. */
export function lerFiltros(pessoa) {
  return pessoa ? guardados.get(pessoa) : undefined
}

/** Guarda os filtros da pessoa; sem pessoa (ainda não carregou) não guarda nada. */
export function guardarFiltros(pessoa, filtros) {
  if (pessoa) guardados.set(pessoa, filtros)
}

export function esquecerFiltros() {
  guardados.clear()
}

aoTrocarPessoa(esquecerFiltros)

const semAcento = texto =>
  String(texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()

/** Filtro com que a tela abre (e que "Limpar filtros" devolve): "Minhas tarefas", sem projeto, situação, prazo nem busca. */
export const filtroPadrao = me => ({ pessoa: me, origem: '', status: '', prazo: '', arquivadas: false, busca: '' })

/** Algum filtro estreita a lista além do padrão? (decide entre "Nenhuma tarefa com esses filtros." e "Você não tem tarefas.") */
export const filtrando = (filtro, me) =>
  Boolean(filtro.busca?.trim() || filtro.origem || filtro.status || filtro.prazo || filtro.pessoa !== me)

/** Busca do topo (pacote 7): título ou projeto da tarefa, sem ligar para acento e maiúscula. Busca vazia aceita todas. */
export function casaBusca(tarefa, busca) {
  const q = semAcento(busca).trim()
  return !q || [tarefa.titulo, tarefa.projetoNome].some(x => semAcento(x).includes(q))
}
