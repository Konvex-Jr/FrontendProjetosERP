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

/** A pessoa lidera algum projeto ativo (pelos projetos que o app já carregou). */
export function lideraAlgum(projetos, me) {
  return !!me && (projetos || []).some(p => p.liderId === me && p.status === 'ativo')
}

/**
 * O que o Dash mostra sozinho agora. Nunca junto dos parabéns; antes de saber as vistas, nada.
 * `vistas`: Set de chaves ou null (ainda carregando).
 */
export function proximaAjuda({ vistas, parabensAberto, tela, temPasseio }) {
  if (!vistas || parabensAberto) return null
  if (!vistas.has('boas-vindas')) return 'boas-vindas'
  if (!tela || !temPasseio || vistas.has('passeios:desligados') || vistas.has(`passeio:${tela}`)) return null
  return 'passeio'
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
