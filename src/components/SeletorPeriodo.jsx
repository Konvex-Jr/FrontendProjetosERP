import { useState } from 'react'
import { useApp } from '../context/AppContext'
import { PERIODOS, intervaloDoPeriodo, rotuloIntervalo } from '../lib/periodo'
import { guardarPreferencia, lerPreferencia } from '../lib/preferenciasTela'
import CampoData from './CampoData'

const PADRAO = { tipo: 'semana', datas: { de: '', ate: '' } }

/**
 * Período escolhido numa tela (sessão 32b), guardado na memória da aba só para a pessoa logada.
 * Devolve `[valor, mudar, intervalo]`; `intervalo` = `{ de, ate }` para a API.
 */
export function usePeriodo(chave, padrao = PADRAO) {
  const { me } = useApp()
  const [valor, setValor] = useState(() => lerPreferencia(me, `periodo:${chave}`, padrao))
  const mudar = novo => {
    setValor(novo)
    guardarPreferencia(me, `periodo:${chave}`, novo)
  }
  return [valor, mudar, intervaloDoPeriodo(valor.tipo, undefined, valor.datas)]
}

/** Select do período (esta semana, próximas 2 semanas, mês, ano, ano passado ou datas) com o intervalo escrito. */
export default function SeletorPeriodo({ valor, onChange, id = 'periodo', opcoes = PERIODOS }) {
  const intervalo = intervaloDoPeriodo(valor.tipo, undefined, valor.datas)
  return (
    <div className="d-flex flex-wrap align-items-center gap-2 seletor-periodo">
      <label className="visually-hidden" htmlFor={id}>
        Período
      </label>
      <select
        id={id}
        className="form-select form-select-sm w-auto"
        value={valor.tipo}
        onChange={e => onChange({ ...valor, tipo: e.target.value })}
      >
        {opcoes.map(([v, r]) => (
          <option key={v} value={v}>
            {r}
          </option>
        ))}
      </select>
      {valor.tipo === 'datas' && (
        <>
          <CampoData
            className="form-control form-control-sm w-auto"
            aria-label="Início do período"
            value={valor.datas.de}
            onChange={e => onChange({ ...valor, datas: { ...valor.datas, de: e.target.value } })}
          />
          <CampoData
            className="form-control form-control-sm w-auto"
            aria-label="Fim do período"
            value={valor.datas.ate}
            onChange={e => onChange({ ...valor, datas: { ...valor.datas, ate: e.target.value } })}
          />
        </>
      )}
      <small className="text-mu">{rotuloIntervalo(intervalo)}</small>
    </div>
  )
}
