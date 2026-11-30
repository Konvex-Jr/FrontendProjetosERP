import { request } from './api.js'
import { tarefas } from './tarefas.js'

export const avisos = {
  listar: () => request('/avisos', { auth: true }),
  marcarLidos: codigos => request('/avisos/lidos', { method: 'PATCH', auth: true, body: codigos ? { codigos } : {} }),
  /** Aprovar pelo painel: a regra da aprovação vale no back (PATCH do status para concluída). */
  aprovar: codigo => tarefas.alterarStatus(codigo, 'concluida'),
}
