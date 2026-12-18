/**
 * Cor do ponto de situação (pacote 4 da revisão visual): ponto de 8 px e texto, sem fundo.
 * As cores são as da paleta do quadro (`--kc-<cor>`). O âmbar dá 2,86:1 no branco: o ponto nunca aparece sem o texto.
 */
const CORES = {
  // Pendente, planejado, arquivado: cinza
  pendente: 'cinza',
  planejado: 'cinza',
  arquivado: 'cinza',
  inativo: 'cinza',
  realizada: 'cinza',
  // Em andamento: azul
  em_execucao: 'azul',
  andamento: 'azul',
  trainee: 'azul',
  // Atenção: amarelo
  atencao: 'amarelo',
  lotada: 'amarelo',
  aguardando: 'amarelo',
  // Em análise, bloqueado: roxo
  analise: 'roxo',
  bloqueado: 'roxo',
  // Concluído, ativo: verde
  concluido: 'verde',
  concluida: 'verde',
  ativo: 'verde',
  aberta: 'verde',
  inscrito: 'verde',
  // Atrasado: vermelho
  atrasada: 'vermelho',
  atrasado: 'vermelho',
}

/** Cor (`cinza`, `azul`, `amarelo`, `roxo`, `verde`, `vermelho`) da situação; desconhecida = cinza. */
export const corDaSituacao = s => CORES[s] || 'cinza'

/** "10 de 10 vagas livres": vagas que sobram, nunca negativo; uma vaga no singular. */
export function textoVagasLivres(vagas, inscritos) {
  const total = Number(vagas) || 0
  const livres = Math.max(0, total - (Number(inscritos) || 0))
  return `${livres} de ${total} ${total === 1 ? 'vaga livre' : 'vagas livres'}`
}
