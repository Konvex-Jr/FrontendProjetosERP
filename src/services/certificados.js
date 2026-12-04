import { request } from './api.js'

const c = encodeURIComponent

/**
 * Certificado por projeto com assinatura eletrônica (sessão 36). A pessoa lista e baixa os seus; o presidente
 * assina os lotes; o professor orientador e a validação usam rotas públicas (sem login).
 */
export const certificados = {
  listar: () => request('/certificados', { auth: true }),
  obter: codigo => request(`/certificados/${c(codigo)}`, { auth: true }),
  lotes: () => request('/certificados/lotes', { auth: true }),
  lote: codigo => request(`/certificados/lotes/${c(codigo)}`, { auth: true }),
  assinar: (codigo, senha) => request(`/certificados/lotes/${c(codigo)}/assinar`, { method: 'POST', auth: true, body: { senha } }),
  reenviar: codigo => request(`/certificados/lotes/${c(codigo)}/reenviar`, { method: 'POST', auth: true }),
  cancelar: codigo => request(`/certificados/lotes/${c(codigo)}/cancelar`, { method: 'POST', auth: true }),
  config: () => request('/config/certificado', { auth: true }),
  salvarConfig: ({ orientadorNome, orientadorEmail }) =>
    request('/config/certificado', { method: 'PUT', auth: true, body: { orientadorNome, orientadorEmail } }),
  // Públicas
  verLink: token => request(`/assinatura/${c(token)}`),
  pedirCodigo: token => request(`/assinatura/${c(token)}/codigo`, { method: 'POST' }),
  assinarComoProfessor: (token, codigo) => request(`/assinatura/${c(token)}/assinar`, { method: 'POST', body: { codigo } }),
  validar: codigo => request(`/validacao/${c(codigo)}`),
}
