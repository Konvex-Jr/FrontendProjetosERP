import { longa, nomesDosClientes } from '../lib/cronogramaImpressao'
import { gruposPorTipo, rotulo } from '../lib/requisitos'
import useImprimirAoMontar from './imprimir'

/**
 * PDF dos requisitos (33c) pela impressão do navegador, A4 retrato: logo, nome do projeto, clientes (só nome e
 * empresa), data de geração e quantos de cada tipo; depois uma tabela por tipo com código e texto. Vai para o cliente: sem
 * tarefas e sem nomes da equipe. `hoje` em AAAA-MM-DD. Número da página no rodapé pelo `@page` (CSS).
 */
export default function RequisitosImpressao({ projeto, clientes, requisitos, hoje, aoFechar }) {
  const raiz = useImprimirAoMontar(aoFechar)
  const nomes = nomesDosClientes(clientes)
  const grupos = gruposPorTipo(requisitos)
  return (
    <div className="impressao-raiz imp-req" aria-hidden="true" ref={raiz}>
      <header className="imp-topo">
        <img src={import.meta.env.BASE_URL + 'assets/logo-cor.webp'} width={150} height={30} alt="Konvex Jr" />
        <span className="imp-selo">Requisitos do projeto</span>
      </header>

      <section className="ir-capa">
        <small>Documento de requisitos</small>
        <h1>{projeto.nome}</h1>
        <dl>
          {nomes && (
            <div>
              <dt>{(clientes || []).filter(c => c?.nome).length > 1 ? 'Clientes' : 'Cliente'}</dt>
              <dd>{nomes}</dd>
            </div>
          )}
          <div>
            <dt>Gerado em</dt>
            <dd>{longa(hoje)}</dd>
          </div>
        </dl>
      </section>

      <ul className="ir-resumo">
        {grupos.map(g => (
          <li key={g.id}>
            <b>{g.itens.length}</b>
            <span>{g.nome}</span>
          </li>
        ))}
      </ul>

      {grupos.map(g => (
        <section key={g.id} className="ir-grupo">
          <h2>
            {g.nome} <span>{g.id}</span>
          </h2>
          <table>
            <thead>
              <tr>
                <th scope="col">Código</th>
                <th scope="col">Requisito</th>
              </tr>
            </thead>
            <tbody>
              {g.itens.map(r => (
                <tr key={r.codigo}>
                  <td className="ir-cod">{rotulo(r)}</td>
                  <td className="ir-txt">{r.texto}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}

      <footer className="imp-rodape">Documento gerado no sistema interno da Konvex Jr.</footer>
    </div>
  )
}
