/** Projetos de cliente x internos (geral da área e internos da área), sessão 23b. */

export const rotuloTipo = p => (p?.geralDaArea ? 'Geral da área' : p?.tipo === 'interno' ? 'Interno' : 'Cliente')

/** `tipo`: '' (todos), 'cliente' ou 'interno'; `areaId` vazio = todas as áreas. */
export const filtrarProjetos = (projetos, { tipo = '', areaId = '', classe = '' } = {}) =>
  (projetos || []).filter(
    p => (!tipo || p.tipo === tipo) && (!areaId || String(p.areaId) === String(areaId)) && (!classe || nomeDaClasse(p) === classe),
  )

const semAcento = texto =>
  String(texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()

/** Busca da lista de Projetos (pacote 7 da revisão visual): nome, líder, área ou classe, sem ligar para acento e maiúscula. */
export function buscarProjetos(projetos, busca) {
  const q = semAcento(busca).trim()
  if (!q) return projetos || []
  return (projetos || []).filter(p => [p.nome, p.lider?.nome, p.areaNome, nomeDaClasse(p)].some(x => semAcento(x).includes(q)))
}

/** Cartões (pacote 7): os gerais das áreas saem da grade e vão para a lista curta "Gerais das áreas", abaixo. */
export function separarGerais(projetos) {
  const lista = projetos || []
  return { projetos: lista.filter(p => !p.geralDaArea), gerais: lista.filter(p => p.geralDaArea) }
}

/** Pessoas na equipe atual: no projeto completo, as participações em aberto; no cartão, os `membros` que a API manda. */
export const pessoasNoProjeto = p => (p.cartao ? (p.membros || []).length : (p.participacoes || []).filter(x => !x.dataSaida).length)

/** Nome da classe do projeto (sessão 35b): o cartão traz o nome; o projeto completo, o objeto `{ codigo, nome }`. */
export const nomeDaClasse = p => (typeof p?.classe === 'string' ? p.classe : (p?.classe?.nome ?? null))

/** Classes que aparecem nos projetos da lista, em ordem alfabética (opções do filtro "Classe"; sessão 35b). */
export function classesDosProjetos(projetos) {
  return [...new Set((projetos || []).map(nomeDaClasse).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'))
}

/** Grupos para a tela: Clientes, depois uma área por grupo (ordem alfabética; geral primeiro, internos por nome). */
export function gruposDeProjetos(projetos) {
  // Aceita o projeto direto da API (com `area` aninhada) ou já com `areaId` e `areaNome`.
  projetos = (projetos || []).map(p => (p.area ? comArea(p) : p))
  const porNome = (a, b) => (a.nome || '').localeCompare(b.nome || '', 'pt-BR')
  const clientes = (projetos || []).filter(p => p.tipo !== 'interno').sort(porNome)
  const porArea = new Map()
  for (const p of (projetos || []).filter(p => p.tipo === 'interno')) {
    const chave = p.areaId ?? ''
    const g = porArea.get(chave) || { rotulo: p.areaNome || 'Sem área', lista: [] }
    g.lista.push(p)
    porArea.set(chave, g)
  }
  const areas = [...porArea.values()]
    .sort((a, b) => a.rotulo.localeCompare(b.rotulo, 'pt-BR'))
    .map(({ rotulo, lista }) => ({
      rotulo,
      projetos: lista.sort((a, b) => Number(Boolean(b.geralDaArea)) - Number(Boolean(a.geralDaArea)) || porNome(a, b)),
    }))
  return [{ rotulo: 'Clientes', projetos: clientes }, ...areas].filter(g => g.projetos.length)
}

export const TIPOS_PROJETO = [
  ['cliente', 'Cliente'],
  ['interno', 'Interno'],
]

/** Opções do filtro "Tipo" das telas de projetos. */
export const FILTRO_TIPO = [
  ['', 'Todos'],
  ['cliente', 'Clientes'],
  ['interno', 'Internos'],
]

/** Projeto da API (aninhado `area`) com `areaId` e `areaNome`, o formato que `filtrarProjetos` lê. */
export const comArea = p => ({ ...p, tipo: p.tipo || 'cliente', areaId: p.area?.codigo ?? null, areaNome: p.area?.nome ?? null })

/** Áreas que aparecem nos projetos da lista, em ordem alfabética (opções do filtro "Área"). */
export function areasDosProjetos(projetos) {
  const porCodigo = new Map()
  for (const p of projetos || []) if (p.areaId != null) porCodigo.set(p.areaId, p.areaNome || 'Área')
  return [...porCodigo].sort((a, b) => a[1].localeCompare(b[1], 'pt-BR'))
}

/** Aviso do formulário do projeto antes de enviar; vazio = pode enviar. */
export const erroDoFormularioProjeto = v => (v?.tipo === 'interno' && !v.codigoArea ? 'Escolha a área do projeto interno.' : '')

/** O texto da aba Equipe do projeto geral da área. */
export const TEXTO_EQUIPE_GERAL = 'A equipe é quem está na área (Pessoas › Áreas e cargos).'
