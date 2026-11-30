import { request } from './api.js'

/** Limite de sobrecarga do sininho (ler: visões da gestão ou estrutura; gravar: estrutura). */
export const configAvisos = {
  obter: () => request('/config/avisos', { auth: true }),
  salvar: limiteSobrecarga => request('/config/avisos', { method: 'PUT', auth: true, body: { limiteSobrecarga } }),
}
