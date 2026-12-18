import { corDaSituacao } from '../lib/situacao'

/**
 * Situação em selo com contorno na cor da situação, sem fundo (usuário, 18/12).
 * `s`: chave da situação (a cor vem de `corDaSituacao`); `cor`: cor direta da paleta do quadro.
 */
export default function Situacao({ s, cor, children, className = '' }) {
  return <span className={'sit kc-' + (cor || corDaSituacao(s)) + (className ? ' ' + className : '')}>{children}</span>
}
