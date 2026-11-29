import { request } from './api.js'

const get = path => request(path, { auth: true })
const consulta = periodo =>
  periodo?.de && periodo?.ate ? `?de=${encodeURIComponent(periodo.de)}&ate=${encodeURIComponent(periodo.ate)}` : ''

/** Ocupação por contagem (sessão 32b). Sem período = semana atual (a API decide). */
export const ocupacao = {
  todas: periodo => get(`/ocupacao${consulta(periodo)}`),
  dePessoa: (codigo, periodo) => get(`/ocupacao/${codigo}${consulta(periodo)}`),
}
