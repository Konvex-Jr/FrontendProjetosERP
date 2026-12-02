import { request } from './api.js'

/** Aniversariantes do dia (sessão 34a). O "já vi hoje" fica no servidor, então vale para todos os aparelhos. */
export const aniversario = {
  hoje: () => request('/aniversariantes/hoje', { auth: true }),
  /** `dia` = o dia que a tela mostrou (vem de `hoje()`): fechar depois da meia-noite não consome os parabéns do dia seguinte. */
  visto: dia => request('/aniversariantes/visto', { method: 'POST', auth: true, body: dia ? { dia } : {} }),
}
