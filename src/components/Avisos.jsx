import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import Ic from './Icon'
import Avatar from './Avatar'
import alerts from '../lib/alerts'
import { avisos } from '../services/avisos'
import {
  destinoAcao,
  destinoAviso,
  detalheAcao,
  fraseEquipe,
  fraseNovidade,
  haQuanto,
  seloAcao,
  textoNumero,
  tituloAcao,
} from '../lib/avisos'

const INTERVALO = 120000

const chaveAcao = (item, i) => `${item.motivo}:${item.tarefa?.codigo || item.capacitacao?.codigo || item.pedido?.codigo || i}`

/**
 * Sininho da barra do topo (32c): "Precisa de você" (o que pede ação agora), "Novidades" (avisos gravados)
 * e "Equipe" (pessoas acima do limite, só para as visões da gestão). O número soma as duas primeiras.
 */
export default function Avisos({ me }) {
  const [aberto, setAberto] = useState(false)
  const [dados, setDados] = useState(null)
  const [aprovando, setAprovando] = useState(null)
  const raiz = useRef(null)
  const sino = useRef(null)
  const pessoa = useRef(me)
  const navigate = useNavigate()
  const { pathname } = useLocation()

  // Troca de pessoa na mesma aba: o painel da anterior some e respostas dela são descartadas.
  const [dona, setDona] = useState(me)
  if (dona !== me) {
    setDona(me)
    setDados(null)
    setAprovando(null)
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

  const fechar = useCallback((devolverFoco = true) => {
    setAberto(false)
    if (devolverFoco) sino.current?.focus()
  }, [])

  useEffect(() => {
    if (!aberto) return undefined
    const esc = e => e.key === 'Escape' && fechar()
    const fora = e => raiz.current && !raiz.current.contains(e.target) && fechar(false)
    document.addEventListener('keydown', esc)
    document.addEventListener('mousedown', fora)
    return () => {
      document.removeEventListener('keydown', esc)
      document.removeEventListener('mousedown', fora)
    }
  }, [aberto, fechar])

  const numero = dados?.numero || 0
  const acao = dados?.acao || []
  const novidades = dados?.novidades || []
  const equipe = dados?.equipe || []
  const naoLidas = novidades.filter(n => !n.lido).length
  const agora = new Date()

  const ir = destino => {
    fechar(false)
    if (destino) navigate(destino)
  }
  const abrirNovidade = async item => {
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
  // "Marcar tudo como lido" só mexe nas novidades; "Precisa de você" sai sozinho quando a situação muda.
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
            numero: Math.max(0, d.numero - d.novidades.filter(g => !g.lido).length),
            novidades: d.novidades.map(g => ({ ...g, lido: true })),
          },
      )
  }
  // Aprovar pelo painel: a regra vale no back. Com erro, recarrega também (a regra pode ter mudado).
  const aprovar = async item => {
    const quem = me
    setAprovando(item.tarefa.codigo)
    try {
      await avisos.aprovar(item.tarefa.codigo)
      if (pessoa.current === quem) alerts.toastSuccess('Tarefa aprovada', `"${item.tarefa.titulo}" foi concluída.`)
    } catch (error) {
      if (pessoa.current === quem) alerts.toastWarning('Não foi possível aprovar', error.message)
    }
    if (pessoa.current === quem) setAprovando(null)
    await carregar()
  }

  const vazio = !acao.length && !novidades.length && !equipe.length
  return (
    <div className="av-sino" ref={raiz}>
      <button
        ref={sino}
        className="tg"
        data-ajuda="sininho"
        aria-label={numero ? `Avisos (${numero} para ver)` : 'Avisos'}
        aria-expanded={aberto}
        title="Avisos"
        onClick={() => (aberto ? fechar(false) : setAberto(true))}
      >
        <Ic k="sino" />
        {numero > 0 && <span className="av-n">{textoNumero(numero)}</span>}
      </button>
      {aberto && (
        <div className="av-painel" role="dialog" aria-label="Avisos">
          <div className="av-topo">
            <b>Avisos</b>
            {naoLidas > 0 && (
              <button className="btn btn-g btn-sm" onClick={marcarTudo}>
                Marcar tudo como lido
              </button>
            )}
            <button className="btn btn-g btn-sm av-fechar" aria-label="Fechar avisos" onClick={() => fechar()}>
              <Ic k="x" />
            </button>
          </div>
          {vazio && <p className="av-vazio">Tudo em dia</p>}
          {acao.length > 0 && (
            <section aria-label="Precisa de você">
              <h6>Precisa de você ({acao.length})</h6>
              {acao.map((item, i) => {
                const selo = seloAcao(item)
                const detalhe = detalheAcao(item, agora)
                const destino = destinoAcao(item)
                return (
                  <div key={chaveAcao(item, i)} className="av-acao">
                    <button className="av-item" onClick={() => ir(destino)}>
                      <span className={`av-selo av-selo-${selo.tom}`}>{selo.texto}</span>
                      <span className="av-texto">
                        {tituloAcao(item)}
                        {detalhe && <small>{detalhe}</small>}
                      </span>
                    </button>
                    {item.motivo === 'para_aprovar' && (
                      <span className="av-botoes">
                        {item.podeAprovar && (
                          <button
                            className="btn btn-primary btn-sm"
                            aria-label={`Aprovar a tarefa "${item.tarefa.titulo}"`}
                            disabled={aprovando === item.tarefa.codigo}
                            onClick={() => aprovar(item)}
                          >
                            {aprovando === item.tarefa.codigo ? 'Aprovando…' : 'Aprovar'}
                          </button>
                        )}
                        <button
                          className="btn btn-g btn-sm"
                          aria-label={`Abrir a tarefa "${item.tarefa.titulo}"`}
                          onClick={() => ir(destino)}
                        >
                          Abrir
                        </button>
                      </span>
                    )}
                  </div>
                )
              })}
            </section>
          )}
          {novidades.length > 0 && (
            <section aria-label="Novidades">
              <h6>Novidades</h6>
              {novidades.map(n => (
                <button key={n.codigo} className={'av-item av-novidade' + (n.lido ? '' : ' nao-lido')} onClick={() => abrirNovidade(n)}>
                  {n.autor ? <Avatar pessoa={n.autor} /> : <span className="av-sem-autor" aria-hidden="true" />}
                  <span className="av-texto">{fraseNovidade(n)}</span>
                  <small className="av-quando">{haQuanto(n.criadoEm, agora)}</small>
                </button>
              ))}
            </section>
          )}
          {equipe.length > 0 && (
            <section aria-label="Equipe">
              <h6>Equipe</h6>
              {equipe.map(p => (
                <button key={p.codigo} className="av-item av-novidade" onClick={() => ir('/projetos?visao=alocacao')}>
                  <Avatar pessoa={p} />
                  <span className="av-texto">{fraseEquipe(p)}</span>
                </button>
              ))}
            </section>
          )}
        </div>
      )}
    </div>
  )
}
