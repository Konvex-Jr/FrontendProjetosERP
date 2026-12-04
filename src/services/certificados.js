import { request } from './api.js'

/** Certificado por projeto (sessão 36): a própria pessoa lista e gera; os nomes que assinam ficam em Configurações. */
export const certificados = {
  listar: () => request('/certificados', { auth: true }),
  obter: codigo => request(`/certificados/projetos/${encodeURIComponent(codigo)}`, { auth: true }),
  config: () => request('/config/certificado', { auth: true }),
  salvarConfig: ({ presidenteNome, orientadorNome }) =>
    request('/config/certificado', { method: 'PUT', auth: true, body: { presidenteNome, orientadorNome } }),
}
