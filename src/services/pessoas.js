import { descartarRefresh, request, sessao } from './api.js'

/**
 * Chamadas diretas dos módulos Pessoas e Configurações.
 * Substituem o caminho antigo (up('u') + persistCollection) para estas telas.
 */
const get = path => request(path, { auth: true })
const send = (method, path, body) => request(path, { method, auth: true, body })

/** Campos vazios do formulário viram null, para a API limpar o valor. */
const vazioComoNull = dados => Object.fromEntries(Object.entries(dados).map(([k, v]) => [k, v === '' ? null : v]))

export const STATUS_PESSOA = [
  ['ativo', 'Ativo'],
  ['trainee', 'Trainee'],
  ['inativo', 'Inativo'],
]
export const CURSOS = ['Análise e Desenvolvimento de Sistemas', 'Ciência da Computação', 'Engenharia Elétrica', 'Engenharia Mecânica']
export const rotuloStatus = s => STATUS_PESSOA.find(([k]) => k === s)?.[1] || s || '—'

export const pessoas = {
  listar: () => get('/usuarios'),
  perfil: codigo => get(`/usuarios/${codigo}/perfil`),
  criar: dados => send('POST', '/usuarios', vazioComoNull(dados)),
  editar: (codigo, dados) => send('PUT', `/usuarios/${codigo}`, vazioComoNull(dados)),
  /** `areaECargo` ({ codigoArea, codigoCargo }) só na volta à EJ (sessão 37); sem ela, a API usa Assessor na área obrigatória. */
  alterarStatus: (codigo, status, dataSaida, motivoSaida, areaECargo) =>
    send('PATCH', `/usuarios/${codigo}/status`, {
      status,
      ...(dataSaida ? { dataSaida } : {}),
      ...(motivoSaida ? { motivoSaida } : {}),
      ...(areaECargo?.codigoArea ? { codigoArea: areaECargo.codigoArea } : {}),
      ...(areaECargo?.codigoCargo ? { codigoCargo: areaECargo.codigoCargo } : {}),
    }),
  /** Reenvia o convite (quem ainda não criou senha) ou manda link de redefinição: `{ enviado, tipo: 'convite' | 'redefinir' }`. */
  enviarLinkSenha: codigo => send('POST', `/usuarios/${codigo}/link-senha`),
}

export const minhaConta = {
  editarPerfil: dados => send('PUT', '/auth/perfil', vazioComoNull(dados)),
  /**
   * A troca encerra todas as sessões da pessoa na hora, inclusive o token desta aba; a resposta traz a sessão
   * nova, que entra no lugar (mesma pessoa, por isso `renovacao`). Se a aba mudou de sessão enquanto a API
   * respondia (expirou, a pessoa saiu ou outra entrou), a sessão nova não é gravada: religaria a conta numa aba que
   * já está no login. Ela é revogada, e a senha fica trocada.
   */
  trocarSenha: async (senhaAtual, novaSenha) => {
    const geracao = sessao.geracao
    const r = await send('PUT', '/auth/senha', { senhaAtual, novaSenha })
    if (!r?.token) return r
    if (sessao.geracao === geracao && sessao.ativa) sessao.salvar({ token: r.token, refreshToken: r.refreshToken }, { renovacao: true })
    else descartarRefresh(r.refreshToken)
    return r
  },
  /** Foto já recortada (Blob image/webp): vai como bytes no corpo, pelo mesmo caminho dos anexos. */
  enviarFoto: blob => request('/auth/foto', { method: 'PUT', auth: true, body: blob }),
  removerFoto: () => send('DELETE', '/auth/foto'),
}

export const configuracoes = {
  areas: () => get('/areas'),
  cargos: () => get('/cargos'),
  senioridades: () => get('/senioridades'),
  /** Classes de projeto (sessão 31b): landing page, CRM... Todos leem; quem configura a estrutura cria e renomeia. */
  classes: () => get('/classes-projeto'),
  salvarArea: (codigo, dados) => send(codigo ? 'PUT' : 'POST', codigo ? `/areas/${codigo}` : '/areas', dados),
  salvarCargo: (codigo, dados) => send(codigo ? 'PUT' : 'POST', codigo ? `/cargos/${codigo}` : '/cargos', dados),
  permissoes: () => get('/permissoes'),
  salvarPermissoes: (chave, permissoes) => send('PUT', `/permissoes/${chave}`, { permissoes }),
  salvarClasse: (codigo, dados) => send(codigo ? 'PUT' : 'POST', codigo ? `/classes-projeto/${codigo}` : '/classes-projeto', dados),
  salvarSenioridade: (codigo, dados) => send(codigo ? 'PUT' : 'POST', codigo ? `/senioridades/${codigo}` : '/senioridades', dados),
  excluirSenioridade: codigo => send('DELETE', `/senioridades/${codigo}`),
}
