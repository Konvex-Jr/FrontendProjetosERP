import { request } from './api.js'

const base = pid => `/projetos/${pid}/requisitos`

/** Requisitos do projeto (sessão 33b). Escrita só do líder e da gestão (a API confere). */
export const requisitos = {
  /** [{ codigo, tipo, numero, texto, rotulo }] na ordem RF, RNF, RN, AC. */
  listar: pid => request(base(pid), { auth: true }),
  /** `textos` já dividido (dividirTexto); devolve os criados. */
  criar: (pid, tipo, textos) => request(base(pid), { method: 'POST', auth: true, body: { tipo, textos } }),
  editar: (pid, codigo, texto) => request(`${base(pid)}/${codigo}`, { method: 'PUT', auth: true, body: { texto } }),
  /** Ligado a tarefa = 409 REQUISITO_EM_USO. */
  excluir: (pid, codigo) => request(`${base(pid)}/${codigo}`, { method: 'DELETE', auth: true }),
}
