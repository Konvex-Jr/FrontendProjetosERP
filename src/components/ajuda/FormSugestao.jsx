import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { TEXTO_SUGESTAO_MAXIMO, validarSugestao } from '../../lib/ajuda'
import { sugestoes } from '../../services/ajuda'
import alerts from '../../lib/alerts'

/**
 * Caixa de sugestões (29b): problema ou melhoria, com a tela de onde foi enviado. Erro da API mantém o texto;
 * sucesso fecha com um aviso. A diretoria lê em Configurações → Sugestões.
 */
export default function FormSugestao({ tela, aoFechar }) {
  const [tipo, setTipo] = useState('melhoria')
  const [texto, setTexto] = useState('')
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)
  const campo = useRef(null)

  // O pai recria `aoFechar` a cada render: numa ref, o foco inicial não volta quando a tela se atualiza.
  const fecharRef = useRef(aoFechar)
  useLayoutEffect(() => {
    fecharRef.current = aoFechar
  })
  useEffect(() => {
    campo.current?.focus()
    const esc = e => e.key === 'Escape' && fecharRef.current()
    document.addEventListener('keydown', esc)
    return () => document.removeEventListener('keydown', esc)
  }, [])

  const enviar = async e => {
    e.preventDefault()
    const problema = validarSugestao({ tipo, texto })
    if (problema) return setErro(problema)
    setEnviando(true)
    setErro('')
    try {
      await sugestoes.enviar({ tipo, texto: texto.trim(), tela })
      alerts.toastSuccess('Recebi! A diretoria vai ler.')
      aoFechar()
    } catch (falha) {
      setErro(falha.message)
      setEnviando(false)
    }
  }

  return createPortal(
    <div className="dj-modal" onClick={e => e.target === e.currentTarget && aoFechar()}>
      <form className="dj-cartao dj-tutorial" role="dialog" aria-modal="true" aria-labelledby="dj-sug-titulo" onSubmit={enviar}>
        <div className="dj-topo">
          <h2 id="dj-sug-titulo">Enviar sugestão ou problema</h2>
          <button type="button" className="btn btn-g btn-sm" onClick={aoFechar}>
            Fechar
          </button>
        </div>
        <fieldset className="dj-tipos">
          <legend className="form-label">Tipo</legend>
          {[
            ['problema', 'Problema'],
            ['melhoria', 'Melhoria'],
          ].map(([v, l]) => (
            <label key={v} className={'btn btn-g btn-sm' + (tipo === v ? ' on' : '')}>
              <input type="radio" name="dj-tipo" value={v} checked={tipo === v} onChange={() => setTipo(v)} className="visually-hidden" />
              {l}
            </label>
          ))}
        </fieldset>
        <label className="form-label" htmlFor="dj-sug-texto">
          {tipo === 'problema' ? 'O que aconteceu?' : 'O que poderia ser melhor?'}
        </label>
        <textarea
          ref={campo}
          id="dj-sug-texto"
          className="form-control"
          rows={5}
          maxLength={TEXTO_SUGESTAO_MAXIMO}
          value={texto}
          onChange={e => setTexto(e.target.value)}
        />
        <div className="dj-pe">
          <small>
            {texto.length}/{TEXTO_SUGESTAO_MAXIMO}
          </small>
          {erro && (
            <small className="dj-erro" role="alert">
              {erro}
            </small>
          )}
        </div>
        <div className="dj-acoes dj-fim">
          <button type="submit" className="btn btn-primary" disabled={enviando}>
            {enviando ? 'Enviando...' : 'Enviar'}
          </button>
        </div>
      </form>
    </div>,
    document.body,
  )
}
