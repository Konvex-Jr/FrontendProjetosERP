import { request } from './api.js'
import alerts from '../lib/alerts.js'
import { enviarVarios, resumoFalhas } from './anexos.js'
import { podeRetirar } from '../lib/quadro.js'

/**
 * Chamadas diretas do módulo Tarefas.
 * Substituem o caminho antigo (up('t') + persistCollection).
 * As tarefas usam o formato da tela (adaptTask): id, inicio, fim, responsaveis, dependeDe, checklist.
 */
const get = path => request(path, { auth: true })
const send = (method, path, body) => request(path, { method, auth: true, body })

/** Data do formulário (AAAA-MM-DD) ao meio-dia, para não mudar de dia com o fuso. */
export const dataApi = valor => (valor ? new Date(`${String(valor).slice(0, 10)}T12:00:00`).toISOString() : null)

const base = t => ({
  titulo: (t.titulo || '').trim(),
  dataInicio: dataApi(t.inicio),
  dataFim: dataApi(t.fim),
  descricao: t.descricao || null,
  codigosResponsaveis: t.responsaveis || [],
})

/** Horas do formulário ("2,5", 3, '') → número ou null (a API valida o intervalo). */
const horasApi = v => {
  if (v === '' || v == null) return null
  const n = Number(String(v).replace(',', '.'))
  return Number.isFinite(n) ? n : null
}

const lista = v => (Array.isArray(v) ? v : [])
const mesmaLista = (a, b) => JSON.stringify(lista(a)) === JSON.stringify(lista(b))
const mesmoConjunto = (a, b) => lista(a).length === lista(b).length && lista(a).every(c => lista(b).includes(c))

/** De onde a tarefa é: o nome do projeto. */
export const origemTarefa = t => t.projetoNome || 'Projeto'

/** O responsável do item ainda é responsável da tarefa? (a janela mostra "Ninguém" quando não é) */
const responsavelNaTarefa = (t, i) => Boolean(i.responsavel) && (t.responsaveis || []).includes(i.responsavel)

/** Corpo do POST /tarefas: toda tarefa tem projeto. */
export const corpoNovaTarefa = (codigoProjeto, t) => ({
  codigoProjeto,
  ...base(t),
  ...(t.colunaId ? { codigoColuna: t.colunaId } : {}),
  ...(t.faseId ? { codigoFase: t.faseId } : {}),
  ...(t.prontoQuando?.trim() ? { prontoQuando: t.prontoQuando.trim() } : {}),
  ...(horasApi(t.horas) != null ? { horasEstimadas: horasApi(t.horas) } : {}),
  ...(lista(t.dependeDe).length ? { dependeDe: t.dependeDe } : {}),
  ...(lista(t.requisitos).length ? { requisitos: t.requisitos } : {}),
  checklist: (t.checklist || []).map(i => ({
    texto: i.texto,
    feito: Boolean(i.feito),
    ...(responsavelNaTarefa(t, i) ? { codigoResponsavel: i.responsavel } : {}),
  })),
})

/**
 * Corpo do PUT /tarefas/:codigo (envia tudo; a API ignora responsáveis quando quem edita é membro).
 * `codigoColuna` só vai quando a etapa muda em relação a `antes`: na API ele vence o status, e mandar a
 * coluna atual prenderia a tarefa nela (ex.: reabrir arrastando a concluída para uma semana na tela Tarefas).
 * Sem `codigoColuna`, a API leva a tarefa para a coluna do status.
 */
export const corpoTarefa = (t, antes) => ({
  ...base(t),
  status: t.status,
  ...(t.coluna && t.coluna.id !== antes?.coluna?.id ? { codigoColuna: t.coluna.id } : {}),
  // Cronograma (33a): só o que mudou; omitir mantém, lista vazia limpa as predecessoras.
  ...(!mesmaLista(t.dependeDe, antes?.dependeDe) ? { dependeDe: lista(t.dependeDe) } : {}),
  ...((t.faseId ?? null) !== (antes?.faseId ?? null) ? { codigoFase: t.faseId ?? null } : {}),
  ...((t.prontoQuando || '').trim() !== (antes?.prontoQuando || '').trim() ? { prontoQuando: (t.prontoQuando || '').trim() || null } : {}),
  ...(horasApi(t.horas) !== horasApi(antes?.horas) ? { horasEstimadas: horasApi(t.horas) } : {}),
  // Requisitos (33b): só se mudou (a ordem não conta).
  ...(!mesmoConjunto(t.requisitos, antes?.requisitos) ? { requisitos: lista(t.requisitos) } : {}),
  checklist: (t.checklist || []).map(i => ({
    codigo: i.id,
    texto: i.texto,
    feito: Boolean(i.feito),
    codigoResponsavel: responsavelNaTarefa(t, i) ? i.responsavel : null,
  })),
  // A data só vai quando foi corrigida: reenviá-la revalidaria uma tarefa concluída antes do início.
  ...(antes?.status === 'concluida' && t.status === 'concluida' && t.conclusao && t.conclusao !== antes.conclusao
    ? { dataConclusao: dataApi(t.conclusao) }
    : {}),
})

/**
 * Erro de quadro desatualizado: a coluna sumiu (`COLUNA_DE_OUTRO_PROJETO`) ou o quadro mudou durante
 * a gravação (409 `QUADRO_MUDOU`). A tela mostra `error.message` e recarrega.
 */
export const quadroDesatualizado = error => ['COLUNA_DE_OUTRO_PROJETO', 'QUADRO_MUDOU'].includes(error?.codigo)

/** A fase escolhida sumiu ou é de outro projeto (400 `FASE_INVALIDA`): a tela mostra o erro e recarrega as fases. */
export const faseDesatualizada = error => error?.codigo === 'FASE_INVALIDA'

/** Só o status mudou (mesma etapa)? Então basta o PATCH. Etapa junto vai pela edição. */
export function soMudouStatus(antes, depois) {
  const semStatus = t => JSON.stringify({ ...t, status: undefined, conclusao: undefined, coluna: undefined })
  return antes.status !== depois.status && antes.coluna?.id === depois.coluna?.id && semStatus(antes) === semStatus(depois)
}

/** Só a etapa (coluna) mudou? Então basta o PATCH da coluna. */
export function soMudouEtapa(antes, depois) {
  const semEtapa = t => JSON.stringify({ ...t, coluna: undefined })
  return antes.coluna?.id !== depois.coluna?.id && Boolean(depois.coluna) && semEtapa(antes) === semEtapa(depois)
}

/** Só a data de conclusão mudou (continua concluída)? Então basta o PATCH da conclusão. */
export function soMudouConclusao(antes, depois) {
  const semData = t => JSON.stringify({ ...t, conclusao: undefined })
  return (
    antes.status === 'concluida' &&
    depois.status === 'concluida' &&
    Boolean(depois.conclusao) &&
    antes.conclusao !== depois.conclusao &&
    semData(antes) === semData(depois)
  )
}

export const tarefas = {
  listar: (filtro = {}) => {
    const qs = new URLSearchParams(Object.entries(filtro).filter(([, v]) => v)).toString()
    return get('/tarefas' + (qs ? '?' + qs : ''))
  },
  criar: (codigoProjeto, t) => send('POST', '/tarefas', corpoNovaTarefa(codigoProjeto, t)),
  editar: (t, antes) => send('PUT', `/tarefas/${t.id}`, corpoTarefa(t, antes)),
  /** `statusEsperado` (32c, opcional): o back recusa com 409 TAREFA_MUDOU se a tarefa não estiver mais nele. */
  alterarStatus: (codigo, status, statusEsperado) =>
    send('PATCH', `/tarefas/${codigo}/status`, statusEsperado ? { status, statusEsperado } : { status }),
  /** Coluna e posição (32a): `antesDe` = tarefa que fica logo depois; null = fim da coluna. */
  mover: (codigo, codigoColuna, antesDe = null) => send('PATCH', `/tarefas/${codigo}/coluna`, { codigoColuna, antesDe: antesDe ?? null }),
  corrigirConclusao: (codigo, data) => send('PATCH', `/tarefas/${codigo}/conclusao`, { dataConclusao: dataApi(data) }),
  marcarItem: (codigo, item, feito) => send('PATCH', `/tarefas/${codigo}/checklist/${item}`, { feito: Boolean(feito) }),
  excluir: codigo => send('DELETE', `/tarefas/${codigo}`),
  comentarios: codigo => get(`/tarefas/${codigo}/comentarios`),
  historico: codigo => get(`/tarefas/${codigo}/historico`),
  lixeira: codigoProjeto => get(`/projetos/${codigoProjeto}/lixeira`),
  restaurar: codigo => send('POST', `/tarefas/${codigo}/restaurar`),
  esvaziarLixeira: codigoProjeto => send('DELETE', `/projetos/${codigoProjeto}/lixeira`),
  comentar: (codigo, texto) => send('POST', `/tarefas/${codigo}/comentarios`, { texto }),
  anexos: codigo => get(`/tarefas/${codigo}/anexos`),
  apagarComentario: (codigo, codigoComentario) => send('DELETE', `/tarefas/${codigo}/comentarios/${codigoComentario}`),
  /** Salva usando PATCH quando só a etapa, só o status ou só a data de conclusão mudou; senão PUT. */
  salvar: (antes, depois) =>
    soMudouConclusao(antes, depois)
      ? tarefas.corrigirConclusao(depois.id, depois.conclusao)
      : soMudouEtapa(antes, depois)
        ? tarefas.mover(depois.id, depois.coluna.id)
        : soMudouStatus(antes, depois)
          ? tarefas.alterarStatus(depois.id, depois.status)
          : tarefas.editar(depois, antes),
}

/**
 * Nova tarefa completa (sessão 24b): cria (POST com descrição e checklist) e depois envia os anexos escolhidos
 * para a tarefa criada, um por vez. Falha de anexo não desfaz a tarefa: volta em `falhas` ({ nome, erro }).
 * Falha ao criar sobe como erro (nenhum anexo é enviado).
 */
export async function criarComAnexos(codigoProjeto, rascunho, arquivos, { criar = tarefas.criar, enviar = enviarVarios } = {}) {
  const criada = await criar(codigoProjeto, rascunho)
  const { falhas } = arquivos?.length ? await enviar('tarefas', criada.codigo, arquivos) : { falhas: [] }
  return { criada, falhas }
}

/**
 * "Criar tarefa" da janela (Tarefas e Projeto): cria com os anexos, mostra os avisos e recarrega a tela (`aoCriar`).
 * Se algum anexo falhou, a tarefa fica criada: avisa quais arquivos não subiram e abre a tarefa (`abrir(codigo)`)
 * para reenviar. Devolve false quando a tarefa não foi criada (a janela continua aberta com o rascunho).
 */
export async function criarDaJanela(rascunho, arquivos, { aoCriar, abrir }) {
  let resultado
  try {
    resultado = await criarComAnexos(rascunho.projetoId, rascunho, arquivos)
  } catch (error) {
    // Coluna apagada ou quadro mudado por outra pessoa: recarrega para a janela pegar as etapas novas.
    if (quadroDesatualizado(error) || faseDesatualizada(error)) await Promise.resolve(aoCriar?.()).catch(() => {})
    alerts.error('Não foi possível criar a tarefa', error.message)
    return false
  }
  const { criada, falhas } = resultado
  await Promise.resolve(aoCriar?.()).catch(() => {})
  if (!falhas.length) {
    alerts.toastSuccess('Tarefa criada')
    return
  }
  await alerts.error('Alguns anexos não foram enviados', resumoFalhas(falhas))
  abrir?.(criada.codigo)
}

/**
 * O que a pessoa pode fazer nas tarefas do projeto. Desde a 32a cada tarefa traz `pode` da API
 * (`editar`, `mudarStatus`, `reordenar`, `aprovar`, `concluiDireto`, `comentar`) e as funções por tarefa usam ele;
 * o cálculo local (gestão e líder organizam; participante conclui as suas) só vale para tarefa sem `pode`.
 * `organiza` segue valendo para o que é do projeto (editar colunas); `participa` = cria tarefas (toda a equipe atual,
 * escolhendo responsáveis da equipe).
 */
export function papelNasTarefas({ me, gestao, projeto }) {
  const membros = (projeto?.participacoes || []).filter(x => !x.dataSaida).map(x => x.usuario.codigo)
  const lider = Boolean(me) && (projeto?.lider?.codigo === me || (projeto?.lideresDaArea || []).includes(me))
  const organiza = Boolean(gestao) || lider
  const participa = organiza || membros.includes(me)
  const podeStatus = t => (t?.pode ? Boolean(t.pode.mudarStatus) : organiza || (participa && (t.responsaveis || []).includes(me)))
  const podeEditar = t => (t?.pode ? Boolean(t.pode.editar) : organiza || (Boolean(me) && membros.includes(me) && t.criadaPorId === me))
  // Fase, pronto quando, horas, dependências e requisitos (33b): líder e gestão; no geral, quem edita.
  const podeCronograma = t => (t?.pode ? Boolean(t.pode.cronograma) : organiza || Boolean(projeto?.geralDaArea))
  return {
    lider,
    organiza,
    participa,
    podeStatus,
    podeEditar,
    podeCronograma,
    podeMarcar: t => podeStatus(t) || podeEditar(t),
    podeAprovar: t => Boolean(t?.pode?.aprovar),
    // Retirar o próprio pedido do Em análise (32a): o responsável; sem `pode`, quem muda a situação.
    podeRetirar: t => (t?.pode ? podeRetirar(t.pode) : podeStatus(t)),
    podeReordenar: t => (t?.pode ? Boolean(t.pode.reordenar) : participa),
    podeApagarComentario: c => organiza || c.autor?.codigo === me,
  }
}

/** Regras numa tarefa: as de `papelNasTarefas`, com o projeto da tarefa (`projeto` pode faltar). */
export const papelNaTarefa = ({ me, gestao, projeto }) => papelNasTarefas({ me, gestao, projeto })

/** A API pode guardar como pedido de revisão (status `analise`) o que a pessoa mandou concluir: avisa. */
const avisarSeFoiParaAnalise = (resposta, pedido) => {
  if (pedido === 'concluida' && resposta?.status === 'analise')
    alerts.toastSuccess('Enviada para aprovação', 'Ela fica em Em análise até alguém aprovar.')
  return resposta
}

/**
 * Ações comuns da tela (kanban, lista, modal). `salvarTarefa(chamada, mensagem)` é da tela:
 * chama a API, mostra o aviso e recarrega. Concluir pode virar pedido de revisão (32a); `tog` em tarefa em análise aprova.
 */
export const acoesTarefa = salvarTarefa => {
  const status = (t, novo, ok) => salvarTarefa(async () => avisarSeFoiParaAnalise(await tarefas.alterarStatus(t.id, novo), novo), ok)
  return {
    status,
    tog: t => status(t, t.status == 'concluida' ? 'andamento' : 'concluida'),
    aprovar: t => status(t, 'concluida', 'Tarefa aprovada'),
    devolver: t => status(t, 'andamento', 'Tarefa devolvida'),
    retirar: t => status(t, 'andamento', 'Pedido retirado'),
    del: codigo => salvarTarefa(() => tarefas.excluir(codigo), 'Tarefa excluída'),
    mover: (t, colunaId, antesDe = null) =>
      salvarTarefa(async () => {
        const resposta = await tarefas.mover(t.id, colunaId, antesDe)
        if (resposta?.status === 'analise' && t.status !== 'analise' && resposta.coluna?.codigo !== colunaId)
          alerts.toastSuccess('Enviada para aprovação', 'Ela fica em Em análise até alguém aprovar.')
        return resposta
      }),
    salvar: (antes, depois, ok) =>
      salvarTarefa(
        async () => avisarSeFoiParaAnalise(await tarefas.salvar(antes, depois), depois.status !== antes.status ? depois.status : null),
        ok,
      ),
  }
}
