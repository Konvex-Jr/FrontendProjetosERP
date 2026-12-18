/**
 * Ocupação por contagem (sessão 32b; substitui a % da 24a): por pessoa e período, tarefas abertas, que vencem,
 * atrasadas, em análise e projetos. Sem %, horas, dificuldade ou teto.
 */

const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`

/** "7 abertas, 1 atrasada"; tudo zero = "Livre"; sem dado = "—". */
export function textoContagem(c) {
  if (!c) return '—'
  const partes = []
  if (c.abertas) partes.push(plural(c.abertas, 'aberta', 'abertas'))
  if (c.atrasadas) partes.push(plural(c.atrasadas, 'atrasada', 'atrasadas'))
  return partes.length ? partes.join(', ') : 'Livre'
}

const nomeDe = x => x.nome || ''

/** Da mais livre para a mais cheia: menos abertas, depois menos que vencem, depois o nome. */
export const ordenarPorLivre = lista =>
  [...(lista || [])].sort((a, b) => a.abertas - b.abertas || a.vencem - b.vencem || nomeDe(a).localeCompare(nomeDe(b)))

/** Lista da API de ocupação → { codigo: contagem }. */
export const contagemPorPessoa = lista => Object.fromEntries((Array.isArray(lista) ? lista : []).map(o => [o.codigoUsuario, o]))

/** Pessoas com `detalhe` = "7 abertas..." (contagem por código); o nome fica limpo para o chip não estourar a caixa. */
export const comContagem = (pessoas, mapa = {}) => pessoas.map(u => (mapa[u.id] ? { ...u, detalhe: textoContagem(mapa[u.id]) } : u))

/** Cartão da gestão: `livres` = até 5 com menos abertas; `comAtrasadas` = quem tem atrasadas (mais atrasadas primeiro). */
export function resumoOcupacao(lista) {
  const itens = Array.isArray(lista) ? lista : []
  return {
    livres: ordenarPorLivre(itens).slice(0, 5),
    comAtrasadas: itens.filter(x => x.atrasadas > 0).sort((a, b) => b.atrasadas - a.atrasadas || nomeDe(a).localeCompare(nomeDe(b))),
  }
}

/** Prazo curto do perfil (pacote 8): 'AAAA-MM-DD' ou data com horário → 'dd/mm'; sem data, ''. */
export const prazoCurto = s => (s ? `${String(s).slice(8, 10)}/${String(s).slice(5, 7)}` : '')

/**
 * Linhas de "Esta semana" no perfil (pacote 8), a partir dos `itens` da ocupação: tarefas vencidas primeiro, depois
 * as outras, cada grupo pelo prazo; projeto sem tarefa visível e "Outras tarefas" no fim. Cada linha:
 * `{ chave, titulo, projeto, prazo, atrasada, destino }`; `destino` (só tarefa) abre a ficha na tela Tarefas, com o
 * projeto, para achar também a tarefa de outra pessoa.
 */
export function linhasDaSemana(itens) {
  const lista = Array.isArray(itens) ? itens : []
  const dia = t => String(t.dataFim || '').slice(0, 10)
  const tarefas = lista
    .filter(i => i.tipo === 'tarefa')
    .sort((a, b) => Number(b.atrasada) - Number(a.atrasada) || dia(a).localeCompare(dia(b)))
    .map(t => ({
      chave: `t-${t.codigo}`,
      titulo: t.titulo,
      projeto: t.projeto?.nome || 'Projeto restrito',
      prazo: prazoCurto(t.dataFim),
      atrasada: Boolean(t.atrasada),
      destino: `/tarefas?tarefa=${t.codigo}${t.projeto?.codigo ? `&projeto=${t.projeto.codigo}` : ''}`,
    }))
  const resto = lista
    .filter(i => i.tipo !== 'tarefa')
    .sort((a, b) => Number(a.tipo !== 'projeto') - Number(b.tipo !== 'projeto'))
    .map((i, n) => ({
      chave: `${i.tipo}-${i.projeto?.codigo ?? n}`,
      titulo: i.tipo === 'projeto' ? i.projeto?.nome || 'Projeto restrito' : 'Outras tarefas',
      projeto: plural(i.quantidade || 0, 'tarefa', 'tarefas'),
      prazo: '',
      atrasada: false,
      destino: null,
    }))
  return [...tarefas, ...resto]
}
