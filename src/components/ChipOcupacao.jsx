import { chip } from '../lib/utils'
import { textoContagem } from '../lib/ocupacao'

/** Contagem da pessoa ("7 abertas · 1 atrasada"; vermelho com atrasada; "—" quando não carregou). */
export default function ChipOcupacao({ contagem }) {
  if (!contagem) return '—'
  return <span className={chip(contagem.atrasadas > 0 ? 'er' : '')}>{textoContagem(contagem)}</span>
}
