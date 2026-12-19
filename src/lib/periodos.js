import { fd } from './utils.js'

/**
 * Rótulos de área e cargo (sessão 37: a pessoa tem uma área e um cargo atuais; o histórico fica só no back).
 */

/** Cargo que aparece (32a, `cargoExibido` da API: { nome, area }) → "Gerente de Pessoas"; sem cargo, ''. */
const raizDoNome = s =>
  String(s)
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .slice(0, 6)
/** Cargo com a área, sem repetir quando o nome já diz a área: "Presidente", não "Presidente de Presidência" (pacote 8). */
export const rotuloCargo = c => (c?.nome ? (c.area && raizDoNome(c.nome) !== raizDoNome(c.area) ? `${c.nome} de ${c.area}` : c.nome) : '')

/** Área e cargo numa linha, como na coluna "Área e cargo" de Pessoas (pacote 7): "Execução, Assessor"; sem cargo, só a área. */
export const areaECargo = ({ area, cargo }) => (cargo?.nome ? `${area.nome}, ${cargo.nome}` : area.nome)

const dia = v => (v ? String(v).slice(0, 10) : null)

/** Período como trainee: trainee = até hoje (`fim: null`); quem já virou ativo, até `fimTrainee`. */
export function periodoTrainee(u) {
  const inicio = dia(u?.dataEntrada)
  if (!inicio) return null
  if (u.status === 'trainee') return { inicio, fim: null }
  const fim = dia(u.fimTrainee)
  return fim ? { inicio, fim } : null
}

/** Período de trainee numa linha, para os dados do perfil (sessão 37); sem período, null. */
export const textoTrainee = t => (t ? `${fd(t.inicio)} a ${t.fim ? fd(t.fim) : 'hoje'}` : null)

/**
 * Motivo da saída; inativo sem motivo = "Não informado". A API só manda o campo a quem cuida do cadastro de
 * pessoas: sem ele, null (a linha não aparece).
 */
export const rotuloMotivo = u => (u?.status === 'inativo' && u.motivoSaida !== undefined ? u.motivoSaida || 'Não informado' : null)

/**
 * Cargos que quem está logado pode dar no cadastro da pessoa (31a, regra da API em hierarquia.ts): o
 * presidente (posição 1) dá qualquer um; os demais, só cargos de posição maior (abaixo) que a sua; sem cargo, nenhum.
 * `manter` (código do cargo atual da pessoa) fica na lista, para a janela de edição mostrar o valor atual.
 */
export function cargosQuePodeDar(cargos, meuCargo, manter = null) {
  const minha = meuCargo?.posicao
  const pode = c => minha === 1 || (minha != null && (c.posicao ?? Infinity) > minha)
  return (cargos || []).filter(c => c.codigo === manter || pode(c))
}

/** Posição digitada no cargo: inteiro de 1 em diante; vazio ou outro valor = null (a tela avisa, sem mandar 0). */
export function lerPosicao(valor) {
  const texto = String(valor ?? '').trim()
  if (!/^\d+$/.test(texto)) return null
  const n = Number(texto)
  return n >= 1 ? n : null
}
