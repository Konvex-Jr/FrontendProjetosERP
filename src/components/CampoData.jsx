import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import Ic from './Icon'
import { brParaIso, horaValida, isoParaBr, mascararData, mascararHora } from '../lib/dataBr'

// O calendário só carrega quando alguém abre (o FormModal está no pacote de entrada, que tem orçamento de tamanho).
const Calendario = lazy(() => import('./CalendarioData'))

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
          <Suspense fallback={null}>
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
            />
          </Suspense>,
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
