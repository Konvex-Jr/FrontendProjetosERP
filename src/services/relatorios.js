import { request } from './api.js'

const get = path => request(path, { auth: true })
const intervalo = ({ de, ate }) => `de=${encodeURIComponent(de)}&ate=${encodeURIComponent(ate)}`

/** Relatórios da gestão (sessão 35a), recortados pela alçada de quem consulta (a API decide). */
export const relatorios = {
  contribuicao: periodo => get(`/relatorios/contribuicao?${intervalo(periodo)}`),
  alocacao: ({ ano, medida }) => get(`/relatorios/alocacao?ano=${ano}&medida=${medida}`),
  resumo: periodo => get(`/relatorios/resumo?${intervalo(periodo)}`),
}
