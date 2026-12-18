/**
 * Regras puras das janelas (pacote 3 da revisão visual): para onde o Tab leva o foco e se o rótulo
 * de um campo opcional precisa da marca "(opcional)". O gancho `useJanela` usa as duas.
 */

/**
 * Índice que recebe o foco quando a pessoa aperta Tab (ou Shift+Tab) dentro de uma janela.
 * `atual` = posição do elemento focado na lista de focáveis (-1 se o foco está fora dela, como no
 * fundo da janela). Devolve o índice para onde levar o foco, ou null quando o navegador já vai
 * para o lugar certo sozinho (meio da lista).
 */
export function alvoDoTab(atual, total, voltando) {
  if (!total) return null
  if (atual < 0) return voltando ? total - 1 : 0
  if (voltando && atual === 0) return total - 1
  if (!voltando && atual === total - 1) return 0
  return null
}

/** Rótulo de campo opcional: acrescenta " (opcional)" se o texto ainda não diz isso. Obrigatório fica como está. */
export function rotuloDoCampo(rotulo, opcional) {
  if (!opcional || !rotulo) return rotulo
  return /opcional/i.test(rotulo) ? rotulo : `${rotulo} (opcional)`
}
