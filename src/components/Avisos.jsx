import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import Ic from './Icon'
import { avisos } from '../services/avisos'
import { destinoAviso, fraseNovidade, textoNumero } from '../lib/avisos'

const INTERVALO = 120000

/** Sininho da barra do topo: avisos gravados ("Novos") e situação de agora ("Agora"). */
export default function Avisos({ me }) {
  const [aberto, setAberto] = useState(false)
  const [dados, setDados] = useState(null)
  const raiz = useRef(null)
  const pessoa = useRef(me)
  const navigate = useNavigate()
  const { pathname } = useLocation()

  // Troca de pessoa na mesma aba: o painel da anterior some e respostas dela são descartadas.
  const [dona, setDona] = useState(me)
  if (dona !== me) {
    setDona(me)
    setDados(null)
    setAberto(false)
  }
  useEffect(() => {
    pessoa.current = me
  }, [me])

  const carregar = useCallback(async () => {
    const quem = me
    try {
      const r = await avisos.listar()
      if (pessoa.current === quem) setDados(r)
    } catch {
      /* o sininho não incomoda com erro; tenta de novo na próxima */
    }
  }, [me])

  // Buscar na API ao montar e ao navegar é sincronizar com sistema externo.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    carregar()
  }, [carregar, pathname])

  useEffect(() => {
    const id = setInterval(() => document.visibilityState === 'visible' && carregar(), INTERVALO)
    return () => clearInterval(id)
  }, [carregar])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (aberto) carregar()
  }, [aberto, carregar])

  useEffect(() => {
    if (!aberto) return undefined
    const esc = e => e.key === 'Escape' && setAberto(false)
    const fora = e => raiz.current && !raiz.current.contains(e.target) && setAberto(false)
    document.addEventListener('keydown', esc)
    document.addEventListener('mousedown', fora)
    return () => {
      document.removeEventListener('keydown', esc)
      document.removeEventListener('mousedown', fora)
    }
  }, [aberto])

  const naoLidos = dados?.numero || 0
  const gravados = dados?.novidades || []

  const ir = destino => {
    setAberto(false)
    if (destino) navigate(destino)
  }
  const abrirGravado = async item => {
    const quem = me
    try {
      await avisos.marcarLidos([item.codigo])
    } catch {
      /* navega mesmo assim */
    }
    if (pessoa.current === quem) {
      setDados(
        d =>
          d && {
            ...d,
            numero: item.lido ? d.numero : Math.max(0, d.numero - 1),
            novidades: d.novidades.map(g => (g.codigo === item.codigo ? { ...g, lido: true } : g)),
          },
      )
      ir(destinoAviso(item))
    }
  }
  const marcarTudo = async () => {
    const quem = me
    try {
      await avisos.marcarLidos()
    } catch {
      return
    }
    if (pessoa.current === quem)
      setDados(
        d =>
          d && {
            ...d,
            numero: (d.numero || 0) - d.novidades.filter(g => !g.lido).length,
            novidades: d.novidades.map(g => ({ ...g, lido: true })),
          },
      )
  }

  const vazio = !gravados.length
  return (
    <div className="av-sino" ref={raiz}>
      <button
        className="tg"
        aria-label={`Avisos (${naoLidos} não lidos)`}
        aria-expanded={aberto}
        title="Avisos"
        onClick={() => setAberto(a => !a)}
      >
        <Ic k="sino" />
        {naoLidos > 0 && <span className="av-n">{textoNumero(naoLidos)}</span>}
      </button>
      {aberto && (
        <div className="av-painel" role="dialog" aria-label="Avisos">
          <div className="av-topo">
            <b>Avisos</b>
            {naoLidos > 0 && (
              <button className="btn btn-g btn-sm" onClick={marcarTudo}>
                Marcar tudo como lido
              </button>
            )}
            <button className="btn btn-g btn-sm av-fechar" aria-label="Fechar avisos" onClick={() => setAberto(false)}>
              <Ic k="x" />
            </button>
          </div>
          {vazio && <p className="av-vazio">Nada por aqui.</p>}
          {gravados.length > 0 && (
            <section>
              <h6>Novos</h6>
              {gravados.map(g => (
                <button key={g.codigo} className={'av-item' + (g.lido ? '' : ' nao-lido')} onClick={() => abrirGravado(g)}>
                  {fraseNovidade(g)}
                </button>
              ))}
            </section>
          )}
        </div>
      )}
    </div>
  )
}
