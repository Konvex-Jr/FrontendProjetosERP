/**
 * Períodos da pessoa nas áreas (sessão 23a). Período = [início, fim): fim vazio = atual.
 * As regras de data repetem as do back (`PeriodoArea`), para avisar antes de enviar.
 */

const dataISO = valor => (valor ? String(valor).slice(0, 10) : '')

/** Atuais por nome da área; anteriores com o fim mais recente primeiro. */
export function separarPeriodos(periodos) {
  const lista = periodos || []
  const atuais = lista.filter(p => !p.fim).sort((a, b) => a.area.nome.localeCompare(b.area.nome, 'pt-BR'))
  const anteriores = lista
    .filter(p => p.fim)
    .sort((a, b) => dataISO(b.fim).localeCompare(dataISO(a.fim)) || dataISO(b.inicio).localeCompare(dataISO(a.inicio)))
  return { atuais, anteriores }
}

/** "Gerente de Inovação"; sem cargo, só a área. */
export const rotuloArea = ({ area, cargo }) => (cargo ? `${cargo.nome} de ${area.nome}` : area.nome)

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

/** Todas as áreas atuais da pessoa, para a busca e a ordenação da coluna: "Execução, Assessor; Inovação". Sem área, "—". */
export const textoAreasECargos = areas => (areas || []).map(areaECargo).join('; ') || '—'

/** Áreas atuais para mostrar abaixo do cargo, sem repetir a área do cargo que já aparece (29/11). */
export const areasSemOCargo = (areas, cargoExibido) =>
  (areas || []).filter(a => !(cargoExibido?.area && a.area.nome === cargoExibido.area && a.cargo)).map(rotuloArea)

/**
 * Troca de cargo (32a): mensagem do primeiro problema ou null. `v` = { codigoCargo, data } (data AAAA-MM-DD);
 * `periodo` = o período aberto (inicio da API). A data fica entre o dia seguinte ao início e hoje.
 */
export function erroTroca(v, periodo, hojeISO) {
  if ((v.codigoCargo || '') === (periodo.cargo?.codigo || '')) return 'Escolha um cargo diferente do atual.'
  if (!v.data) return 'Informe a data da troca.'
  if (v.data <= dataISO(periodo.inicio)) return 'A troca precisa ser depois do início do período atual.'
  if (v.data > hojeISO) return 'A data da troca não pode ser no futuro.'
  return null
}

/** Mensagem do primeiro problema nas datas (AAAA-MM-DD) ou null. */
export function erroDatas({ inicio, fim }, hojeISO) {
  const i = dataISO(inicio)
  const f = dataISO(fim)
  if (!i) return 'Informe o início do período.'
  if (i > hojeISO) return 'O início do período não pode ser no futuro.'
  if (f && f > hojeISO) return 'O fim do período não pode ser no futuro.'
  if (f && f <= i) return 'O fim do período deve ser depois do início.'
  return null
}

/**
 * Pedido de período pela própria pessoa (34a): só período já encerrado. Mensagem do primeiro problema ou null.
 */
export function erroPedido({ inicio, fim }, hojeISO) {
  const f = dataISO(fim)
  if (!dataISO(inicio)) return 'Informe o início do período.'
  if (!f) return 'Informe quando o período terminou.'
  if (f > hojeISO) return 'O pedido é só para períodos já encerrados.'
  return erroDatas({ inicio, fim }, hojeISO)
}

/** Pedidos na ordem da tela: pendentes primeiro, depois os recusados; em cada grupo, o período mais recente antes. */
export function ordenarPedidos(pedidos) {
  const peso = p => (p.situacao === 'pendente' ? 0 : 1)
  return [...(pedidos || [])]
    .filter(p => p.situacao !== 'aprovado')
    .sort((a, b) => peso(a) - peso(b) || dataISO(b.inicio).localeCompare(dataISO(a.inicio)))
}

const dia = v => (v ? String(v).slice(0, 10) : null)

/** Período como trainee: trainee = até hoje (`fim: null`); quem já virou ativo, até `fimTrainee`. */
export function periodoTrainee(u) {
  const inicio = dia(u?.dataEntrada)
  if (!inicio) return null
  if (u.status === 'trainee') return { inicio, fim: null }
  const fim = dia(u.fimTrainee)
  return fim ? { inicio, fim } : null
}

/** Motivo da saída; inativo sem motivo = "Não informado". */
export const rotuloMotivo = u => (u?.status === 'inativo' ? u.motivoSaida || 'Não informado' : null)

/**
 * Cargos que quem está logado pode dar ao lançar ou trocar período (31a, regra da API em hierarquia.ts): o
 * presidente (posição 1) dá qualquer um; os demais, só cargos de posição maior (abaixo) que a sua; sem cargo, nenhum.
 * `manter` (código do cargo que o período já tem) fica na lista, para a janela de edição mostrar o valor atual.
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
