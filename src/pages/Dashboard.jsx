import { useNavigate } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import { ST, d, fm, hj, un } from '../lib/utils'
import Situacao from '../components/Situacao'
import Agenda from './Agenda'

/** Linha clicável das listas do Dashboard: título, detalhe, data e situação (ponto e texto; `situacao` dá a cor). */
function Linha({ titulo, detalhe, data, dataAlerta, selo, situacao, onClick }) {
  return (
    <button type="button" className="dl-linha" onClick={onClick}>
      <b>{titulo}</b>
      <span className="dl-det">{detalhe}</span>
      <span className={dataAlerta ? 'dl-data al' : 'dl-data'}>{data}</span>
      <Situacao s={situacao}>{selo}</Situacao>
    </button>
  )
}

/**
 * Tela inicial (25/11): tarefas abertas da pessoa, capacitações em que ela está inscrita e a Agenda do mês.
 * Indicadores e ocupação ficam em Relatórios. Usa os dados do contexto (D).
 */
export default function Dashboard() {
  const { D, go, me } = useApp(),
    navigate = useNavigate(),
    h = hj(D)
  const tarefas = D.t
    .filter(t => t.status != 'concluida' && (t.responsaveis || []).includes(me))
    .sort((a, b) => (a.fim > b.fim ? 1 : a.fim < b.fim ? -1 : 0))
  const caps = D.k.filter(c => c.inscrito && c.data >= D.c.hoje).sort((a, b) => (a.data + a.hora > b.data + b.hora ? 1 : -1))
  const nomeProjeto = id => D.p.find(p => p.id == id)?.nome || ''
  return (
    <>
      <div className="dl-cab">
        <h1>Olá, {un(D, me).split(' ')[0]}.</h1>
        <p>{d(D.c.hoje).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
      </div>

      {/* Bloco vazio vira uma linha só (pacote 7), e a agenda sobe. */}
      {tarefas.length ? (
        <section className="dl" aria-label="Minhas tarefas">
          <h2>
            Minhas tarefas <span className="dl-n">{tarefas.length}</span>
          </h2>
          <div className="dl-caixa">
            {tarefas.map(t => {
              const atrasada = t.status != 'analise' && d(t.fim) < h
              return (
                <Linha
                  key={t.id}
                  titulo={t.titulo}
                  detalhe={nomeProjeto(t.projetoId)}
                  data={fm(t.fim)}
                  dataAlerta={atrasada}
                  selo={atrasada ? 'Atrasada' : ST[t.status]}
                  situacao={atrasada ? 'atrasada' : t.status}
                  onClick={() => navigate(`/tarefas?tarefa=${t.id}`)}
                />
              )
            })}
          </div>
        </section>
      ) : (
        <p className="dl-vazia">Minhas tarefas: você não tem tarefas abertas.</p>
      )}

      {caps.length ? (
        <section className="dl" aria-label="Minhas capacitações">
          <h2>
            Minhas capacitações <span className="dl-n">{caps.length}</span>
          </h2>
          <div className="dl-caixa">
            {caps.map(c => (
              <Linha
                key={c.id}
                titulo={c.titulo}
                detalhe={[c.hora, c.sala].filter(Boolean).join(', ')}
                data={fm(c.data)}
                selo="Inscrito"
                situacao="inscrito"
                onClick={() => go('capacitacoes', c.id)}
              />
            ))}
          </div>
        </section>
      ) : (
        <p className="dl-vazia">
          Minhas capacitações: você não está inscrito em nenhuma capacitação futura.{' '}
          <button type="button" className="link-texto dl-link" onClick={() => go('capacitacoes')}>
            Ver capacitações
          </button>
        </p>
      )}

      {/* A Agenda saiu do menu (25/11) e mora aqui: reuniões, prazos e capacitações do mês. */}
      <section className="dl" aria-label="Agenda" data-ajuda="dashboard-agenda">
        <Agenda />
      </section>
    </>
  )
}
