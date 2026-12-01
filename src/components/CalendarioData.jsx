import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { DIAS_SEMANA, MESES, NOMES_DIAS, diasDoCalendario, isoDe } from '../lib/dataBr'

const hojeIso = () => {
  const h = new Date()
  return isoDe(h.getFullYear(), h.getMonth(), h.getDate())
}

const somarDias = (iso, n) => {
  const [a, m, d] = iso.split('-').map(Number)
  const x = new Date(a, m - 1, d + n)
  return isoDe(x.getFullYear(), x.getMonth(), x.getDate())
}

const dentro = (iso, min, max) => (!min || iso >= min) && (!max || iso <= max)

const porExtenso = iso => {
  const [a, m, d] = iso.split('-').map(Number)
  return `${NOMES_DIAS[new Date(a, m - 1, d).getDay()]}, ${d} de ${MESES[m - 1].toLowerCase()} de ${a}`
}

/** Calendário do CampoData: fica no body (fora de modais com rolagem) e se posiciona junto do campo. */
export default function Calendario({ ancora, valor, min, max, podeLimpar, rotulo, aoEscolher, aoFechar }) {
  const hoje = hojeIso()
  const inicial = valor || (dentro(hoje, min, max) ? hoje : min && hoje < min ? min : max || hoje)
  const [foco, setFoco] = useState(inicial)
  const [ano, mes] = [Number(foco.slice(0, 4)), Number(foco.slice(5, 7)) - 1]
  const caixa = useRef(null)
  const grade = useRef(null)
  const [pos, setPos] = useState({ top: -9999, left: -9999 })

  // Posição: abaixo do campo (ou acima, se não couber), sem passar das bordas da tela.
  useLayoutEffect(() => {
    const posicionar = () => {
      const a = ancora.current?.getBoundingClientRect(),
        c = caixa.current
      if (!a || !c) return
      const vw = document.documentElement.clientWidth,
        vh = window.innerHeight,
        w = c.offsetWidth,
        h = c.offsetHeight
      let top = a.bottom + 4
      if (top + h > vh - 8 && a.top - 4 - h >= 8) top = a.top - 4 - h
      const left = Math.max(8, Math.min(a.left, vw - 8 - w))
      setPos({ top, left })
    }
    posicionar()
    addEventListener('resize', posicionar)
    addEventListener('scroll', posicionar, true)
    return () => {
      removeEventListener('resize', posicionar)
      removeEventListener('scroll', posicionar, true)
    }
  }, [ancora])

  // Foco no dia escolhido (ou hoje) ao abrir.
  useEffect(() => {
    grade.current?.querySelector('[tabindex="0"]')?.focus()
  }, [])

  // Clique fora fecha (sem tirar o foco de onde a pessoa clicou).
  useEffect(() => {
    const fora = e => {
      if (!caixa.current?.contains(e.target) && !ancora.current?.contains(e.target)) aoFechar(false)
    }
    document.addEventListener('mousedown', fora)
    document.addEventListener('touchstart', fora)
    return () => {
      document.removeEventListener('mousedown', fora)
      document.removeEventListener('touchstart', fora)
    }
  }, [ancora, aoFechar])

  const irPara = (novo, focar = true) => {
    setFoco(novo)
    if (focar) requestAnimationFrame(() => grade.current?.querySelector(`[data-iso="${novo}"]`)?.focus())
  }
  const mudarMes = n => {
    const x = new Date(ano, mes + n, 1)
    const ultimoDia = new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate()
    irPara(isoDe(x.getFullYear(), x.getMonth(), Math.min(Number(foco.slice(8)), ultimoDia)), false)
  }

  const tecla = e => {
    if (e.key === 'Escape') {
      // Não deixa o Esc chegar ao modal por baixo.
      e.stopPropagation()
      e.nativeEvent.stopPropagation()
      aoFechar(true)
      return
    }
    if (!e.target.dataset?.iso) return
    const passo = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key]
    if (passo) {
      e.preventDefault()
      irPara(somarDias(foco, passo))
    } else if (e.key === 'PageUp' || e.key === 'PageDown') {
      e.preventDefault()
      const x = new Date(ano, mes + (e.key === 'PageUp' ? -1 : 1), 1)
      const ultimoDia = new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate()
      irPara(isoDe(x.getFullYear(), x.getMonth(), Math.min(Number(foco.slice(8)), ultimoDia)))
    }
  }

  const anoHoje = Number(hoje.slice(0, 4))
  const primeiroAno = Math.min(min ? Number(min.slice(0, 4)) : anoHoje - 80, ano)
  const ultimoAno = Math.max(max ? Number(max.slice(0, 4)) : anoHoje + 10, ano)
  const anos = []
  for (let a = primeiroAno; a <= ultimoAno; a++) anos.push(a)

  const trocarMesAno = (a, m) => {
    const ultimoDia = new Date(a, m + 1, 0).getDate()
    irPara(isoDe(a, m, Math.min(Number(foco.slice(8)), ultimoDia)), false)
  }

  const dias = diasDoCalendario(ano, mes)
  return (
    <div
      ref={caixa}
      className="cal-pop"
      role="dialog"
      aria-label={rotulo ? `Calendário: ${rotulo}` : 'Calendário'}
      style={{ top: pos.top, left: pos.left }}
      onKeyDown={tecla}
    >
      <div className="cal-topo">
        <button type="button" className="cal-seta" aria-label="Mês anterior" onClick={() => mudarMes(-1)}>
          <span aria-hidden="true">‹</span>
        </button>
        <select className="cal-sel" aria-label="Mês" value={mes} onChange={e => trocarMesAno(ano, Number(e.target.value))}>
          {MESES.map((m, i) => (
            <option key={m} value={i}>
              {m}
            </option>
          ))}
        </select>
        <select className="cal-sel" aria-label="Ano" value={ano} onChange={e => trocarMesAno(Number(e.target.value), mes)}>
          {anos.map(a => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>
        <button type="button" className="cal-seta" aria-label="Próximo mês" onClick={() => mudarMes(1)}>
          <span aria-hidden="true">›</span>
        </button>
      </div>
      <div className="cal-grade" role="grid" ref={grade}>
        <div className="cal-linha" role="row">
          {DIAS_SEMANA.map((d, i) => (
            <span key={i} className="cal-dsem" role="columnheader" aria-label={NOMES_DIAS[i]}>
              {d}
            </span>
          ))}
        </div>
        {Array.from({ length: dias.length / 7 }, (_, s) => (
          <div className="cal-linha" role="row" key={s}>
            {dias.slice(s * 7, s * 7 + 7).map(x => {
              const pode = dentro(x.iso, min, max)
              const classes = ['cal-dia', !x.doMes && 'fora', x.iso === hoje && 'hoje', x.iso === valor && 'sel']
              return (
                <span role="gridcell" key={x.iso} aria-selected={x.iso === valor}>
                  <button
                    type="button"
                    className={classes.filter(Boolean).join(' ')}
                    data-iso={x.iso}
                    tabIndex={x.iso === foco ? 0 : -1}
                    disabled={!pode}
                    aria-label={porExtenso(x.iso)}
                    aria-current={x.iso === hoje ? 'date' : undefined}
                    onClick={() => aoEscolher(x.iso)}
                  >
                    {x.dia}
                  </button>
                </span>
              )
            })}
          </div>
        ))}
      </div>
      <div className="cal-rodape">
        <button type="button" className="btn btn-g btn-sm" disabled={!dentro(hoje, min, max)} onClick={() => aoEscolher(hoje)}>
          Hoje
        </button>
        {podeLimpar && (
          <button type="button" className="btn btn-g btn-sm" onClick={() => aoEscolher('')}>
            Limpar
          </button>
        )}
      </div>
    </div>
  )
}
