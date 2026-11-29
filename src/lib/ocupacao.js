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

/** Pessoas com "(7 abertas)" no nome (contagem por código); quem não tem contagem fica igual. */
export const comContagem = (pessoas, mapa = {}) =>
  pessoas.map(u => (mapa[u.id] ? { ...u, nome: `${u.nome} (${textoContagem(mapa[u.id]).toLowerCase()})` } : u))

/** Cartão da gestão: `livres` = até 5 com menos abertas; `comAtrasadas` = quem tem atrasadas (mais atrasadas primeiro). */
export function resumoOcupacao(lista) {
  const itens = Array.isArray(lista) ? lista : []
  return {
    livres: ordenarPorLivre(itens).slice(0, 5),
    comAtrasadas: itens.filter(x => x.atrasadas > 0).sort((a, b) => b.atrasadas - a.atrasadas || nomeDe(a).localeCompare(nomeDe(b))),
  }
}
