/** Lixeira de tarefas (sessão 32b): a tarefa fica 7 dias e depois é apagada de vez pela rotina diária. */

const DIA = 86_400_000

/** Dias inteiros que faltam até `ate` (ISO), nunca negativo. */
export const diasRestantes = (ate, agora = new Date()) => Math.max(0, Math.floor((new Date(ate).getTime() - agora.getTime()) / DIA))

export function textoPrazoLixeira(ate, agora = new Date()) {
  const n = diasRestantes(ate, agora)
  if (n === 0) return 'Apagada de vez hoje'
  return `Apagada de vez em ${n} ${n === 1 ? 'dia' : 'dias'}`
}

const qtd = (n, um, varios) => `${n} ${n === 1 ? um : varios}`

/** Resultado de "Esvaziar lixeira": as que saíram e as que ficaram (a pessoa não pode apagá-las). */
export function textoEsvaziada({ apagadas, mantidas }) {
  const saiu = apagadas ? `${qtd(apagadas, 'tarefa apagada', 'tarefas apagadas')} de vez.` : 'Nenhuma tarefa apagada.'
  if (!mantidas) return saiu
  return `${saiu} ${mantidas} ${mantidas === 1 ? 'ficou (você não pode apagá-la)' : 'ficaram (você não pode apagá-las)'}.`
}
