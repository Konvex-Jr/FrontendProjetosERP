import { ordenar, rotulo, TIPOS } from '../lib/requisitos'

/**
 * Requisitos do projeto nos PDFs (fim do cronograma, 33b; PDF próprio, 33c), agrupados por tipo, só código e texto.
 * Nada se não houver. `titulo` = falso tira o h2 (o PDF dos requisitos já tem o título no topo).
 */
export default function ListaRequisitos({ requisitos, titulo = 'Requisitos do projeto' }) {
  const lista = ordenar(requisitos)
  if (!lista.length) return null
  return (
    <section className="ci-requisitos">
      {titulo && <h2>{titulo}</h2>}
      {TIPOS.map(tipo => {
        const doTipo = lista.filter(r => r.tipo === tipo.id)
        if (!doTipo.length) return null
        return (
          <div key={tipo.id} className="ci-req-grupo">
            <h3>
              {tipo.nome} ({tipo.id})
            </h3>
            <dl>
              {doTipo.map(r => (
                <div key={r.codigo}>
                  <dt>{rotulo(r)}</dt>
                  <dd>{r.texto}</dd>
                </div>
              ))}
            </dl>
          </div>
        )
      })}
    </section>
  )
}
