import { fm } from './utils.js'

const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`

/** Texto curto de um aviso (gravado ou da situação). A API já traz os nomes. */
export function textoAviso(item) {
  switch (item.tipo) {
    case 'tarefa_recebida':
      return `${item.autor ? `${item.autor.nome} te deu` : 'Você recebeu'} “${item.tarefa.titulo}”`
    case 'tarefa_para_aprovar':
      return `Tarefa para aprovar: “${item.tarefa.titulo}”${item.autor ? `, de ${item.autor.nome}` : ''}`
    case 'tarefa_aprovada':
      return `Tarefa aprovada: “${item.tarefa.titulo}”`
    case 'tarefa_devolvida':
      return `Tarefa devolvida: “${item.tarefa.titulo}”${item.autor ? `, por ${item.autor.nome}` : ''}`
    case 'capacitacao_nova':
      return `Nova capacitação: ${item.capacitacao.titulo}, ${fm(item.capacitacao.data)}`
    case 'capacitacao_proxima':
      return `Capacitação: ${item.capacitacao.titulo}, ${fm(item.capacitacao.data)} às ${item.capacitacao.hora}`
    case 'tarefas_atrasadas':
      return plural(item.tarefas.length, 'tarefa atrasada', 'tarefas atrasadas')
    case 'tarefas_a_vencer':
      return plural(item.tarefas.length, 'tarefa a vencer', 'tarefas a vencer')
    case 'sobrecarga':
      if (item.pessoas) return plural(item.pessoas.length, 'pessoa acima do teto', 'pessoas acima do teto')
      return `${item.nome}: ${Math.round(item.percentual)}%`
    default:
      return ''
  }
}

// Avisos de uma tarefa da própria pessoa (ela é responsável): abre em "Minhas tarefas".
const DA_PESSOA = ['tarefa_recebida', 'tarefa_aprovada', 'tarefa_devolvida']

/**
 * Rota do aviso; null quando é um grupo (a tela abre a lista). "Tarefa para aprovar" é de outra pessoa:
 * leva também o projeto, para a tela Tarefas procurar nele em vez de "Minhas tarefas".
 */
export function destinoAviso(item) {
  if (DA_PESSOA.includes(item.tipo)) return `/tarefas?tarefa=${item.tarefa.codigo}`
  if (item.tipo === 'tarefa_para_aprovar') return `/tarefas?tarefa=${item.tarefa.codigo}&projeto=${item.tarefa.projeto.codigo}`
  if (item.tipo === 'capacitacao_nova' || item.tipo === 'capacitacao_proxima') return `/capacitacoes/${item.capacitacao.codigo}`
  if (item.tipo === 'sobrecarga' && item.codigoUsuario) return `/perfil/${item.codigoUsuario}`
  return null
}

export const temAlerta = situacao => (situacao || []).some(i => i.tipo === 'tarefas_atrasadas' || i.tipo === 'sobrecarga')
