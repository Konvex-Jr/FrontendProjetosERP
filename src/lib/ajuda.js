/**
 * Ajuda do Dash (sessão 29b): regras puras. Os textos ficam em src/ajuda/; as telas, em components/ajuda/.
 * Chaves gravadas no servidor por pessoa: `boas-vindas`, `passeios:desligados` e `passeio:<tela>`.
 */

/** Telas com passeio, pelo primeiro trecho do caminho. */
const TELAS = { '': 'dashboard', tarefas: 'tarefas', capacitacoes: 'capacitacoes', biblioteca: 'biblioteca', perfil: 'perfil' }

/** Caminho da rota → tela da ajuda (`null` = tela sem passeio nem tutoriais). */
export function telaDaRota(pathname) {
  if (typeof pathname !== 'string' || !pathname.startsWith('/')) return null
  const [, primeiro = '', segundo] = pathname.split('/')
  if (primeiro === 'projetos') return segundo ? 'projeto' : 'projetos'
  return TELAS[primeiro] ?? null
}

/** Caminho sem códigos (vai junto da sugestão): `/projetos/9f1c` → `/projetos/:id`. */
export function rotaSemDados(pathname) {
  const [, primeiro = '', segundo] = String(pathname || '/').split('/')
  return segundo ? `/${primeiro}/:id` : `/${primeiro}`
}

/** Tira o passo sem permissão e o passo cujo alvo não está na tela (escondido no celular, sem permissão...). */
export function passosVisiveis(passos, { pode, existe }) {
  return (passos || []).filter(p => (!p.permissao || pode(p.permissao)) && existe(p.alvo))
}

/** Alvo do passo que aponta para o próprio botão do Dash (existe em toda tela). */
export const ALVO_DASH = 'dash'

/**
 * O passeio não vale a pena agora: a tela tinha passos próprios, mas só o do botão do Dash apareceu
 * (tela ainda carregando, projeto sem acesso). Não abre e não conta como visto.
 */
export function soPassoDoDash(achados, todos) {
  const daTela = p => p.alvo !== ALVO_DASH
  return (todos || []).some(daTela) && !(achados || []).some(daTela)
}

/**
 * Tutoriais que valem para a pessoa: cada tutorial e cada passo pode ter `quando(ctx)`. Tutorial sem passo
 * restante some. `ctx = { pode, lideraAlgum, projeto? }`.
 */
export function tutoriaisDaPessoa(tutoriais, ctx) {
  return (tutoriais || [])
    .filter(t => !t.quando || t.quando(ctx))
    .map(t => ({ ...t, passos: t.passos.filter(p => !p.quando || p.quando(ctx)) }))
    .filter(t => t.passos.length > 0)
}

// Mesmos status ativos de `STATUS_ATIVOS` (services/projetos.js), sem puxar o serviço para cá.
const ATIVOS = ['em_execucao', 'atencao', 'bloqueado']

/** A pessoa lidera algum projeto ativo (pelos projetos que o app já carregou; status crus da API). */
export function lideraAlgum(projetos, me) {
  return !!me && (projetos || []).some(p => p.liderId === me && ATIVOS.includes(p.status))
}

/**
 * O que o Dash mostra sozinho agora. Nunca junto dos parabéns; antes de saber as vistas, nada.
 * `vistas`: Set de chaves ou null (ainda carregando). `adiada`: a pessoa chegou por um link de fora (`?tarefa=`,
 * de aviso ou e-mail) e está na ficha que veio abrir; a ajuda espera a próxima tela.
 */
export function proximaAjuda({ vistas, parabensAberto, tela, temPasseio, adiada }) {
  if (!vistas || parabensAberto || adiada) return null
  if (!vistas.has('boas-vindas')) return 'boas-vindas'
  if (!tela || !temPasseio || vistas.has('passeios:desligados') || vistas.has(`passeio:${tela}`)) return null
  return 'passeio'
}

/** "Começar o passeio" numa tela sem passeio (Pessoas, Configurações...) leva ao Dashboard; null = fica. */
export function rotaAoComecar(tela, passeios) {
  return tela && passeios[tela] ? null : '/'
}

export const TEXTO_SUGESTAO_MAXIMO = 2000

/** Mesmas regras do servidor (POST /sugestoes); null = pode enviar. */
export function validarSugestao({ tipo, texto }) {
  if (tipo !== 'problema' && tipo !== 'melhoria') return 'Escolha o tipo: problema ou melhoria.'
  const limpo = typeof texto === 'string' ? texto.trim() : ''
  if (!limpo) return 'Escreva a sugestão.'
  if (limpo.length > TEXTO_SUGESTAO_MAXIMO) return `A sugestão passa de ${TEXTO_SUGESTAO_MAXIMO} caracteres.`
  return null
}

const MARGEM = 12

/**
 * Onde o balão do passeio fica: embaixo do alvo se cabe; senão, à direita se o alvo está na beira esquerda (menu
 * lateral e o Dash no rodapé dele), alinhado embaixo com ele; senão em cima. Sempre dentro da tela, com 12 px de
 * margem. `alvo` = getBoundingClientRect; `balao` e `tela` = { largura, altura }.
 */
export function posicaoDoBalao(alvo, balao, tela) {
  const cabeEmbaixo = alvo.bottom + MARGEM + balao.altura <= tela.altura - MARGEM
  const naEsquerda = alvo.left < tela.largura / 4 && alvo.right + MARGEM + balao.largura <= tela.largura - MARGEM
  if (!cabeEmbaixo && naEsquerda) {
    const top = Math.max(MARGEM, Math.min(alvo.bottom - balao.altura, tela.altura - MARGEM - balao.altura))
    return { top, left: alvo.right + MARGEM, lado: 'direita' }
  }
  const top = cabeEmbaixo ? alvo.bottom + MARGEM : Math.max(MARGEM, alvo.top - MARGEM - balao.altura)
  const left = Math.min(Math.max(alvo.left, MARGEM), Math.max(MARGEM, tela.largura - balao.largura - MARGEM))
  return { top, left, lado: cabeEmbaixo ? 'baixo' : 'cima' }
}

/** Nome da tela no painel do Dash. */
export const NOME_DA_TELA = {
  dashboard: 'Dashboard',
  tarefas: 'Tarefas',
  projetos: 'Projetos',
  projeto: 'Projeto',
  capacitacoes: 'Capacitações',
  biblioteca: 'Biblioteca',
  perfil: 'Meu perfil',
}

const dataHoraSP = new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'America/Sao_Paulo',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

/** Linha da aba Sugestões (Configurações): data e hora de São Paulo; `ordem` mantém a ordenação pela data. */
export function linhaSugestao(s) {
  return {
    id: s.codigo,
    tipo: s.tipo === 'problema' ? 'Problema' : 'Melhoria',
    texto: s.texto,
    tela: s.tela || 'Não informada',
    autor: s.autorNome,
    quando: dataHoraSP.format(new Date(s.criadaEm)).replace(',', ''),
    ordem: s.criadaEm,
  }
}
