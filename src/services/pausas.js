import { request } from './api.js'

/** Pausas e feriados da Konvex (33a): [{ codigo, nome, tipo, inicio, fim }] com datas AAAA-MM-DD. Gravar exige `configuracoes.editar`. */
export const pausas = {
  listar: () => request('/pausas', { auth: true }),
  gravar: lista => request('/config/pausas', { method: 'PUT', auth: true, body: { pausas: lista } }),
}
