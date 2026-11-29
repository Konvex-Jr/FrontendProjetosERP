import { useEffect, useRef, useState } from 'react'
import alerts from '../lib/alerts'
import { textoEsvaziada, textoPrazoLixeira } from '../lib/lixeira'
import { fd } from '../lib/utils'
import { tarefas } from '../services/tarefas'
import Ic from './Icon'

/**
 * Lixeira de tarefas do projeto (sessão 32b): botão "Lixeira (N)" só com itens e janela com Restaurar.
 * `versao` muda quando a lista de tarefas do projeto muda (excluir ou restaurar), para buscar de novo.
 * `aoRestaurar` recarrega o quadro.
 */
export default function LixeiraProjeto({ codigoProjeto, versao, aoRestaurar }) {
  const [itens, setItens] = useState([])
  const [aberta, setAberta] = useState(false)
  const [restaurando, setRestaurando] = useState(null)
  const fecharRef = useRef(() => setAberta(false))

  useEffect(() => {
    let vivo = true
    tarefas
      .lixeira(codigoProjeto)
      .then(l => vivo && setItens(Array.isArray(l) ? l : []))
      .catch(() => vivo && setItens([]))
    return () => {
      vivo = false
    }
  }, [codigoProjeto, versao])

  useEffect(() => {
    if (!aberta) return
    const k = e => e.key == 'Escape' && !document.querySelector('.swal2-popup:not(.swal2-toast)') && fecharRef.current()
    addEventListener('keydown', k)
    return () => removeEventListener('keydown', k)
  }, [aberta])

  const restaurar = async item => {
    setRestaurando(item.codigo)
    try {
      await tarefas.restaurar(item.codigo)
      alerts.toastSuccess('Tarefa restaurada')
      setItens(l => l.filter(x => x.codigo !== item.codigo))
      await aoRestaurar?.()
    } catch (error) {
      alerts.error('Não foi possível restaurar', error.message)
    } finally {
      setRestaurando(null)
    }
  }

  const esvaziar = async () => {
    const confirmado = await alerts.confirm({
      title: 'Esvaziar a lixeira?',
      text: 'As tarefas que você pode restaurar são apagadas de vez agora, com anexos e comentários. Não dá para desfazer.',
      confirmText: 'Esvaziar lixeira',
      danger: true,
    })
    if (!confirmado) return
    setRestaurando('todas')
    try {
      const r = await tarefas.esvaziarLixeira(codigoProjeto)
      alerts.toastSuccess(textoEsvaziada(r))
      const l = await tarefas.lixeira(codigoProjeto).catch(() => [])
      setItens(Array.isArray(l) ? l : [])
      if (!l?.length) setAberta(false)
    } catch (error) {
      alerts.error('Não foi possível esvaziar', error.message)
    } finally {
      setRestaurando(null)
    }
  }

  if (!itens.length) return null
  return (
    <>
      <button className="btn btn-g" onClick={() => setAberta(true)}>
        <Ic k="trash" />
        Lixeira ({itens.length})
      </button>
      {aberta && (
        <>
          <div className="modal-backdrop show" />
          <div className="modal d-block" tabIndex="-1" onClick={() => setAberta(false)}>
            <div
              className="modal-dialog modal-dialog-centered modal-dialog-scrollable"
              role="dialog"
              aria-modal="true"
              aria-label="Lixeira do projeto"
              onClick={e => e.stopPropagation()}
            >
              <div className="modal-content">
                <div className="modal-body">
                  <h3 className="h5 fw-bold mb-1">Lixeira</h3>
                  <p className="text-muted small mb-3">
                    Tarefas excluídas ficam 7 dias aqui. Depois são apagadas de vez, com anexos e comentários.
                  </p>
                  <ul className="lixeira-lista">
                    {itens.map(i => (
                      <li key={i.codigo}>
                        <div style={{ minWidth: 0 }}>
                          <b className="d-block text-truncate">{i.titulo}</b>
                          <small className="text-mu">
                            Excluída por {i.excluidaPor?.nome || 'alguém'} em {fd(String(i.excluidaEm).slice(0, 10))} ·{' '}
                            {textoPrazoLixeira(i.ate)}
                          </small>
                        </div>
                        {i.podeRestaurar && (
                          <button className="btn btn-g btn-sm" disabled={restaurando === i.codigo} onClick={() => restaurar(i)}>
                            <Ic k="undo" />
                            {restaurando === i.codigo ? 'Restaurando…' : 'Restaurar'}
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="modal-footer">
                  {itens.some(i => i.podeRestaurar) && (
                    <button type="button" className="btn btn-danger me-auto" disabled={restaurando !== null} onClick={esvaziar}>
                      <Ic k="trash" />
                      {restaurando === 'todas' ? 'Esvaziando…' : 'Esvaziar lixeira'}
                    </button>
                  )}
                  <button type="button" className="btn btn-g" onClick={() => setAberta(false)}>
                    Fechar
                  </button>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </>
  )
}
