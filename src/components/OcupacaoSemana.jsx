import { useApp } from '../context/AppContext'
import useCarregar from '../lib/useCarregar'
import { resumoOcupacao, textoContagem } from '../lib/ocupacao'
import { ocupacao } from '../services/ocupacao'
import ChipOcupacao from './ChipOcupacao'
import Esqueleto from './Esqueleto'

function Linha({ p }) {
  return (
    <li className="ocup-linha">
      <a className="btn-nome" href={`#/perfil/${p.codigoUsuario}`} title={`${p.nome}: ${textoContagem(p)}`}>
        {p.nome}
      </a>
      <ChipOcupacao contagem={p} />
    </li>
  )
}

/** Cartão da gestão (sessão 32b: contagem no lugar da %): quem está livre e quem tem atrasadas na semana atual. */
export default function OcupacaoSemana() {
  const { me } = useApp()
  const { dados } = useCarregar(() => ocupacao.todas(), [me], { chave: `ocupacao-semana:${me}` })
  if (!dados) {
    return (
      <section className="card card-body mb-3" aria-label="Quem está livre">
        <h2>Quem está livre</h2>
        <Esqueleto linhas={3} />
      </section>
    )
  }
  const { livres, comAtrasadas } = resumoOcupacao(dados)
  return (
    <section className="card card-body mb-3" aria-label="Quem está livre">
      <h2>Quem está livre</h2>
      <p className="text-mu small mb-2">Tarefas abertas nesta semana, da pessoa mais livre para a mais cheia.</p>
      {!dados.length ? (
        <small>Ninguém na EJ.</small>
      ) : (
        <div className="row g-3">
          <div className="col-md-6">
            <h3 className="h6">Mais livres</h3>
            <ul className="ocup-lista">
              {livres.map(p => (
                <Linha key={p.codigoUsuario} p={p} />
              ))}
            </ul>
          </div>
          <div className="col-md-6">
            <h3 className="h6">Com tarefas atrasadas</h3>
            {comAtrasadas.length ? (
              <ul className="ocup-lista">
                {comAtrasadas.map(p => (
                  <Linha key={p.codigoUsuario} p={p} />
                ))}
              </ul>
            ) : (
              <small>Ninguém com tarefa atrasada.</small>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
