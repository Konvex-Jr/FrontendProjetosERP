/** Requisitos do projeto (sessão 33b): tipos, rótulo (RF01), ordem e faixas para o cronograma e o PDF. */

export const TIPOS = [
  { id: 'RF', nome: 'Funcional' },
  { id: 'RNF', nome: 'Não funcional' },
  { id: 'RN', nome: 'Regra de negócio' },
  { id: 'AC', nome: 'Critério de aceite' },
]
const POSICAO = Object.fromEntries(TIPOS.map((t, i) => [t.id, i]))

/** Texto colado vira vários requisitos: separa por `;` e por quebra de linha, recorta e tira os vazios. */
export const dividirTexto = texto =>
  String(texto ?? '')
    .split(/[;\n]/)
    .map(s => s.trim())
    .filter(Boolean)

const numero = n => String(n).padStart(2, '0')

/** RF01, RNF12, AC100. */
export const rotulo = r => `${r.tipo}${numero(r.numero)}`

/** Na ordem RF, RNF, RN, AC e, dentro do tipo, pelo número. */
export const ordenar = lista => [...(lista || [])].sort((a, b) => (POSICAO[a.tipo] ?? 9) - (POSICAO[b.tipo] ?? 9) || a.numero - b.numero)

/** "RF04–06, RF08, RN01": números seguidos do mesmo tipo viram faixa. */
export function faixas(lista) {
  const partes = []
  let atual = null
  for (const r of ordenar(lista)) {
    if (atual && atual.tipo === r.tipo && r.numero === atual.fim + 1) atual.fim = r.numero
    else {
      if (atual) partes.push(atual)
      atual = { tipo: r.tipo, inicio: r.numero, fim: r.numero }
    }
  }
  if (atual) partes.push(atual)
  return partes.map(p => `${p.tipo}${numero(p.inicio)}${p.fim > p.inicio ? `–${numero(p.fim)}` : ''}`).join(', ')
}

/** Requisitos da tarefa (códigos) resolvidos pela lista do projeto; código desconhecido fica de fora. */
export const daTarefa = (codigos, lista) => (lista || []).filter(r => (codigos || []).includes(r.codigo))

/** Tipos que têm requisito, na ordem RF, RNF, RN, AC, cada um com os itens já ordenados (PDF dos requisitos). */
export const gruposPorTipo = lista => {
  const ordenada = ordenar(lista)
  return TIPOS.map(t => ({ ...t, itens: ordenada.filter(r => r.tipo === t.id) })).filter(g => g.itens.length)
}
