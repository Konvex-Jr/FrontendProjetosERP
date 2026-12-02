import { request } from './api.js'

/** Google Agenda (sessão 34b). `conectar` devolve { url } do consentimento do Google. */
export const google = {
  situacao: () => request('/google/situacao', { auth: true }),
  conectar: () => request('/google/conectar', { method: 'POST', body: {}, auth: true }),
  desconectar: () => request('/google/conexao', { method: 'DELETE', auth: true }),
}
