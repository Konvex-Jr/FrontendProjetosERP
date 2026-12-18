import { hj } from '../lib/utils'
import { abrirCom } from '../lib/atalho'
import { indicadores } from '../lib/indicadores'
import FaixaIndicadores from './FaixaIndicadores'

/** Os sete indicadores da Konvex (RF-110), só para a gestão. Cada número abre a lista correspondente. */
export default function Indicadores({ D, go }) {
  const abrir = ([tela, filtro]) => {
    if (filtro) abrirCom(tela, filtro)
    go(tela)
  }
  return (
    <section className="mb-3" aria-label="Indicadores da Konvex">
      <h2>Indicadores da Konvex</h2>
      <FaixaIndicadores
        itens={indicadores(D, hj(D)).map(i => ({
          chave: i.chave,
          numero: i.numero,
          rotulo: i.rotulo,
          dica: i.dica,
          alerta: i.alerta && i.numero,
          onClick: () => abrir(i.destino),
        }))}
      />
    </section>
  )
}
