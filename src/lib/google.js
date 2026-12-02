/** Google Agenda integrado (sessão 34b): textos e estados puros. */

const RETORNOS = {
  ok: { tipo: 'sucesso', texto: 'Google Agenda conectado.' },
  cancelado: { tipo: 'aviso', texto: 'Conexão cancelada.' },
  outra_conta: { tipo: 'erro', texto: 'Use a mesma conta do seu login no sistema.' },
  fora_do_dominio: { tipo: 'erro', texto: 'Só contas da Konvex podem conectar.' },
  sem_permissao: { tipo: 'erro', texto: 'Marque a permissão da agenda na tela do Google e tente de novo.' },
  expirado: { tipo: 'erro', texto: 'O pedido expirou. Tente conectar de novo.' },
  falhou: { tipo: 'erro', texto: 'Não foi possível conectar ao Google. Tente de novo.' },
}

/** Aviso da volta do Google (`?google=<motivo>`); null para motivo desconhecido. */
export function textoDoRetorno(motivo) {
  return Object.hasOwn(RETORNOS, motivo) ? RETORNOS[motivo] : null
}

/** 'oculto' | 'desconectado' | 'conectado' | 'reconectar', a partir de GET /google/situacao. */
export function estadoDoCartao(s) {
  if (!s?.disponivel) return 'oculto'
  if (s.precisaReconectar) return 'reconectar'
  return s.conectado ? 'conectado' : 'desconectado'
}

/** Linha da Agenda quando os eventos do Google não vieram; '' quando não há nada a dizer. */
export function textoSituacaoAgenda(situacao, vendoOutraPessoa) {
  switch (situacao) {
    case 'desconectado':
      return vendoOutraPessoa
        ? 'Conecte seu Google Agenda para ver os compromissos do Google.'
        : 'Conecte seu Google Agenda no perfil para ver seus compromissos aqui.'
    case 'reconectar':
      return 'A conexão com o Google Agenda expirou. Conecte de novo no perfil.'
    case 'sem_acesso':
      return 'Esta pessoa não compartilha a agenda do Google com você.'
    case 'falhou':
      return 'Não foi possível ler o Google Agenda.'
    default:
      return ''
  }
}

const semChave = google => google === 'sem_conexao' || google === 'indisponivel'

/**
 * Toast de aviso depois de salvar (ou excluir) a reunião; '' quando deu certo ou não se aplica.
 * `estado` é o `googleEstado` da resposta: fora de 'nunca', há um evento no Google que não foi atualizado.
 * Na exclusão a API só responde 'sem_conexao' ou 'indisponivel' quando o evento existia.
 */
export function textoGoogleDaReuniao(google, excluindo = false, estado = 'nunca') {
  if (excluindo) {
    return google === 'falhou' || semChave(google) ? 'A reunião foi excluída, mas o evento pode ter ficado no Google Agenda.' : ''
  }
  if (google === 'falhou') return 'A reunião foi salva, mas não foi possível gravar no Google Agenda.'
  if (semChave(google) && estado !== 'nunca') return 'A reunião foi salva, mas o evento do Google Agenda não foi atualizado.'
  return ''
}

/** Toast do botão "Gravar no Google Agenda" quando não gravou. */
export function textoGravarNoGoogle(google) {
  return google === 'sem_conexao'
    ? 'Não foi possível gravar: quem criou a reunião precisa conectar o Google Agenda no perfil.'
    : 'Não foi possível gravar no Google Agenda.'
}

/**
 * Controle do Google na ficha da reunião: 'selo' (já gravada), 'gravar' (botão, só quem pode alterar),
 * 'link' (botão antigo, só quando não há evento no Google e quem criou está sem conexão) ou 'nenhum'.
 */
export function controleGoogleDaReuniao(r) {
  if (r?.google === 'gravada') return 'selo'
  // Evento que já existe no Google: o botão antigo criaria um segundo.
  const jaNoGoogle = r?.googleEstado === 'em_dia' || r?.googleEstado === 'pendente'
  if (r?.google === 'falhou' || r?.google === 'nao_gravada' || jaNoGoogle) return r.podeAlterar ? 'gravar' : 'nenhum'
  return 'link'
}
