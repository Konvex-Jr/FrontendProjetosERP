import { request } from './api.js'

export const avisos = {
  listar: () => request('/avisos', { auth: true }),
  marcarLidos: codigos => request('/avisos/lidos', { method: 'PATCH', auth: true, body: codigos ? { codigos } : {} }),
  /**
   * Aprovar pelo painel: a regra da aprovação vale no back (PATCH do status para concluída). O painel pode estar
   * velho: só conclui se a tarefa ainda está em análise (senão 409 "A tarefa mudou desde que o painel abriu").
   * Chama a rota direto, sem importar services/tarefas: o sininho fica no pacote de entrada e aquele módulo não.
   */
  aprovar: codigo =>
    request(`/tarefas/${codigo}/status`, {
      method: 'PATCH',
      auth: true,
      body: { status: 'concluida', statusEsperado: 'analise' },
    }),
}
