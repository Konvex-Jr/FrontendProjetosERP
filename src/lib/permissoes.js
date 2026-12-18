/**
 * Grade de permissões (sessão 31a): cálculos puros da aba Configurações → Permissões.
 * A API manda o catálogo (chave, rótulo, descrição, grupo) e as colunas (cargos e conjuntos).
 */

/** Grupos na ordem em que aparecem no catálogo, cada um com as suas permissões. */
export function linhasPorGrupo(catalogo) {
  const grupos = []
  for (const item of catalogo || []) {
    let grupo = grupos.find(g => g.grupo === item.grupo)
    if (!grupo) grupos.push((grupo = { grupo: item.grupo, itens: [] }))
    grupo.itens.push(item)
  }
  return grupos
}

/** Liga ou desliga uma permissão, sem mexer na lista recebida. */
export function alternar(permissoes, chave) {
  return permissoes.includes(chave) ? permissoes.filter(p => p !== chave) : [...permissoes, chave]
}

/** Se a coluna mudou (a ordem não importa). */
export function mudou(antes, depois) {
  return antes.length !== depois.length || antes.some(p => !depois.includes(p))
}

/** O que estava ligado e saiu (para confirmar antes de gravar). */
export function desligadas(antes, depois) {
  return antes.filter(p => !depois.includes(p))
}

/**
 * Colunas que a pessoa altera e que mudaram no rascunho, na ordem da grade, com as permissões novas e as que saem
 * (um botão só grava todas; 29/11).
 */
export function colunasAlteradas(colunas, original, rascunho) {
  return colunas
    .filter(c => c.podeAlterar && mudou(original[c.chave] || [], rascunho[c.chave] || []))
    .map(c => ({
      chave: c.chave,
      nome: c.nome,
      permissoes: rascunho[c.chave] || [],
      saem: desligadas(original[c.chave] || [], rascunho[c.chave] || []),
    }))
}

/** Botão da barra de salvar: "Salvar alterações"; enquanto grava, "Salvando…" (a quantidade fica ao lado, na barra). */
export function textoBotaoSalvar(salvando) {
  return salvando ? 'Salvando…' : 'Salvar alterações'
}

/** Quantas caixas mudaram no rascunho, somando as colunas alteradas (permissões que entram e que saem). */
export function quantasAlteracoes(alteradas, original) {
  return alteradas.reduce((n, c) => {
    const antes = original[c.chave] || []
    return n + c.saem.length + c.permissoes.filter(p => !antes.includes(p)).length
  }, 0)
}

/** Texto da barra de salvar (pacote 8): "Nenhuma alteração ainda", "1 alteração", "3 alterações". */
export function textoAlteracoes(n) {
  if (!n) return 'Nenhuma alteração ainda'
  return n === 1 ? '1 alteração' : `${n} alterações`
}

const ABAS = [
  ['areas', 'Áreas', 'config.estrutura'],
  ['cargos', 'Cargos', 'config.estrutura'],
  ['senioridades', 'Senioridades', 'config.estrutura'],
  ['classes', 'Classes de projeto', 'config.estrutura'],
  ['avisos', 'Avisos', 'config.estrutura'],
  ['pausas', 'Pausas e feriados', 'config.estrutura'],
  ['permissoes', 'Permissões', 'permissoes.gerir'],
  ['sugestoes', 'Sugestões', 'sugestoes.ver'],
]

/** Abas de Configurações que a pessoa pode usar, como pares [chave, rótulo]. */
export function abasConfiguracoes(pode) {
  return ABAS.filter(([, , permissao]) => pode(permissao)).map(([k, l]) => [k, l])
}
