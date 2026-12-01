import { longa, nomesDosClientes } from '../lib/cronogramaImpressao'
import useImprimirAoMontar from './imprimir'
import ListaRequisitos from './ListaRequisitos'

/**
 * PDF dos requisitos (33c) pela impressão do navegador, A4 retrato: logo, nome do projeto, clientes (só nome e
 * empresa) e data de geração; requisitos por tipo com código e texto. Vai para o cliente: sem tarefas e sem nomes
 * da equipe. `hoje` em AAAA-MM-DD.
 */
export default function RequisitosImpressao({ projeto, clientes, requisitos, hoje, aoFechar }) {
  const raiz = useImprimirAoMontar(aoFechar)
  const nomes = nomesDosClientes(clientes)
  return (
    <div className="impressao-raiz imp-req" aria-hidden="true" ref={raiz}>
      <header className="imp-topo">
        <img src={import.meta.env.BASE_URL + 'assets/logo-cor.webp'} width={150} height={30} alt="Konvex Jr" />
        <span className="imp-selo">Requisitos do projeto</span>
      </header>
      <div className="ci-cabeca">
        <h1>{projeto.nome}</h1>
        <dl>
          {nomes && (
            <>
              <dt>{(clientes || []).filter(c => c?.nome).length > 1 ? 'Clientes' : 'Cliente'}</dt>
              <dd>{nomes}</dd>
            </>
          )}
          <dt>Gerado em</dt>
          <dd>{longa(hoje)}</dd>
        </dl>
      </div>
      <ListaRequisitos requisitos={requisitos} titulo={false} />
      <footer className="imp-rodape">Documento gerado no sistema interno da Konvex Jr.</footer>
    </div>
  )
}
