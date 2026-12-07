import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import Avatar from './Avatar'
import Confetes from './Confetes'
import { aniversario } from '../services/aniversario'
import { fraseParabens, tituloParabens } from '../lib/aniversario'
import { rotuloCargo } from '../lib/periodos'

/**
 * Tela de parabéns (34a): na primeira entrada do dia, todos veem quem faz aniversário, com foto e confetes.
 * `me` é o código de quem está logado. A consulta é feita uma vez por pessoa; se falhar, nada aparece (parabéns
 * não pode travar a entrada). Fechar avisa o servidor, que guarda o dia: não repete em outro aparelho.
 * `aoMudar(ocupado)` (29b): true enquanto a consulta não voltou ou a tela está aberta; o Dash espera.
 */
export default function Parabens({ me, aoMudar }) {
  // { de: código de quem consultou, pessoas }: a resposta guarda a dona, para a troca de conta na mesma aba
  // não mostrar a tela de uma pessoa para a outra.
  const [dados, setDados] = useState(null)
  // Código de quem já teve a consulta respondida (com ou sem aniversariante, ou com falha).
  const [consultado, setConsultado] = useState(null)
  const botao = useRef(null)

  useEffect(() => {
    let ativo = true
    aniversario
      .hoje()
      .then(r => {
        if (ativo && r && !r.visto && r.pessoas?.length) setDados({ de: me, dia: r.dia, pessoas: r.pessoas })
      })
      .catch(() => {})
      .finally(() => ativo && setConsultado(me))
    return () => {
      ativo = false
    }
  }, [me])

  const aberto = dados && dados.de === me
  const ocupado = consultado !== me || !!aberto
  useEffect(() => aoMudar?.(ocupado), [ocupado, aoMudar])

  const dia = dados?.dia
  const fechar = useCallback(() => {
    setDados(null)
    // Sem esperar: se a gravação falhar, a tela só aparece de novo na próxima entrada.
    aniversario.visto(dia).catch(() => {})
  }, [dia])

  useEffect(() => {
    if (!aberto) return undefined
    botao.current?.focus()
    const fecharNoEsc = e => {
      if (e.key === 'Escape') fechar()
      // Só há um controle na tela: o Tab fica nele, sem escapar para o sistema que está por baixo.
      if (e.key === 'Tab') {
        e.preventDefault()
        botao.current?.focus()
      }
    }
    document.addEventListener('keydown', fecharNoEsc)
    return () => document.removeEventListener('keydown', fecharNoEsc)
  }, [aberto, fechar])

  if (!aberto) return null
  const { pessoas } = dados
  const varios = pessoas.length > 1

  return createPortal(
    <div className="parabens" role="dialog" aria-modal="true" aria-labelledby="parabens-titulo">
      <Confetes />
      <div className="parabens-cartao">
        <div className={'parabens-pessoas' + (varios ? ' varios' : '')}>
          {pessoas.map(p => (
            <div className="parabens-pessoa" key={p.codigo}>
              <Avatar pessoa={p} tamanho="grande" />
              {varios && <strong>{p.nome}</strong>}
              {p.cargo && <small>{rotuloCargo({ nome: p.cargo, area: p.area })}</small>}
            </div>
          ))}
        </div>
        <h2 id="parabens-titulo">{tituloParabens(pessoas, me)}</h2>
        <p>{fraseParabens(pessoas, me)}</p>
        <button ref={botao} type="button" className="btn btn-primary" onClick={fechar}>
          Continuar
        </button>
      </div>
    </div>,
    document.body,
  )
}
