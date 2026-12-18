import { corDaSituacao } from '../lib/situacao'

/**
 * Situação com ponto de 8 px e texto de 12 px, sem fundo (pacote 4 da revisão visual).
 * `s`: chave da situação (a cor vem de `corDaSituacao`); `cor`: cor direta da paleta do quadro.
 */
export default function Situacao({ s, cor, children, className = '' }) {
  return (
    <span className={'sit' + (className ? ' ' + className : '')}>
      <i className={'sit-p kc-' + (cor || corDaSituacao(s))} aria-hidden="true" />
      {children}
    </span>
  )
}
