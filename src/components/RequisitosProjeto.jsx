import { useCallback, useState } from 'react'
import { createPortal } from 'react-dom'
import { useApp } from '../context/AppContext'
import alerts from '../lib/alerts'
import { hojeEmSaoPaulo } from '../lib/cronograma'
import { dividirTexto, ordenar, rotulo, TIPOS } from '../lib/requisitos'
import { requisitos as servico } from '../services/requisitos'
import Esqueleto from './Esqueleto'
import Ic from './Icon'
import RequisitosImpressao from './RequisitosImpressao'

const MAX_TEXTO = 1000

/**
 * Visão "Requisitos" do projeto (sessão 33b): lista por tipo; líder e gestão (`organiza`) criam, editam o texto
 * e excluem. `lista` vem do Projeto (já carregada para a ficha e o cronograma; null enquanto carrega); `tarefas` conta as ligações
 * (as da lixeira não estão aqui: a API ainda barra a exclusão delas com 409). `recarregar` relê depois de gravar.
 * Botão "PDF" (33c) para todos que veem a aba: documento para o cliente, sem tarefas nem nomes (`projeto` dá nome e clientes).
 */
export default function RequisitosProjeto({ pid, projeto, lista, tarefas, organiza, recarregar }) {
  const { form } = useApp()
  // O documento só existe enquanto imprime.
  const [pdf, setPdf] = useState(false)
  const fecharPdf = useCallback(() => setPdf(false), [])
  const ligadas = codigo => (tarefas || []).filter(t => (t.requisitos || []).includes(codigo)).length

  const novo = () =>
    form(
      'Novo requisito',
      [
        { k: 'tipo', l: 'Tipo', o: TIPOS.map(t => [t.id, `${t.id} (${t.nome.toLowerCase()})`]) },
        {
          k: 'texto',
          l: 'Texto',
          t: 'textarea',
          rows: 5,
          h: 'Para criar vários de uma vez, separe por ponto e vírgula (;) ou escreva um por linha. O código sai sozinho em sequência.',
        },
      ],
      { tipo: 'RF', texto: '' },
      async v => {
        const textos = dividirTexto(v.texto)
        if (!textos.length) {
          alerts.error('Não foi possível salvar', 'Escreva o texto de pelo menos um requisito.')
          return false
        }
        const longo = textos.find(t => t.length > MAX_TEXTO)
        if (longo) {
          alerts.error('Não foi possível salvar', `Cada requisito pode ter até ${MAX_TEXTO} caracteres.`)
          return false
        }
        try {
          const criados = await servico.criar(pid, v.tipo, textos)
          alerts.toastSuccess(criados.length === 1 ? `${rotulo(criados[0])} criado` : `${criados.length} requisitos criados`)
          await recarregar()
        } catch (error) {
          alerts.error('Não foi possível salvar', error.message)
          return false
        }
      },
      { largo: true },
    )

  const editar = r =>
    form(
      `Editar ${rotulo(r)}`,
      [{ k: 'texto', l: 'Texto', t: 'textarea', rows: 5, maxLength: MAX_TEXTO, h: 'O tipo e o código não mudam.' }],
      { texto: r.texto },
      async v => {
        try {
          await servico.editar(pid, r.codigo, v.texto)
          alerts.toastSuccess('Requisito salvo')
          await recarregar()
        } catch (error) {
          alerts.error('Não foi possível salvar', error.message)
          return false
        }
      },
      { largo: true },
    )

  const excluir = async r => {
    const ok = await alerts.confirm({ title: `Excluir ${rotulo(r)}?`, text: r.texto, confirmText: 'Excluir', danger: true })
    if (!ok) return
    try {
      await servico.excluir(pid, r.codigo)
      alerts.toastSuccess('Requisito excluído')
    } catch (error) {
      alerts.error('Não foi possível excluir', error.message)
    }
    await recarregar()
  }

  // `lista` null = ainda carregando (33d: a aba não pisca "Nenhum requisito").
  if (lista == null) return <Esqueleto />
  const ordenados = ordenar(lista)
  return (
    <div className="req">
      <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
        <small className="me-auto">
          RF funcional, RNF não funcional, RN regra de negócio e AC critério de aceite. Ligue as tarefas aos requisitos pela ficha da
          tarefa; o cronograma e o PDF mostram a ligação.
        </small>
        {ordenados.length > 0 && (
          <button className="btn btn-g" onClick={() => setPdf(true)}>
            <Ic k="download" />
            PDF
          </button>
        )}
        {organiza && (
          <button className="btn btn-primary" onClick={novo}>
            <Ic k="plus" />
            Novo requisito
          </button>
        )}
      </div>
      {pdf &&
        createPortal(
          <RequisitosImpressao
            projeto={projeto}
            clientes={projeto?.clientes}
            requisitos={ordenados}
            hoje={hojeEmSaoPaulo()}
            aoFechar={fecharPdf}
          />,
          document.body,
        )}
      {ordenados.length === 0 && (
        <div className="card p-4 text-center">
          <p className="mb-1 fw-semibold">Nenhum requisito ainda.</p>
          <small>
            {organiza
              ? 'Use "Novo requisito". Dá para colar a lista do documento do cliente separando os itens por ponto e vírgula.'
              : 'O líder do projeto e a gestão cadastram os requisitos.'}
          </small>
        </div>
      )}
      {TIPOS.map(tipo => {
        const doTipo = ordenados.filter(r => r.tipo === tipo.id)
        if (!doTipo.length) return null
        return (
          <section key={tipo.id} className="card mb-3" aria-labelledby={`req-${tipo.id}`}>
            <h2 id={`req-${tipo.id}`} className="req-tipo">
              {tipo.nome} <span className="req-sigla">{tipo.id}</span>
            </h2>
            <ul className="req-lista">
              {doTipo.map(r => {
                const n = ligadas(r.codigo)
                return (
                  <li key={r.codigo} className="req-item">
                    <span className="req-cod">{rotulo(r)}</span>
                    <span className="req-texto">{r.texto}</span>
                    <small className="req-n">{n === 0 ? 'Sem tarefa' : n === 1 ? '1 tarefa' : `${n} tarefas`}</small>
                    {organiza && (
                      <span className="req-acoes">
                        <button className="btn btn-g btn-sm" aria-label={`Editar ${rotulo(r)}`} onClick={() => editar(r)}>
                          <Ic k="edit" />
                        </button>
                        <button
                          className="btn btn-g btn-sm"
                          aria-label={`Excluir ${rotulo(r)}`}
                          title={n ? `Ligado a ${n === 1 ? '1 tarefa' : `${n} tarefas`}: tire a ligação antes de excluir` : undefined}
                          disabled={n > 0}
                          onClick={() => excluir(r)}
                        >
                          <Ic k="trash" />
                        </button>
                      </span>
                    )}
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
