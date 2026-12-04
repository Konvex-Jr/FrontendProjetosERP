import { fd, fm, iso } from './utils.js'
import { rotuloArea } from './periodos.js'

/** "14:00" → "14h"; "14:30" → "14h30". */
const horaCurta = hora => {
  if (!hora) return ''
  const [h, m] = String(hora).split(':')
  return `${Number(h)}h${m && m !== '00' ? m : ''}`
}

/** "03/12 às 14h" (sem hora: só a data). */
const quandoCapacitacao = c => (c.hora ? `${fm(c.data)} às ${horaCurta(c.hora)}` : fm(c.data))

/**
 * Selo de um item de "Precisa de você". Tom: perigo (vermelho), alerta (laranja de acento),
 * info (azul da Konvex).
 */
export function seloAcao(item) {
  switch (item.motivo) {
    case 'atrasada':
      return { texto: `Atrasada há ${item.dias} ${item.dias === 1 ? 'dia' : 'dias'}`, tom: 'perigo' }
    case 'para_aprovar':
      return { texto: 'Para aprovar', tom: 'info' }
    case 'vence_hoje':
      return { texto: 'Vence hoje', tom: 'alerta' }
    case 'vence_amanha':
      return { texto: 'Vence amanhã', tom: 'info' }
    case 'periodo_para_aprovar':
      return { texto: 'Aprovar período', tom: 'info' }
    case 'capacitacao':
      return { texto: item.quando === 'hoje' ? 'Capacitação hoje' : 'Capacitação amanhã', tom: item.quando === 'hoje' ? 'alerta' : 'info' }
    default:
      return { texto: '', tom: 'info' }
  }
}

/** Título do item de "Precisa de você" (tarefa ou capacitação). */
export const tituloAcao = item => item.tarefa?.titulo || item.capacitacao?.titulo || (item.pedido && item.pessoa?.nome) || ''

/** Frase completa de uma novidade (aviso gravado). A API já traz os nomes. */
export function fraseNovidade(aviso) {
  const quem = aviso.autor?.nome
  const titulo = aviso.tarefa ? `"${aviso.tarefa.titulo}"` : ''
  switch (aviso.tipo) {
    case 'tarefa_recebida':
      return quem ? `${quem} passou a tarefa ${titulo} para você` : `Você recebeu a tarefa ${titulo}`
    case 'tarefa_para_aprovar':
      return quem ? `${quem} pediu aprovação de ${titulo}` : `Pedido de aprovação de ${titulo}`
    case 'tarefa_aprovada':
      return quem ? `${quem} aprovou ${titulo}` : `A tarefa ${titulo} foi aprovada`
    case 'tarefa_devolvida':
      return quem ? `${quem} devolveu ${titulo}` : `A tarefa ${titulo} foi devolvida`
    case 'periodo_aprovado':
      return aviso.pedido ? `Seu período em ${aviso.pedido.area.nome} foi aprovado` : ''
    case 'periodo_recusado':
      if (!aviso.pedido) return ''
      return `Seu pedido de período em ${aviso.pedido.area.nome} foi recusado${aviso.motivo ? `: ${aviso.motivo}` : ''}`
    case 'capacitacao_nova':
      return `Capacitação nova: ${aviso.capacitacao.titulo}, ${quandoCapacitacao(aviso.capacitacao)}`
    case 'certificados_para_assinar':
      return `Certificados do projeto ${aviso.lote.projeto} para assinar`
    case 'certificado_disponivel':
      return `Seu certificado do projeto ${aviso.lote.projeto} está disponível`
    default:
      return ''
  }
}

/** Frase de uma pessoa acima do limite (seção "Equipe"). */
export const fraseEquipe = p => `${p.nome} está com ${p.carga} ${p.carga === 1 ? 'tarefa aberta' : 'tarefas abertas'} nesta semana`

/** Quanto tempo desde `quando` (ISO): agora, há N min, há N h, ontem ou dd/mm. */
export function haQuanto(quando, agora = new Date()) {
  const t = new Date(quando)
  const agoraT = new Date(agora)
  const min = Math.floor((agoraT - t) / 60000)
  if (min < 1) return 'agora'
  if (min < 60) return `há ${min} min`
  if (min < 24 * 60) return `há ${Math.floor(min / 60)} h`
  const ontem = new Date(agoraT)
  ontem.setDate(ontem.getDate() - 1)
  if (iso(t) === iso(ontem)) return 'ontem'
  return fm(iso(t))
}

/** Linha de baixo do item: projeto; em "Para aprovar", quem enviou e quando; na capacitação, a hora. */
export function detalheAcao(item, agora = new Date()) {
  if (item.pedido) return `${rotuloArea(item.pedido)}, de ${fd(item.pedido.inicio)} a ${fd(item.pedido.fim)}`
  if (item.motivo === 'para_aprovar' && item.pedidoPor)
    return `${item.pedidoPor.nome} enviou${item.pedidoEm ? ` ${haQuanto(item.pedidoEm, agora)}` : ''}`
  if (item.capacitacao) return item.capacitacao.hora ? `às ${horaCurta(item.capacitacao.hora)}` : ''
  return item.tarefa?.projeto?.nome || ''
}

const linkTarefa = (tarefa, comProjeto) =>
  `/tarefas?tarefa=${tarefa.codigo}${comProjeto && tarefa.projeto ? `&projeto=${tarefa.projeto.codigo}` : ''}`

/**
 * Rota de um item de "Precisa de você". Atrasada e a vencer são da própria pessoa ("Minhas tarefas");
 * "Para aprovar" é tarefa de outra pessoa: leva o projeto, para a tela Tarefas procurar nele.
 */
export function destinoAcao(item) {
  if (item.capacitacao) return `/capacitacoes/${item.capacitacao.codigo}`
  if (item.tarefa) return linkTarefa(item.tarefa, item.motivo === 'para_aprovar')
  // Pedido de período (34a): decide-se no perfil de quem pediu.
  if (item.pedido && item.pessoa) return `/perfil/${item.pessoa.codigo}`
  return null
}

/** Rota de uma novidade (mesma regra: "para aprovar" leva o projeto). */
export function destinoAviso(aviso) {
  if (aviso.capacitacao) return `/capacitacoes/${aviso.capacitacao.codigo}`
  if (aviso.tarefa) return linkTarefa(aviso.tarefa, aviso.tipo === 'tarefa_para_aprovar')
  // Resposta a um pedido de período (34a): o resultado está no próprio perfil.
  if (aviso.pedido) return '/perfil'
  // Certificado (36): o presidente abre o lote; a pessoa baixa no próprio perfil.
  if (aviso.lote) return aviso.tipo === 'certificados_para_assinar' ? `/certificados/${aviso.lote.codigo}` : '/perfil'
  return null
}

/** Número do sininho: vazio sem nada, "99+" acima de 99. */
export const textoNumero = n => (!n || n < 1 ? '' : n > 99 ? '99+' : String(n))

/** Texto do limite de sobrecarga em Configurações (singular com 1). */
export const textoLimiteSobrecarga = n => `Sobrecarga: mais de ${n} ${Number(n) === 1 ? 'tarefa aberta' : 'tarefas abertas'} na semana`
