/** Texto de cada evento do histórico da tarefa (sessão 32b; nomes já vêm resolvidos da API). */

const ddmm = iso => (iso ? `${String(iso).slice(8, 10)}/${String(iso).slice(5, 7)}` : '—')
const etapa = c => c?.nome || 'uma etapa removida'
const pessoa = p => p?.nome || 'alguém que saiu'
const lista = ps => (ps || []).map(pessoa).join(', ')
const aspas = t => `“${t ?? ''}”`

function checklist(d) {
  switch (d.acao) {
    case 'incluido':
      return `incluiu ${aspas(d.depois)} no checklist`
    case 'retirado':
      return `tirou ${aspas(d.antes)} do checklist`
    case 'renomeado':
      return `renomeou ${aspas(d.antes)} para ${aspas(d.depois)} no checklist`
    case 'marcado':
      return `marcou ${aspas(d.texto)} no checklist`
    case 'desmarcado':
      return `desmarcou ${aspas(d.texto)} no checklist`
    case 'responsavel':
      return d.depois
        ? `passou ${aspas(d.texto)} para ${pessoa(d.depois)} no checklist`
        : `tirou o responsável de ${aspas(d.texto)} no checklist`
    default:
      return 'mudou o checklist'
  }
}

function responsaveis(d) {
  const partes = []
  if (d.incluidos?.length) partes.push(`incluiu ${lista(d.incluidos)}`)
  if (d.retirados?.length) partes.push(`tirou ${lista(d.retirados)}`)
  return `${partes.join(' e ') || 'mudou'} dos responsáveis`
}

function acao(e) {
  const d = e.dados || {}
  switch (e.tipo) {
    case 'criada':
      return `criou a tarefa em ${etapa(d.coluna)}`
    case 'movida':
      return `moveu de ${etapa(d.colunaDe)} para ${etapa(d.colunaPara)}`
    case 'enviada_analise':
      return 'enviou para análise'
    case 'aprovada':
      return 'aprovou'
    case 'devolvida':
      return `devolveu para ${etapa(d.colunaPara)}`
    case 'concluida':
      return 'concluiu'
    case 'reaberta':
      return `reabriu em ${etapa(d.colunaPara)}`
    case 'prazo':
      return d.antes?.dataInicio !== d.depois?.dataInicio && d.antes?.dataFim === d.depois?.dataFim
        ? `mudou o início de ${ddmm(d.antes?.dataInicio)} para ${ddmm(d.depois?.dataInicio)}`
        : `mudou o prazo de ${ddmm(d.antes?.dataFim)} para ${ddmm(d.depois?.dataFim)}`
    case 'responsaveis':
      return responsaveis(d)
    case 'conclusao_corrigida':
      return `corrigiu a conclusão para ${ddmm(d.depois)}`
    case 'titulo':
      return `mudou o título para ${aspas(d.depois)}`
    case 'descricao':
      return 'editou a descrição'
    case 'checklist':
      return checklist(d)
    case 'comentario':
      return d.acao === 'excluido' ? `apagou o comentário ${aspas(d.texto)}` : `comentou: ${aspas(d.texto)}`
    case 'excluida':
      return 'mandou para a lixeira'
    case 'restaurada':
      return 'restaurou da lixeira'
    // Cronograma (33a): a fase e as dependências vêm só com códigos, então o texto não diz os nomes.
    case 'fase':
      return d.depois ? 'mudou a fase' : 'tirou da fase'
    case 'pronto_quando':
      return d.depois ? `mudou o pronto quando para ${aspas(d.depois)}` : 'apagou o pronto quando'
    case 'horas':
      return d.depois != null ? `mudou as horas estimadas para ${String(d.depois).replace('.', ',')} h` : 'apagou as horas estimadas'
    case 'dependencias': {
      const mais = d.incluidas?.length || 0
      const menos = d.retiradas?.length || 0
      if (mais && !menos) return mais === 1 ? 'ligou uma dependência' : `ligou ${mais} dependências`
      if (menos && !mais) return menos === 1 ? 'tirou uma dependência' : `tirou ${menos} dependências`
      return 'mudou as dependências'
    }
    case 'requisitos': {
      const mais = d.incluidos?.length || 0
      const menos = d.retirados?.length || 0
      if (mais && !menos) return mais === 1 ? 'ligou um requisito' : `ligou ${mais} requisitos`
      if (menos && !mais) return menos === 1 ? 'tirou um requisito' : `tirou ${menos} requisitos`
      return 'mudou os requisitos'
    }
    default:
      return 'mudou a tarefa'
  }
}

/** "Ana Souza enviou para análise"; sem autor = "Sistema". */
export const textoEvento = e => `${e.autor?.nome || 'Sistema'} ${acao(e)}`

/** `{ quando: '28/11 14:05', texto }` no relógio local. */
export function linhaEvento(e) {
  const d = new Date(e.em)
  const dois = n => String(n).padStart(2, '0')
  return { quando: `${dois(d.getDate())}/${dois(d.getMonth() + 1)} ${dois(d.getHours())}:${dois(d.getMinutes())}`, texto: textoEvento(e) }
}
