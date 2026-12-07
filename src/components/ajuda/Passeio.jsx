import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { passosVisiveis, posicaoDoBalao, soPassoDoDash } from '../../lib/ajuda'

const rosto = import.meta.env.BASE_URL + 'assets/dash/dash-rosto.webp'
/** Quanto esperar a tela montar antes de decidir quais passos têm alvo; com esqueleto na tela, até ESPERA_CARREGANDO. */
const ESPERA_MAXIMA = 1500
const ESPERA_CARREGANDO = 8000
const carregando = () => !!document.querySelector('.app-main [aria-busy="true"]')
const INTERVALO = 150

const elementoDo = alvo => document.querySelector(`[data-ajuda="${alvo}"]`)
function visivel(alvo) {
  const el = elementoDo(alvo)
  if (!el) return false
  const r = el.getBoundingClientRect()
  return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'
}

/**
 * Passeio da tela (29b): destaca elementos fixos marcados com `data-ajuda`, um passo por vez. Passo sem alvo
 * visível ou sem permissão é pulado; sem passo nenhum, fecha sozinho. Fecha (e conta como visto) com Pular,
 * Esc, clique fora ou ao terminar. `aoFechar()` grava a chave. Se só o passo do botão do Dash aparecer
 * (tela lenta, projeto sem acesso), chama `aoDesistir()`, que não grava.
 */
export default function Passeio({ passos, pode, aoFechar, aoDesistir }) {
  const [lista, setLista] = useState(null)
  const [i, setI] = useState(0)
  const [caixa, setCaixa] = useState(null)
  const balao = useRef(null)
  const proximo = useRef(null)
  // `pode` do contexto muda a cada render do app: a lista é montada uma vez, com o `pode` da abertura.
  const [podeNaAbertura] = useState(() => pode)

  // Espera os alvos aparecerem (1,5 s; até 8 s enquanto houver esqueleto) e congela a lista de passos.
  useEffect(() => {
    let tempo = 0
    const todos = passos.filter(p => !p.permissao || podeNaAbertura(p.permissao))
    const id = setInterval(() => {
      const achados = passosVisiveis(todos, { pode: podeNaAbertura, existe: visivel })
      const esgotou = tempo >= ESPERA_CARREGANDO || (tempo >= ESPERA_MAXIMA && !carregando())
      if (achados.length === todos.length || esgotou) {
        clearInterval(id)
        setLista(soPassoDoDash(achados, todos) ? 'desistiu' : achados)
      }
      tempo += INTERVALO
    }, INTERVALO)
    return () => clearInterval(id)
  }, [passos, podeNaAbertura])

  useEffect(() => {
    if (lista === 'desistiu') aoDesistir()
    else if (lista && !lista.length) aoFechar()
  }, [lista, aoFechar, aoDesistir])

  const passo = Array.isArray(lista) ? lista[i] : undefined
  const medir = useCallback(() => {
    const el = passo && elementoDo(passo.alvo)
    setCaixa(el ? el.getBoundingClientRect() : null)
  }, [passo])

  useEffect(() => {
    if (!passo) return undefined
    elementoDo(passo.alvo)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    const quadro = requestAnimationFrame(medir)
    const t = setTimeout(medir, 350)
    window.addEventListener('resize', medir)
    window.addEventListener('scroll', medir, true)
    return () => {
      cancelAnimationFrame(quadro)
      clearTimeout(t)
      window.removeEventListener('resize', medir)
      window.removeEventListener('scroll', medir, true)
    }
  }, [passo, medir])

  const [pos, setPos] = useState(null)
  useLayoutEffect(() => {
    if (!caixa || !balao.current) return
    const b = balao.current.getBoundingClientRect()
    setPos(posicaoDoBalao(caixa, { largura: b.width, altura: b.height }, { largura: window.innerWidth, altura: window.innerHeight }))
  }, [caixa, i])

  const ultimo = lista && i === lista.length - 1
  const avancar = useCallback(() => (ultimo ? aoFechar() : setI(n => n + 1)), [ultimo, aoFechar])
  const voltar = useCallback(() => setI(n => Math.max(0, n - 1)), [])

  // Foco no "Próximo" só quando o passo muda (o pai recria `aoFechar` a cada render).
  useEffect(() => {
    if (passo) proximo.current?.focus({ preventScroll: true })
  }, [passo])
  useEffect(() => {
    if (!passo) return undefined
    const teclas = e => {
      if (e.key === 'Escape') aoFechar()
      else if (e.key === 'ArrowRight') avancar()
      else if (e.key === 'ArrowLeft') voltar()
    }
    document.addEventListener('keydown', teclas)
    return () => document.removeEventListener('keydown', teclas)
  }, [passo, avancar, voltar, aoFechar])

  if (!passo) return null
  const folga = 6
  return createPortal(
    <div className="dj-passeio">
      <div className="dj-fundo" onClick={aoFechar} />
      {caixa && (
        <div
          className="dj-foco"
          style={{ top: caixa.top - folga, left: caixa.left - folga, width: caixa.width + folga * 2, height: caixa.height + folga * 2 }}
        />
      )}
      <div
        ref={balao}
        className={'dj-balao ' + (pos?.lado || 'baixo')}
        role="dialog"
        aria-modal="true"
        aria-labelledby="dj-passo-titulo"
        style={pos ? { top: pos.top, left: pos.left } : { visibility: 'hidden', top: 0, left: 0 }}
      >
        <div className="dj-linha">
          <img className="dj-rosto" src={rosto} alt="" width={48} height={48} />
          <div>
            <strong id="dj-passo-titulo">{passo.titulo}</strong>
            <span>{passo.texto}</span>
          </div>
        </div>
        <div className="dj-pe">
          <small>
            Passo {i + 1} de {lista.length}
          </small>
          <div className="dj-acoes">
            <button type="button" className="btn btn-g btn-sm dj-liso" onClick={aoFechar}>
              Pular
            </button>
            {i > 0 && (
              <button type="button" className="btn btn-g btn-sm" onClick={voltar}>
                Voltar
              </button>
            )}
            <button ref={proximo} type="button" className="btn btn-primary btn-sm" onClick={avancar}>
              {ultimo ? 'Entendi' : 'Próximo'}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}
