import { aoTrocarPessoa } from './memoriasDaAba.js'

// Preferências de tela da sessão 32b (período da ocupação, "Mostrar arquivadas", "Ver mais"), só na memória da
// aba e por pessoa, como os filtros da tela Tarefas: outra pessoa não lê, e a troca de conta ou o fim da sessão apagam.
const guardadas = new Map()
const chaveDe = (pessoa, chave) => `${pessoa}\u0000${chave}`

export function lerPreferencia(pessoa, chave, padrao) {
  if (!pessoa) return padrao
  const k = chaveDe(pessoa, chave)
  return guardadas.has(k) ? guardadas.get(k) : padrao
}

export function guardarPreferencia(pessoa, chave, valor) {
  if (pessoa) guardadas.set(chaveDe(pessoa, chave), valor)
}

aoTrocarPessoa(() => guardadas.clear())
