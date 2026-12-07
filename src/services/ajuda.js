import { request } from './api.js'

/** Ajuda do Dash (sessão 29b): o que a pessoa já viu fica no servidor, então vale em qualquer aparelho. */
export const ajuda = {
  vistas: () => request('/ajuda/vistas', { auth: true }),
  marcar: chave => request('/ajuda/vistas', { method: 'POST', auth: true, body: { chave } }),
  limpar: () => request('/ajuda/vistas', { method: 'DELETE', auth: true }),
}

/** Caixa de sugestões: todo logado envia; a lista exige `sugestoes.ver`. */
export const sugestoes = {
  enviar: ({ tipo, texto, tela }) => request('/sugestoes', { method: 'POST', auth: true, body: { tipo, texto, tela } }),
  listar: () => request('/sugestoes', { auth: true }),
}
