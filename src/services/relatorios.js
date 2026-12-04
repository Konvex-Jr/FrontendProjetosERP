import { request } from './api.js'

const get = path => request(path, { auth: true })
const intervalo = ({ de, ate }) => `de=${encodeURIComponent(de)}&ate=${encodeURIComponent(ate)}`
// Filtros da 35b: só vão na URL quando preenchidos.
const extras = obj =>
  Object.entries(obj)
    .filter(([, v]) => v)
    .map(([k, v]) => `&${k}=${encodeURIComponent(v)}`)
    .join('')

/** Relatórios da gestão (sessão 35a), recortados pela alçada de quem consulta (a API decide). */
export const relatorios = {
  contribuicao: (periodo, { classe } = {}) => get(`/relatorios/contribuicao?${intervalo(periodo)}${extras({ classe })}`),
  alocacao: ({ ano, medida }) => get(`/relatorios/alocacao?ano=${ano}&medida=${medida}`),
  resumo: (periodo, { agrupar, classe } = {}) => get(`/relatorios/resumo?${intervalo(periodo)}${extras({ agrupar, classe })}`),
}
