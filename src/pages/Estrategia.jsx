import { lazy, Suspense, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import { DAY, chip, d, fm, hj, nm, prog } from '../lib/utils'
import Burn from '../components/Burn'
import Table from '../components/Table'
import Indicadores from '../components/Indicadores'
import OcupacaoSemana from '../components/OcupacaoSemana'
import { PageBar, Prog, Seg } from '../components/Ui'
import { contagemTarefas } from '../lib/indicadores'
import { FILTRO_TIPO, filtrarProjetos } from '../lib/projetosInternos'
import Esqueleto from '../components/Esqueleto'

// Abas da sessão 35a fora do pacote da tela: só carregam quando abertas.
const Contribuicao = lazy(() => import('../components/relatorios/Contribuicao'))
const Alocacao = lazy(() => import('../components/relatorios/Alocacao'))
const Resumo = lazy(() => import('../components/relatorios/Resumo'))

const ABAS = [
  ['geral', 'Geral'],
  ['contribuicao', 'Contribuição'],
  ['alocacao', 'Alocação'],
  ['resumo', 'Resumo'],
]

/**
 * Relatórios: aba Geral (estrategia.ver) e, desde a sessão 35a, Contribuição, Alocação e Resumo
 * (relatorios.verTodos ou relatorios.verDaArea; a API recorta pela alçada). `?visao=` escolhe a aba.
 */
export default function Relatorios() {
  const { pode } = useApp()
  const [busca, setBusca] = useSearchParams()
  const novas = pode('relatorios.verTodos') || pode('relatorios.verDaArea')
  const abas = ABAS.filter(([k]) => (k === 'geral' ? pode('estrategia.ver') : novas))
  const pedida = busca.get('visao')
  const visao = abas.some(([k]) => k === pedida) ? pedida : abas[0]?.[0]
  const mudar = k => setBusca(k === 'geral' ? {} : { visao: k }, { replace: true })
  return (
    <>
      <PageBar title="Relatórios" />
      {abas.length > 1 && (
        <div className="mb-3">
          <Seg items={abas} value={visao} onChange={mudar} />
        </div>
      )}
      <Suspense fallback={<Esqueleto />}>
        {visao === 'geral' && <Geral />}
        {visao === 'contribuicao' && <Contribuicao />}
        {visao === 'alocacao' && <Alocacao />}
        {visao === 'resumo' && <Resumo />}
      </Suspense>
    </>
  )
}

const TB = { late: ['Atrasadas', 'er'], and: ['Em andamento', 'an'], done: ['Concluídas', 'ok'] }

/**
 * Relatórios (gestão; era a Visão Estratégica): os sete indicadores e a ocupação da semana (saíram do Dashboard em 25/11), projetos em execução que pedem atenção, tarefas por situação
 * e participação das pessoas em capacitações. Usa os dados do contexto (D).
 */
function Geral() {
  const { D: Dtodos, go } = useApp()
  const [tipo, setTipo] = useState('')
  // O filtro vale para tudo que sai de projetos e tarefas (cartões, burndown, listas); capacitações não mudam.
  const D = useMemo(() => {
    if (!tipo) return Dtodos
    const ps = filtrarProjetos(Dtodos.p, { tipo })
    const ids = new Set(ps.map(p => String(p.id)))
    return { ...Dtodos, p: ps, t: Dtodos.t.filter(t => ids.has(String(t.projetoId))) }
  }, [Dtodos, tipo])
  const T = D.t,
    h = hj(D),
    ativos = D.u.filter(u => u.ativo),
    [tab, setTab] = useState('late')
  const late = t => t.status != 'concluida' && t.status != 'analise' && d(t.fim) < h,
    pn = id => D.p.find(p => p.id == id)?.nome || 'Projeto'
  const G = { late: T.filter(late), and: T.filter(t => t.status != 'concluida' && !late(t)), done: T.filter(t => t.status == 'concluida') }
  // Cartões e burndown contam só as tarefas vistas (projeto em cartão não manda tarefas).
  const N = contagemTarefas(D, h)

  // Projeto em cartão não tem tarefas nem datas: aparece em "Tarefas por projeto" sem números e fica fora dos críticos.
  const projetos = D.p.filter(p => !p.cartao)
  const crit = projetos
    .filter(p => p.status == 'em_execucao')
    .map(p => {
      const n = G.late.filter(t => t.projetoId == p.id).length,
        left = Math.round((+d(p.fim) - +h) / DAY),
        pr = prog(D, p),
        r = []
      if (n) r.push(n + (n == 1 ? ' tarefa atrasada' : ' tarefas atrasadas'))
      if (left < 0) r.push('Prazo vencido há ' + -left + (left == -1 ? ' dia' : ' dias'))
      else if (left <= 14 && pr < 70) r.push('Prazo em ' + left + (left == 1 ? ' dia' : ' dias') + ' com ' + pr + '% concluído')
      // Pontuação para ordenar o risco: 10 por tarefa atrasada, 100 se o prazo venceu e +1 por dia abaixo de 14 até o fim.
      return { p, r, sc: n * 10 + (left < 0 ? 100 : 0) + Math.max(0, 14 - left), pr }
    })
    .filter(x => x.r.length)
    .sort((a, b) => b.sc - a.sc)

  const part = ativos.map(u => ({ id: u.id, nome: u.nome, ks: D.k.filter(k => k.inscritos.some(i => i.id === u.id)) })),
    com = part.filter(x => x.ks.length),
    sem = part.filter(x => !x.ks.length)
  const ccols = [
    { k: 'nome', l: 'Membro' },
    { k: 'n', l: 'Capacitações', get: x => x.ks.length, render: x => x.ks.length },
    {
      l: 'Quais',
      render: x =>
        x.ks.map(k => (
          <span key={k.id} className={chip('tp-' + k.tipo + ' me-1 d-inline-block')}>
            {k.titulo}
          </span>
        )),
    },
  ]

  return (
    <>
      <Indicadores D={Dtodos} go={go} />
      <OcupacaoSemana />
      <div className="mb-3">
        <Seg items={FILTRO_TIPO} value={tipo} onChange={setTipo} />
      </div>

      <div className="row g-3 mb-3">
        <div className="col-6 col-lg-3">
          <div className="card card-body stat">
            <b>{N.total}</b>
            <span>Tarefas no total</span>
          </div>
        </div>
        {Object.keys(TB).map(k => (
          <div className="col-6 col-lg-3" key={k}>
            <div className="card card-body stat">
              <b>{N[k]}</b>
              <span>
                <i className={'dt ' + TB[k][1]} />
                {TB[k][0]}
              </span>
            </div>
          </div>
        ))}
      </div>

      <div className="row g-3 mb-3">
        <div className="col-lg-8">
          <div className="card card-body h-100">
            <h2>Burndown de tarefas</h2>
            <Burn D={D} />
          </div>
        </div>
        <div className="col-lg-4">
          <div className="card card-body h-100">
            <h2>Relação de tarefas</h2>
            <div className="d-flex flex-wrap gap-1 mb-2">
              {Object.keys(TB).map(k => (
                <button key={k} className={'btn btn-g btn-sm' + (tab == k ? ' on' : '')} onClick={() => setTab(k)}>
                  {TB[k][0]}
                </button>
              ))}
            </div>
            <div className="lst">
              {G[tab].length ? (
                G[tab].map(t => (
                  <div className="ag" key={t.id} onClick={() => go('projeto', t.projetoId)}>
                    <div>
                      <b>{t.titulo}</b>
                      <small>
                        {pn(t.projetoId)}, {nm(D, t.responsaveis)}
                      </small>
                    </div>
                    <span className={chip()}>{fm(tab == 'done' ? t.conclusao : t.fim)}</span>
                  </div>
                ))
              ) : (
                <small>Nenhuma tarefa nesta situação.</small>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="sec">
        <h2>Projetos</h2>
      </div>
      <div className="row g-3 mb-3">
        <div className="col-lg-8">
          <div className="card card-body h-100">
            <h2>Tarefas por projeto</h2>
            {D.p.map(p => {
              if (p.cartao)
                return (
                  <div key={p.id}>
                    <span>{p.nome}</span>
                    <small className="d-block text-mu">{p.progresso ?? 0}% concluído</small>
                  </div>
                )
              const L = T.filter(t => t.projetoId == p.id),
                c = L.filter(t => t.status == 'concluida').length,
                a = L.filter(late).length,
                n = L.length || 1
              return (
                <div key={p.id}>
                  <div className="d-flex justify-content-between">
                    <span>{p.nome}</span>
                    <b>{L.length}</b>
                  </div>
                  <Prog
                    parts={[
                      [(c / n) * 100, 'ok'],
                      [((L.length - c - a) / n) * 100, '', 0.45],
                      [(a / n) * 100, 'er'],
                    ]}
                  />
                  <small>
                    {c} concluídas, {L.length - c - a} em andamento, {a} atrasadas
                  </small>
                </div>
              )
            })}
          </div>
        </div>
        <div className="col-lg-4">
          <div className="card card-body h-100">
            <h2>Projetos críticos</h2>
            {crit.length ? (
              crit.map(x => (
                <div className="cr" key={x.p.id} onClick={() => go('projeto', x.p.id)}>
                  <b>{x.p.nome}</b>
                  {x.r.map(m => (
                    <small key={m}>{m}</small>
                  ))}
                  <Prog v={x.pr} />
                </div>
              ))
            ) : (
              <small>Nenhum projeto crítico agora.</small>
            )}
          </div>
        </div>
      </div>

      <div className="sec">
        <h2>Capacitações</h2>
      </div>
      <div className="card card-body mb-3">
        <div className="d-flex justify-content-between">
          <span>
            <b>
              {com.length} de {part.length}
            </b>{' '}
            membros ativos participaram de alguma capacitação
          </span>
          <b>{part.length ? Math.round((com.length / part.length) * 100) : 0}%</b>
        </div>
        <Prog v={part.length ? (com.length / part.length) * 100 : 0} cls="ok" />
      </div>
      <div className="row g-3 mb-3">
        <div className="col-lg-8">
          <Table cols={ccols} rows={com} />
        </div>
        <div className="col-lg-4">
          <div className="card card-body h-100">
            <h2>Não participaram de nenhuma</h2>
            {sem.length ? (
              <div className="d-flex flex-wrap gap-1">
                {sem.map(x => (
                  <span key={x.id} className={chip()}>
                    {x.nome}
                  </span>
                ))}
              </div>
            ) : (
              <small>Todos os membros ativos já participaram.</small>
            )}
          </div>
        </div>
      </div>
    </>
  )
}
