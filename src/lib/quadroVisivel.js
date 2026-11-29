/** Quadro com muitos cartões (sessão 32b): cada coluna mostra 20 e um "Ver mais (N)" que mostra mais 20. */
export const CARTOES_POR_VEZ = 20

export function cartoesVisiveis(cartoes, mostrados = CARTOES_POR_VEZ) {
  const lista = cartoes || []
  return { visiveis: lista.slice(0, mostrados), restantes: Math.max(0, lista.length - mostrados) }
}
