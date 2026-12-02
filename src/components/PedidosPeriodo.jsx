import { useCallback, useEffect, useRef, useState } from 'react'
import { useApp } from '../context/AppContext'
import { chip, fd, iso } from '../lib/utils'
import { erroPedido, ordenarPedidos, rotuloArea } from '../lib/periodos'
import { configuracoes, pessoas } from '../services/pessoas'
import alerts from '../lib/alerts'
import Ic from './Icon'

/**
 * Pedidos de inclusão de período (34a), dentro do cartão "Áreas e cargos" do perfil.
 * A própria pessoa (`podePedir`, vem da API) pede um período já encerrado e pode cancelar enquanto espera;
 * quem gere o cadastro dela (`podeDecidir` em cada pedido) aprova ou recusa com motivo. O pedido só vira
 * período depois de aprovado. Quem não é a pessoa nem gere o cadastro não vê nada aqui (`ver` falso).
 */
export default function PedidosPeriodo({ codigoPessoa, ver, podePedir, onMudou }) {
  const { form, me } = useApp()
  // { de: 'pessoa vista:quem olha', lista }: resposta de outra pessoa (troca de conta ou de perfil) não aparece.
  const [dados, setDados] = useState(null)
  const [ocupado, setOcupado] = useState(null)
  const dona = `${codigoPessoa}:${me}`
  const atual = useRef(dona)
  useEffect(() => {
    atual.current = dona
  }, [dona])

  const carregar = useCallback(async () => {
    if (!ver) return
    const quem = `${codigoPessoa}:${me}`
    try {
      const lista = await pessoas.pedidosPeriodo(codigoPessoa)
      if (atual.current === quem) setDados({ de: quem, lista })
    } catch {
      /* a lista de pedidos é complemento do cartão: sem ela, os períodos seguem aparecendo */
    }
  }, [codigoPessoa, me, ver])

  // Buscar na API ao montar e ao trocar de pessoa é sincronizar com sistema externo.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    carregar()
  }, [carregar])

  if (!ver) return null
  const pedidos = ordenarPedidos(dados?.de === dona ? dados.lista : [])
  const hoje = iso(new Date())

  const executar = async (pedido, acao, sucesso, mudouPeriodos) => {
    const quem = dona
    setOcupado(pedido?.codigo || 'novo')
    try {
      await acao()
      if (atual.current === quem) alerts.toastSuccess(sucesso)
    } catch (error) {
      if (atual.current === quem) alerts.error('Não foi possível concluir', error.message)
      return false
    } finally {
      if (atual.current === quem) setOcupado(null)
      // Com erro também: o pedido pode ter sido decidido ou cancelado por outra pessoa.
      await carregar()
    }
    if (mudouPeriodos) await onMudou()
  }

  const pedir = async () => {
    let areas, cargos
    try {
      ;[areas, cargos] = await Promise.all([configuracoes.areas(), configuracoes.cargos()])
    } catch (error) {
      alerts.error('Não foi possível carregar as áreas', error.message)
      return
    }
    const areasOk = areas.filter(a => a.ativa)
    if (!areasOk.length) {
      alerts.error('Nenhuma área ativa', 'Fale com a gestão: não há área ativa para escolher.')
      return
    }
    form(
      'Pedir inclusão de período',
      [
        { k: 'codigoArea', l: 'Área', o: areasOk.map(a => [a.codigo, a.nome]) },
        {
          k: 'codigoCargo',
          l: 'Cargo',
          o: [['', 'Sem cargo'], ...cargos.filter(c => c.ativo).map(c => [c.codigo, c.nome])],
          opt: true,
        },
        { k: 'inicio', l: 'Início', t: 'date', max: hoje },
        {
          k: 'fim',
          l: 'Fim',
          t: 'date',
          max: hoje,
          h: 'Só períodos já encerrados. A gestão confere e aprova antes de entrar no seu histórico.',
        },
      ],
      { codigoArea: areasOk[0].codigo, codigoCargo: '', inicio: '', fim: '' },
      v => {
        const erro = erroPedido(v, hoje)
        if (erro) {
          alerts.error('Confira as datas', erro)
          return false
        }
        return executar(null, () => pessoas.pedirPeriodo(codigoPessoa, v), 'Pedido enviado para aprovação')
      },
    )
  }

  const cancelar = async p => {
    const ok = await alerts.confirm({
      title: 'Cancelar este pedido?',
      text: `${rotuloArea(p)}, de ${fd(p.inicio)} a ${fd(p.fim)}.`,
      confirmText: 'Cancelar pedido',
      danger: true,
    })
    if (ok) await executar(p, () => pessoas.cancelarPedido(codigoPessoa, p.codigo), 'Pedido cancelado')
  }

  const aprovar = async p => {
    const ok = await alerts.confirm({
      title: 'Aprovar este período?',
      text: `${rotuloArea(p)}, de ${fd(p.inicio)} a ${fd(p.fim)}. Ele entra no histórico da pessoa.`,
      confirmText: 'Aprovar',
    })
    if (ok) await executar(p, () => pessoas.aprovarPedido(codigoPessoa, p.codigo), 'Período aprovado', true)
  }

  const recusar = p =>
    form(
      `Recusar ${rotuloArea(p)}`,
      [{ k: 'motivo', l: 'Motivo', t: 'textarea', maxLength: 500, h: 'A pessoa vê este texto no perfil e nos avisos.' }],
      { motivo: '' },
      v => {
        const motivo = (v.motivo || '').trim()
        if (!motivo) {
          alerts.error('Motivo obrigatório', 'Explique por que o pedido foi recusado.')
          return false
        }
        return executar(p, () => pessoas.recusarPedido(codigoPessoa, p.codigo, motivo), 'Pedido recusado')
      },
    )

  if (!pedidos.length && !podePedir) return null

  return (
    <div className="pedidos-periodo">
      <div className="d-flex align-items-center justify-content-between gap-2 mt-3 mb-1">
        <h3 className="h6 mb-0 text-mu">Pedidos de inclusão</h3>
        {podePedir && (
          <button className="btn btn-g btn-sm" disabled={ocupado === 'novo'} onClick={pedir}>
            <Ic k="plus" />
            Pedir inclusão de período
          </button>
        )}
      </div>
      {!pedidos.length && <small>Faltou um período antigo? Peça a inclusão e a gestão aprova.</small>}
      {pedidos.map(p => {
        const pendente = p.situacao === 'pendente'
        return (
          <div className="ag periodo pedido" key={p.codigo}>
            <div>
              <b>{rotuloArea(p)}</b>
              <small>
                de {fd(p.inicio)} a {fd(p.fim)}
              </small>
              {!pendente && <small className="pedido-motivo">Recusado: {p.motivoRecusa || 'sem motivo informado'}</small>}
            </div>
            {pendente && <span className={chip('wa')}>Aguardando aprovação</span>}
            {pendente && (
              <div className="periodo-acoes">
                {p.podeDecidir && (
                  <>
                    <button className="btn btn-primary btn-sm" disabled={ocupado === p.codigo} onClick={() => aprovar(p)}>
                      Aprovar
                    </button>
                    <button className="btn btn-g btn-sm" disabled={ocupado === p.codigo} onClick={() => recusar(p)}>
                      Recusar
                    </button>
                  </>
                )}
                {podePedir && (
                  <button className="btn btn-g btn-sm" disabled={ocupado === p.codigo} onClick={() => cancelar(p)}>
                    Cancelar
                  </button>
                )}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
