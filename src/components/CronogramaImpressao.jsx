import { daTarefa, faixas, ordenar, rotulo, TIPOS } from '../lib/requisitos'
import { useEffect, useRef } from 'react'
import { pausasNoTrecho } from '../lib/cronograma'
import {
  cartoesResumo,
  dentroDaGrade,
  curta,
  diaDaSemana,
  linhaDaFase,
  longa,
  marcosDoCronograma,
  mesesDaGrade,
  nomesDosClientes,
  posicaoNaGrade,
  rotulosDasSemanas,
} from '../lib/cronogramaImpressao'

const STATUS = { pendente: 'A fazer', andamento: 'Em andamento', analise: 'Em análise', concluida: 'Concluído' }
const dia = s => (s ? String(s).slice(0, 10) : null)
const horas = n => (Number(n) > 0 ? Number(n).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) : '—')
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`

/** Largura aproximada do calendário em cada versão (A4 paisagem), em px: decide de quantas em quantas semanas sai o rótulo. */
const LARGURA_CAL = { geral: 520, detalhado: 340 }
/** Abaixo dessa largura (px) a barra não leva as datas. */
const CABE_DATAS = 62

/** Cabeçalho do calendário: meses e semanas (cinza = sem trabalho; faixa amarela = feriado). */
function TopoCalendario({ semanas, versao }) {
  const rotulos = rotulosDasSemanas(semanas, LARGURA_CAL[versao])
  return (
    <div className="ci-cal-topo">
      <div className="ci-meses">
        {mesesDaGrade(semanas).map((m, i) => (
          <span key={i} style={{ flex: m.n }}>
            {m.rotulo}
          </span>
        ))}
      </div>
      <div className="ci-semanas">
        {semanas.map((s, i) => (
          <span key={s.segunda} className={(s.pausa ? 'ci-pau' : '') + (s.feriado ? ' ci-fer' : '')}>
            {rotulos[i]}
          </span>
        ))}
      </div>
    </div>
  )
}

/** Calendário de uma linha: linhas das semanas, semanas sem trabalho em cinza e a barra (com o trecho em pausa mais claro). */
function Calendario({ semanas, pausas, versao, inicio, fim, marco, comPausas = true, hoje }) {
  const n = semanas.length
  const barra = posicaoNaGrade(semanas, inicio, fim)
  const larguraPx = barra ? (barra.largura / 100) * LARGURA_CAL[versao] : 0
  const claros = barra && comPausas ? pausasNoTrecho(dia(inicio), dia(fim), pausas) : []
  const h = dentroDaGrade(semanas, hoje) ? posicaoNaGrade(semanas, hoje, hoje) : null
  return (
    <div className="ci-cal" style={{ backgroundSize: `calc(100% / ${n}) 100%` }}>
      {semanas.map((s, i) =>
        s.pausa ? <i key={s.segunda} className="ci-cal-pau" style={{ left: `${(i / n) * 100}%`, width: `${100 / n}%` }} /> : null,
      )}
      {h && <i className="ci-hoje" style={{ left: `${h.esquerda + h.largura / 2}%` }} />}
      {barra && (
        <div
          className={'ci-barra' + (marco ? ' ci-marco ci-' + marco : '')}
          style={{ left: `${barra.esquerda}%`, width: `${barra.largura}%` }}
        >
          {claros.map(p => {
            const t = posicaoNaGrade(semanas, p.inicio, p.fim)
            return (
              <i
                key={p.inicio}
                className="ci-claro"
                style={{
                  left: `${((t.esquerda - barra.esquerda) / barra.largura) * 100}%`,
                  width: `${(t.largura / barra.largura) * 100}%`,
                }}
              />
            )
          })}
          {!marco && larguraPx >= CABE_DATAS && <span>{curta(dia(inicio))}</span>}
          {!marco && larguraPx >= CABE_DATAS && <span className="ci-d2">{curta(dia(fim))}</span>}
        </div>
      )}
    </div>
  )
}

function Topo({ titulo, projeto, c, clientes }) {
  return (
    <>
      <header className="imp-topo">
        <img src={import.meta.env.BASE_URL + 'assets/logo-cor.webp'} width={150} height={30} alt="Konvex Jr" />
        <span className="imp-selo">{titulo}</span>
      </header>
      <div className="ci-cabeca">
        <h1>{projeto.nome}</h1>
        <dl>
          {clientes && (
            <>
              <dt>{clientes.includes(',') ? 'Clientes' : 'Cliente'}</dt>
              <dd>{clientes}</dd>
            </>
          )}
          <dt>Período</dt>
          <dd>
            de {longa(c.inicio)} a {longa(c.prazoFinal)}
          </dd>
          <dt>Equipe</dt>
          <dd>{plural(c.equipe, 'pessoa', 'pessoas')}</dd>
        </dl>
      </div>
    </>
  )
}

function Cartoes({ c }) {
  return (
    <div className="ci-cartoes">
      {cartoesResumo(c).map(k => (
        <div key={k.rotulo} className={'ci-cartao' + (k.tipo ? ' ci-' + k.tipo : '')}>
          <span>{k.rotulo}</span>
          <b>{k.valor}</b>
          {k.nota && <small>{k.nota}</small>}
        </div>
      ))}
    </div>
  )
}

const dataComDia = s => (s ? `${longa(s)} (${diaDaSemana(s)})` : '—')

/** Visão geral (para o cliente): resumo, linha do tempo por fase, pausas, marcos, datas importantes e como ler. */
function VisaoGeral({ c, pausas, ordem }) {
  const semanas = c.semanas
  const ate = c.semanas.length ? c.semanas[c.semanas.length - 1].segunda : null
  const pausasNoPeriodo = ate ? pausas.filter(p => p.tipo === 'pausa' && dia(p.fim) >= semanas[0].segunda && dia(p.inicio) <= ate) : []
  return (
    <>
      <Cartoes c={c} />
      <h2>Linha do tempo por fase: o que fica pronto e até quando</h2>
      <table className="ci-tab ci-geral">
        <colgroup>
          <col style={{ width: 140 }} />
          <col style={{ width: 180 }} />
          <col style={{ width: 70 }} />
          <col style={{ width: 96 }} />
          <col style={{ width: 42 }} />
          <col />
        </colgroup>
        <thead>
          <tr>
            <th>Fase</th>
            <th>O que fica pronto</th>
            <th>Início</th>
            <th className="ci-prazo-th">Prazo limite</th>
            <th className="ci-num">Dias úteis</th>
            <th className="ci-cal-th">
              <TopoCalendario semanas={semanas} versao="geral" />
            </th>
          </tr>
        </thead>
        <tbody>
          {/* Sem fase fica fora da Visão geral (vai para o cliente; spec 5.5). */}
          {c.grupos
            .filter(g => g.fase)
            .map(g => {
              const l = linhaDaFase(g, ordem(g))
              return (
                <tr key={g.fase?.codigo || 'sem'} className={'kc-' + (g.fase?.cor || 'cinza')}>
                  <td className="ci-fase-nome">
                    <small>{l.rotulo}</small>
                    {l.nome || 'Tarefas sem fase'}
                  </td>
                  <td>{l.entrega || '—'}</td>
                  <td>{longa(g.inicio)}</td>
                  <td className="ci-prazo">{dataComDia(g.fim)}</td>
                  <td className="ci-num">{g.diasUteis ?? '—'}</td>
                  <td className="ci-cal-td">
                    <Calendario semanas={semanas} pausas={pausas} versao="geral" inicio={g.inicio} fim={g.fim} />
                  </td>
                </tr>
              )
            })}
          {pausasNoPeriodo.map(p => (
            <tr key={p.codigo || p.inicio} className="ci-linha-pausa kc-cinza">
              <td className="ci-fase-nome">
                <small>PAUSA</small>
                {p.nome}
              </td>
              <td>Equipe sem trabalho no projeto</td>
              <td>{longa(dia(p.inicio))}</td>
              <td>{dataComDia(dia(p.fim))}</td>
              <td className="ci-num">—</td>
              <td className="ci-cal-td">
                <Calendario semanas={semanas} pausas={pausas} versao="geral" inicio={p.inicio} fim={p.fim} comPausas={false} />
              </td>
            </tr>
          ))}
          {marcosDoCronograma(c).map(m => (
            <tr key={m.tipo} className={'ci-linha-marco ci-' + m.tipo}>
              <td className="ci-fase-nome">
                <small>MARCO</small>
                {m.texto}
              </td>
              <td>{m.tipo === 'prazo' ? 'Data final de entrega ao cliente' : 'Maior prazo entre as tarefas'}</td>
              <td>{longa(m.data)}</td>
              <td className={m.tipo === 'prazo' ? 'ci-prazo' : ''}>{dataComDia(m.data)}</td>
              <td className="ci-num">—</td>
              <td className="ci-cal-td">
                <Calendario semanas={semanas} pausas={pausas} versao="geral" inicio={m.data} fim={m.data} marco={m.tipo} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="ci-rodape-geral">
        <section>
          <h2>Datas importantes</h2>
          <dl className="ci-datas">
            {c.datasImportantes.map((d, i) => (
              <div key={i} className={'ci-data-' + d.tipo}>
                <dt>{dataComDia(d.data)}</dt>
                <dd>{d.tipo === 'feriado' ? `Feriado: ${d.texto}` : d.tipo === 'pausa' ? `Pausa: ${d.texto}` : d.texto}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section>
          <h2>Como ler</h2>
          <ul className="ci-como-ler">
            <li>Cada fase mostra o que fica pronto no fim dela, o início, o prazo limite (em vermelho) e a barra no calendário.</li>
            <li>Dias úteis já descontam fins de semana, feriados e pausas da Konvex.</li>
            <li>Coluna cinza = semana sem trabalho. Faixa amarela no topo = semana com feriado. Trecho claro na barra = pausa.</li>
            <li>Conclusão prevista = maior prazo entre as tarefas. A folga é a distância, em dias úteis, entre ela e o prazo final.</li>
          </ul>
        </section>
      </div>
    </>
  )
}

/** Detalhado: a grade inteira da tela, sem nomes de pessoas (só Pessoas e Perfil). */
function Detalhado({ c, pausas, ordem, hoje, requisitos }) {
  const semanas = c.semanas
  const marcos = marcosDoCronograma(c)
  return (
    <>
      <p className="ci-legenda">
        Cada linha: o que fazer, quando fica pronto, prazo limite e barra no calendário. Vermelho = prazo limite. Cinza = semana sem
        trabalho. Linha vermelha = hoje.
      </p>
      <table className="ci-tab ci-det">
        <colgroup>
          <col style={{ width: 22 }} />
          <col style={{ width: 150 }} />
          <col style={{ width: 112 }} />
          <col style={{ width: 58 }} />
          <col style={{ width: 62 }} />
          <col style={{ width: 60 }} />
          <col />
          <col style={{ width: 34 }} />
          <col style={{ width: 34 }} />
          <col style={{ width: 46 }} />
          <col style={{ width: 88 }} />
          <col style={{ width: 46 }} />
          <col style={{ width: 64 }} />
        </colgroup>
        <thead>
          <tr>
            <th className="ci-num">Nº</th>
            <th>Tarefa</th>
            <th>Pronto quando</th>
            <th>Início</th>
            <th className="ci-prazo-th">Prazo limite</th>
            <th>Status</th>
            <th className="ci-cal-th">
              <TopoCalendario semanas={semanas} versao="detalhado" />
            </th>
            <th className="ci-num">Dias úteis</th>
            <th className="ci-num">Horas</th>
            <th className="ci-num">Pessoas</th>
            <th>Perfil</th>
            <th>Depende de</th>
            <th>Requisitos</th>
          </tr>
        </thead>
        <tbody>
          {c.grupos.map(g => {
            const l = linhaDaFase(g, ordem(g))
            const cor = g.fase?.cor || 'cinza'
            return [
              <tr key={'f' + (g.fase?.codigo || 'sem')} className={'ci-fase kc-' + cor}>
                <td colSpan={6} className="ci-fase-td">
                  <b>{l.rotulo}</b>
                  {l.nome && <b>{l.nome}</b>}
                  {l.periodo && <span>{l.periodo}</span>}
                  {l.entrega && <span>{l.entrega}</span>}
                  {g.progresso != null && <span>{g.progresso}%</span>}
                </td>
                <td className="ci-cal-td">
                  <Calendario
                    semanas={semanas}
                    pausas={pausas}
                    versao="detalhado"
                    inicio={g.inicio}
                    fim={g.fim}
                    comPausas={false}
                    hoje={hoje}
                  />
                </td>
                <td className="ci-num">{g.diasUteis ?? '—'}</td>
                <td colSpan={5} />
              </tr>,
              ...g.tarefas.map(t => (
                <tr
                  key={t.id}
                  className={
                    'kc-' +
                    cor +
                    (t.status === 'concluida' ? ' ci-ok' : t.status === 'andamento' || t.status === 'analise' ? ' ci-and' : '')
                  }
                >
                  <td className="ci-num ci-n">{t.n}</td>
                  <td className="ci-tit">{t.titulo}</td>
                  <td className="ci-pronto">{t.prontoQuando || '—'}</td>
                  <td>
                    {longa(dia(t.inicio))}
                    <small>{diaDaSemana(t.inicio)}</small>
                  </td>
                  <td className={'ci-prazo' + (t.atrasada ? ' ci-atr' : '')}>
                    {longa(dia(t.fim))}
                    <small>{t.atrasada ? 'vencido' : diaDaSemana(t.fim)}</small>
                  </td>
                  <td>{STATUS[t.status] || t.status}</td>
                  <td className="ci-cal-td">
                    <Calendario semanas={semanas} pausas={pausas} versao="detalhado" inicio={t.inicio} fim={t.fim} hoje={hoje} />
                  </td>
                  <td className="ci-num">{t.diasUteis}</td>
                  <td className="ci-num">{horas(t.horas)}</td>
                  <td className="ci-num">{t.pessoas}</td>
                  <td>{t.perfil}</td>
                  <td>{t.dependeDeN.join(', ') || '—'}</td>
                  <td className="ci-req">{faixas(daTarefa(t.requisitos, requisitos)) || '—'}</td>
                </tr>
              )),
            ]
          })}
          {marcos.length > 0 && (
            <tr className="ci-fase kc-cinza">
              <td colSpan={6} className="ci-fase-td">
                <b>PRAZO E CONCLUSÃO</b>
              </td>
              <td className="ci-cal-td">
                <Calendario semanas={semanas} pausas={pausas} versao="detalhado" hoje={hoje} />
              </td>
              <td colSpan={6} />
            </tr>
          )}
          {marcos.map(m => (
            <tr key={m.tipo} className={'ci-linha-marco ci-' + m.tipo}>
              <td />
              <td className="ci-tit">{m.texto}</td>
              <td className="ci-pronto">{m.tipo === 'prazo' ? 'Data final de entrega ao cliente' : 'Maior prazo entre as tarefas'}</td>
              <td>
                {longa(m.data)}
                <small>{diaDaSemana(m.data)}</small>
              </td>
              <td className={m.tipo === 'prazo' ? 'ci-prazo' : ''}>
                {longa(m.data)}
                <small>{diaDaSemana(m.data)}</small>
              </td>
              <td />
              <td className="ci-cal-td">
                <Calendario semanas={semanas} pausas={pausas} versao="detalhado" inicio={m.data} fim={m.data} marco={m.tipo} hoje={hoje} />
              </td>
              <td colSpan={6} />
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}

/** Requisitos do projeto no fim das duas versões (33b), agrupados por tipo; nada se não houver. */
function ListaRequisitos({ requisitos }) {
  const lista = ordenar(requisitos)
  if (!lista.length) return null
  return (
    <section className="ci-requisitos">
      <h2>Requisitos do projeto</h2>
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

/**
 * PDF do cronograma (33a) pela impressão do navegador: portal em `.impressao-raiz` (como a precificação), A4 paisagem.
 * `versao` = 'geral' (para o cliente) ou 'detalhado'. `c` = resultado de `montarCronograma`. `clientes` = lista da API
 * (só nome e empresa saem no PDF). Chama `window.print()` depois de montar (com o logo carregado) e `aoFechar` no `afterprint`.
 */
export default function CronogramaImpressao({ versao, c, projeto, clientes, pausas, hoje, aoFechar, requisitos = [] }) {
  const impresso = useRef(false)
  const logo = useRef(null)
  useEffect(() => {
    document.body.classList.add('com-doc-impressao')
    const fechar = () => aoFechar?.()
    addEventListener('afterprint', fechar)
    const imprimir = () => {
      if (impresso.current) return
      impresso.current = true
      window.print()
    }
    const img = logo.current?.querySelector('img')
    if (!img || img.complete) requestAnimationFrame(imprimir)
    else {
      img.addEventListener('load', imprimir, { once: true })
      img.addEventListener('error', imprimir, { once: true })
    }
    return () => {
      document.body.classList.remove('com-doc-impressao')
      removeEventListener('afterprint', fechar)
    }
  }, [aoFechar])

  const ordenadas = c.grupos.filter(g => g.fase).map(g => g.fase.codigo)
  const ordem = g => (g.fase ? ordenadas.indexOf(g.fase.codigo) : -1)
  const titulo = versao === 'detalhado' ? 'Cronograma detalhado' : 'Cronograma, visão geral'

  return (
    <div className={'impressao-raiz imp-crono imp-crono-' + versao} aria-hidden="true" ref={logo}>
      <Topo titulo={titulo} projeto={projeto} c={c} clientes={nomesDosClientes(clientes)} />
      {versao === 'detalhado' ? (
        <Detalhado c={c} pausas={pausas} ordem={ordem} hoje={hoje} requisitos={requisitos} />
      ) : (
        <VisaoGeral c={c} pausas={pausas} ordem={ordem} />
      )}
      <ListaRequisitos requisitos={requisitos} />
      <footer className="imp-rodape">Gerado em {longa(hoje)} no sistema interno da Konvex Jr.</footer>
    </div>
  )
}
