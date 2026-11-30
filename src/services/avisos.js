import { request } from './api.js'
import { tarefas } from './tarefas.js'

export const avisos = {
  listar: () => request('/avisos', { auth: true }),
  marcarLidos: codigos => request('/avisos/lidos', { method: 'PATCH', auth: true, body: codigos ? { codigos } : {} }),
  /**
   * Aprovar pelo painel: a regra da aprovação vale no back (PATCH do status para concluída). O painel pode estar
   * velho: só conclui se a tarefa ainda está em análise (senão 409 "A tarefa mudou desde que o painel abriu").
   */
  aprovar: codigo => tarefas.alterarStatus(codigo, 'concluida', 'analise'),
}
