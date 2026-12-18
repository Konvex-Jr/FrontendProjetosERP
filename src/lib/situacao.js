/**
 * Cor da situação: selo com contorno em `--kc-<cor>` e texto em `--kc-<cor>-t` (4,5:1 ou mais).
 * As cores são as da paleta do quadro.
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
