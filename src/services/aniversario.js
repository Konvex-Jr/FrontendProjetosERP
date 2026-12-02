import { request } from './api.js'

/** Aniversariantes do dia (sessão 34a). O "já vi hoje" fica no servidor, então vale para todos os aparelhos. */
export const aniversario = {
  hoje: () => request('/aniversariantes/hoje', { auth: true }),
  visto: () => request('/aniversariantes/visto', { method: 'POST', auth: true, body: {} }),
}
