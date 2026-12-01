import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import Ic from './Icon'
import {
  DIAS_SEMANA,
  MESES,
  NOMES_DIAS,
  brParaIso,
  diasDoCalendario,
  horaValida,
  isoDe,
  isoParaBr,
  mascararData,
  mascararHora,
} from '../lib/dataBr'

/**
 * Campos de data (dd/mm/aaaa) e hora (HH:MM, 24 h) com máscara, no lugar de `<input type="date">` e `type="time"`,
 * que o Chrome desenha no idioma do navegador (mm/dd/aaaa em inglês).
 *
 * Contrato igual ao do input nativo, para trocar sem mexer em quem usa:
 * - `value`: 'AAAA-MM-DD' (data) ou 'HH:MM' (hora), ou ''.
 * - `onChange(evento)`: recebe `{ target: { value, name, id } }`, então `e => set(e.target.value)` continua valendo.
 *   Só é chamado com valor completo e válido ou com '' (campo apagado); texto pela metade não chama.
 * - Ao sair do campo com texto incompleto ou inválido, o texto volta ao último valor válido (`value`).
 * - Validação do formulário: `required` é o do navegador; texto inválido e `min`/`max` viram `setCustomValidity`,
 *   então o envio de um <form> é barrado com a mensagem, como no input nativo.
 * - Aceita `min`, `max`, `id`, `name`, `required`, `disabled`, `aria-label`, `className`, `autoFocus` e `form`.
 *   Classes de margem e largura (`mt-1`, `w-auto`...) vão para o invólucro; as demais, para o input.
 */

const DO_INVOLUCRO = /^(m[tbsexy]?|w)-/

const separarClasses = (className = '') => {
  const partes = className.split(/\s+/).filter(Boolean)
  return [partes.filter(c => DO_INVOLUCRO.test(c)).join(' '), partes.filter(c => !DO_INVOLUCRO.test(c)).join(' ')]
}

const hojeIso = () => {
  const h = new Date()
  return isoDe(h.getFullYear(), h.getMonth(), h.getDate())
}

/** Texto com máscara ligado a um valor: emite só valor válido ou '', e volta ao último válido ao sair. */
function useCampoMascarado({ value, onChange, name, id, mascarar, paraValor, paraTexto, mensagemLimite, min, max }) {
  const [texto, setTexto] = useState(() => paraTexto(value))
  const ultimo = useRef(value || '')
  const input = useRef(null)

  // Valor mudou por fora (ex.: formulário limpo, escolha no calendário): o texto acompanha.
  useEffect(() => {
    if ((value || '') !== ultimo.current) {
      ultimo.current = value || ''
      setTexto(paraTexto(value))
    }
  }, [value, paraTexto])

  const emitir = novo => {
    ultimo.current = novo
    onChange?.({ target: { value: novo, name, id }, currentTarget: { value: novo, name, id } })
  }

  const digitar = bruto => {
    const t = mascarar(bruto)
    setTexto(t)
    if (!t) {
      if (ultimo.current !== '') emitir('')
      return
    }
    const v = paraValor(t)
    if (v && v !== ultimo.current) emitir(v)
  }

  const sair = () => {
    if (texto && !paraValor(texto)) setTexto(paraTexto(value))
  }

  const escolher = v => {
    setTexto(paraTexto(v))
    if (v !== ultimo.current) emitir(v)
  }

  // Mensagem do navegador para texto inválido e para min/max (o input de texto não confere limites sozinho).
  const atual = texto ? paraValor(texto) : ''
  let erro = ''
  if (texto && !atual) erro = mensagemLimite.invalido
  else if (atual && min && atual < min) erro = mensagemLimite.min(min)
  else if (atual && max && atual > max) erro = mensagemLimite.max(max)
  useEffect(() => {
    input.current?.setCustomValidity(erro)
  }, [erro])

  return { texto, digitar, sair, escolher, input }
}

const MSG_DATA = {
  invalido: 'Data inválida. Use dd/mm/aaaa.',
  min: m => `A data deve ser a partir de ${isoParaBr(m)}.`,
  max: m => `A data deve ser até ${isoParaBr(m)}.`,
}
const MSG_HORA = {
  invalido: 'Hora inválida. Use hh:mm, de 00:00 a 23:59.',
  min: m => `A hora deve ser a partir de ${m}.`,
  max: m => `A hora deve ser até ${m}.`,
}
const brOuNulo = t => brParaIso(t)
const horaOuNulo = t => (horaValida(t) ? t : null)
const horaTexto = v => (horaValida(v) ? v : '')

/** Campo de data dd/mm/aaaa com calendário em português. */
export default function CampoData({
  value,
  onChange,
  min,
  max,
  id,
  name,
  required,
  disabled,
  className,
  autoFocus,
  form,
  'aria-label': ariaLabel,
}) {
  const { texto, digitar, sair, escolher, input } = useCampoMascarado({
    value,
    onChange,
    name,
    id,
    mascarar: mascararData,
    paraValor: brOuNulo,
    paraTexto: isoParaBr,
    mensagemLimite: MSG_DATA,
    min,
    max,
  })
  const [aberto, setAberto] = useState(false)
  const botao = useRef(null)
  const involucro = useRef(null)
  const [classeFora, classeInput] = separarClasses(className)

  const fechar = devolverFoco => {
    setAberto(false)
    if (devolverFoco) botao.current?.focus()
  }

  return (
    <span className={`campo-data ${classeFora}`.trim()} ref={involucro}>
      <input
        ref={input}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        placeholder="dd/mm/aaaa"
        maxLength={10}
        className={classeInput}
        id={id}
        name={name}
        form={form}
        required={required}
        disabled={disabled}
        autoFocus={autoFocus}
        aria-label={ariaLabel}
        value={texto}
        onChange={e => digitar(e.target.value)}
        onBlur={sair}
        onKeyDown={e => {
          if (e.key === 'Escape' && aberto) {
            e.stopPropagation()
            e.nativeEvent.stopPropagation()
            fechar(false)
          }
        }}
      />
      <button
        ref={botao}
        type="button"
        className="campo-data-btn"
        aria-label={ariaLabel ? `Abrir calendário: ${ariaLabel}` : 'Abrir calendário'}
        aria-haspopup="dialog"
        aria-expanded={aberto}
        disabled={disabled}
        onClick={() => setAberto(a => !a)}
      >
        <Ic k="capacitacoes" />
      </button>
      {aberto &&
        createPortal(
          <Calendario
            ancora={involucro}
            valor={brParaIso(texto) || value || ''}
            min={min}
            max={max}
            podeLimpar={!required}
            rotulo={ariaLabel}
            aoEscolher={v => {
              escolher(v)
              fechar(true)
            }}
            aoFechar={fechar}
          />,
          document.body,
        )}
    </span>
  )
}

/** Campo de hora HH:MM (24 h) com máscara. Mesmo contrato do CampoData. */
export function CampoHora({
  value,
  onChange,
  min,
  max,
  id,
  name,
  required,
  disabled,
  className,
  autoFocus,
  form,
  'aria-label': ariaLabel,
}) {
  const { texto, digitar, sair, input } = useCampoMascarado({
    value,
    onChange,
    name,
    id,
    mascarar: mascararHora,
    paraValor: horaOuNulo,
    paraTexto: horaTexto,
    mensagemLimite: MSG_HORA,
    min,
    max,
  })
  const [classeFora, classeInput] = separarClasses(className)
  return (
    <span className={`campo-data campo-hora ${classeFora}`.trim()}>
      <input
        ref={input}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        placeholder="hh:mm"
        maxLength={5}
        className={classeInput}
        id={id}
        name={name}
        form={form}
        required={required}
        disabled={disabled}
        autoFocus={autoFocus}
        aria-label={ariaLabel}
        value={texto}
        onChange={e => digitar(e.target.value)}
        onBlur={sair}
      />
      <span className="campo-data-btn campo-hora-ic" aria-hidden="true">
        <Ic k="clock" />
      </span>
    </span>
  )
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
function Calendario({ ancora, valor, min, max, podeLimpar, rotulo, aoEscolher, aoFechar }) {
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
