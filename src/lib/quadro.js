/**
 * Quadro do projeto (sessão 32a): cálculos puros do arrastar, sem tela nem chamadas.
 * As regras espelham a API (`destinoNoQuadro` do backend) e usam o `pode` que vem em cada tarefa;
 * a API sempre confere de novo, e a tela desfaz o movimento se ela recusar.
 */

const FIXAS = ['analise', 'concluida']

/** Papel da coluna onde a tarefa está; sem coluna conhecida, pelo status (`analise`/`concluida`) ou `entrada`. */
const papelDeOrigem = (tarefa, colunaOrigem) =>
  colunaOrigem?.papel || tarefa.coluna?.papel || (FIXAS.includes(tarefa.status) ? tarefa.status : 'entrada')

/**
 * Leva a tarefa `codigo` para a coluna `colunaDestino`, logo antes da tarefa `antesDe` (null ou ausente da
 * coluna = fim). `porColuna` é { [colunaId]: tarefa[] }; devolve outro objeto, sem mexer no recebido.
 */
export function moverNoQuadro(porColuna, codigo, colunaDestino, antesDe) {
  let tarefa = null
  const novo = {}
  for (const [id, lista] of Object.entries(porColuna)) {
    novo[id] = lista.filter(t => {
      if (t.id !== codigo) return true
      tarefa = t
      return false
    })
  }
  if (!tarefa) return porColuna
  const destino = [...(novo[colunaDestino] || [])]
  const i = antesDe == null ? -1 : destino.findIndex(t => t.id === antesDe)
  if (i < 0) destino.push(tarefa)
  else destino.splice(i, 0, tarefa)
  novo[colunaDestino] = destino
  return novo
}

/**
 * Coluna onde o cartão cai de verdade ao ser solto em `colunaDestino` (id): vindo de uma coluna comum, soltar em
 * Concluído sem poder concluir direto (ou soltar em Em análise) vira pedido de revisão e cai na coluna `analise`.
 */
export function destinoReal(tarefa, colunaDestino, colunas) {
  const destino = (colunas || []).find(c => c.id === colunaDestino)
  if (!destino || tarefa.coluna?.id === colunaDestino) return colunaDestino
  if (FIXAS.includes(papelDeOrigem(tarefa))) return colunaDestino
  const analise = colunas.find(c => c.papel === 'analise')
  if (!analise) return colunaDestino
  if (destino.papel === 'analise') return analise.id
  if (destino.papel === 'concluida' && tarefa.pode && !tarefa.pode.concluiDireto) return analise.id
  return colunaDestino
}

/**
 * A pessoa pode soltar a tarefa saindo de `colunaOrigem` em `colunaDestino` (colunas com `id` e `papel`)?
 * Mesma coluna = reordenar; saindo de Concluído = reabrir (quem aprova); de Em análise para Concluído = aprovar;
 * de Em análise para outra = devolver (quem aprova) ou retirar o pedido (quem muda a situação); o resto = mudar a situação.
 * Tarefa sem `pode` (resposta antiga): a tela deixa e a API decide.
 */
export function permitido(tarefa, colunaOrigem, colunaDestino) {
  const pode = tarefa.pode
  if (!pode) return true
  if (!colunaDestino) return false
  const origemId = colunaOrigem?.id ?? tarefa.coluna?.id
  if (origemId === colunaDestino.id) return Boolean(pode.reordenar)
  const origem = papelDeOrigem(tarefa, colunaOrigem)
  if (origem === 'concluida') return Boolean(pode.aprovar)
  if (origem === 'analise') return colunaDestino.papel === 'concluida' ? Boolean(pode.aprovar) : Boolean(pode.aprovar || pode.mudarStatus)
  return Boolean(pode.mudarStatus)
}

/** Por que `permitido` recusou (texto do aviso da tela). */
export function motivoProibido(tarefa, colunaOrigem, colunaDestino) {
  const origem = papelDeOrigem(tarefa, colunaOrigem)
  if ((colunaOrigem?.id ?? tarefa.coluna?.id) === colunaDestino?.id) return 'Você não pode mudar a ordem desta tarefa.'
  if (origem === 'concluida') return 'Só quem aprova reabre uma tarefa concluída.'
  if (origem === 'analise' && colunaDestino?.papel === 'concluida') return 'Só quem aprova conclui uma tarefa em análise.'
  return 'Você não pode mudar esta tarefa de coluna.'
}

/** Prazo ('AAAA-MM-DD') antes de `hoje` ('AAAA-MM-DD') e a tarefa nem concluída nem em análise (trabalho entregue). */
export const atrasada = (tarefa, hoje) =>
  Boolean(tarefa.fim) && Boolean(hoje) && !FIXAS.includes(tarefa.status) && String(tarefa.fim).slice(0, 10) < String(hoje).slice(0, 10)
