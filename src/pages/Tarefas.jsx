import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import { DAY, ST, fm, hj, iso, nm } from '../lib/utils'
import Situacao from '../components/Situacao'
import { consumir } from '../lib/atalho'
import { casaBusca, filtrando, filtroPadrao, guardarFiltros, lerFiltros } from '../lib/filtrosTarefas'
import { PRAZOS, noPrazo } from '../lib/prazo'
import Ic from '../components/Icon'
import Table from '../components/Table'
import TaskModal from '../components/TaskModal'
import KanbanTarefas, { semanas } from '../components/KanbanTarefas'
import { PageBar, Seg } from '../components/Ui'
import alerts from '../lib/alerts'
import useCarregar from '../lib/useCarregar'
import Esqueleto from '../components/Esqueleto'
import { adaptTask } from '../lib/apiMappers'
import { adaptColuna } from '../lib/colunas'
import SeloEtapa from '../components/SeloEtapa'
import { STATUS_ATIVOS, projetos } from '../services/projetos'
import { gruposDeProjetos } from '../lib/projetosInternos'
import { rascunhoNovo } from '../lib/rascunhoTarefa'
import { acoesTarefa, criarDaJanela, origemTarefa, papelNaTarefa, quadroDesatualizado, tarefas } from '../services/tarefas'

const VISOES = [
  ['kanban', 'Kanban'],
  ['lista', 'Lista'],
]
const equipeAtual = projeto => (projeto?.participacoes || []).filter(x => !x.dataSaida).map(x => x.usuario.codigo)

/** Filtro de "origem" do painel → parâmetros do GET /tarefas. */
export function filtroApi({ pessoa, origem, status, arquivadas }) {
  const f = { status }
  // Sessão 32b: concluídas há mais de 14 dias só com "Mostrar arquivadas" (e no link de fora, `?tarefa=`).
  if (arquivadas) f.arquivadas = 'incluir'
  if (pessoa) f.codigoResponsavel = pessoa
  if (origem?.startsWith('proj:')) f.codigoProjeto = origem.slice(5)
  return f
}

/**
 * Chave e busca do painel. A tela e o menu (src/lib/antecipar.js) usam as mesmas, para o dado
 * buscado antes do clique ser o que a tela mostra. Sem `filtro`, vale o padrão com que a tela
 * abre ("Minhas tarefas", sem origem nem situação). `contexto` = { me } do useApp().
 */
export function dadosDaTela({ me }, filtro = { pessoa: me, origem: '', status: '', arquivadas: false }) {
  return {
    chave: `tarefas:${filtro.pessoa}:${filtro.origem}:${filtro.status}:${filtro.arquivadas ? 'arq' : ''}:${me}`,
    carregar: async () => {
      const [lista, todos] = await Promise.all([tarefas.listar(filtroApi(filtro)), projetos.listar()])
      // Cartão (projeto de que a pessoa não vê os detalhes) não tem tarefas: fica fora das opções e dos filtros.
      return { tarefas: lista.map(adaptTask), projetos: todos.filter(p => !p.cartao) }
    },
  }
}

/**
 * Painel global de Tarefas (sessão 8c): tarefas de todos os projetos num lugar só.
 * Padrão "Minhas tarefas"; a gestão filtra por pessoa, projeto e situação.
 */
export default function Tarefas() {
  const { D, me, pode, refresh } = useApp()
  const gestao = pode('tarefas.gerirTodas')
  // Padrão ← filtros guardados na aba ← atalho de outra tela (o atalho vence).
  const [filtro, setFiltro] = useState(() => ({
    ...filtroPadrao(me),
    ...lerFiltros(me)?.filtro,
    ...consumir('tarefas'),
  }))
  const [visao, setVisao] = useState(() => lerFiltros(me)?.visao || 'kanban'),
    [tk, setTk] = useState(null),
    [criando, setCriando] = useState(null)
  const set = (k, v) => setFiltro(f => ({ ...f, [k]: v }))
  useEffect(() => guardarFiltros(me, { filtro, visao }), [me, filtro, visao])

  const tela = dadosDaTela({ me }, filtro)
  const { dados, carregando, recarregar } = useCarregar(
    tela.carregar,
    [filtro.pessoa, filtro.origem, filtro.status, filtro.arquivadas, me],
    {
      chave: tela.chave,
    },
  )

  // Endereço `?tarefa=<código>` (vem dos avisos): abre a tarefa e limpa o parâmetro.
  // Achada na lista (mesmo da memória), abre na hora; "não encontrada" só sai depois de uma lista buscada
  // com o parâmetro já na tela (a memória pode ser velha: tarefa recém-atribuída ainda não está nela).
  const [busca, setBusca] = useSearchParams()
  const alvo = busca.get('tarefa'),
    projetoAlvo = busca.get('projeto')
  const [conferido, setConferido] = useState(null)
  // A busca usa o filtro do aviso, não o que ficou salvo na aba: "Minhas tarefas" ou, com `&projeto=`
  // ("Tarefa para aprovar", 32a: tarefa de outra pessoa), tudo o que a pessoa vê daquele projeto.
  // Com as arquivadas (32b): o link de uma tarefa concluída há mais de 14 dias também abre.
  const filtroDoAviso = projetoAlvo
    ? { pessoa: '', origem: 'proj:' + projetoAlvo, status: '', arquivadas: true, busca: '' }
    : { pessoa: me, origem: '', status: '', arquivadas: true, busca: '' }
  const chavePadrao = dadosDaTela({ me }, filtroDoAviso).chave
  useEffect(() => {
    if (!alvo) return
    if (tela.chave !== chavePadrao) {
      // Reação ao endereço (sistema externo): o filtro precisa mudar aqui.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setFiltro(f => ({ ...f, ...filtroDoAviso }))
      return
    }
    let vivo = true
    recarregar()
      .catch(() => {})
      .then(() => vivo && setConferido(alvo))
    return () => {
      vivo = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [alvo, tela.chave])
  useEffect(() => {
    if (!alvo || !dados) return
    const achou = (dados.tarefas || []).some(x => x.id == alvo)
    if (!achou && conferido !== alvo) return
    // Abrir a tarefa é reação ao endereço (sistema externo): o estado precisa mudar aqui.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (achou) setTk(alvo)
    else alerts.toastWarning('Tarefa não encontrada.')
    setBusca(
      b => {
        const n = new URLSearchParams(b)
        n.delete('tarefa')
        n.delete('projeto')
        return n
      },
      { replace: true },
    )
  }, [alvo, dados, conferido, setBusca])

  const porCodigo = useMemo(() => new Map((dados?.projetos || []).map(p => [p.codigo, p])), [dados])
  // Prazo e busca (pacote 7) filtram aqui; pessoa, projeto, situação e arquivadas vão para a API.
  const T = (dados?.tarefas || []).filter(t => noPrazo(t, filtro.prazo, hj(D)) && casaBusca(t, filtro.busca))
  const papelDe = t => papelNaTarefa({ me, gestao, projeto: porCodigo.get(t.projetoId) })

  const salvarTarefa = async (chamada, ok) => {
    try {
      await chamada()
      if (ok) alerts.toastSuccess(ok)
      await recarregar()
      refresh().catch(() => {})
    } catch (error) {
      // Coluna apagada ou quadro mudado por outra pessoa: mostra o aviso da API e recarrega a lista.
      if (quadroDesatualizado(error)) await recarregar().catch(() => {})
      alerts.error('Não foi possível salvar', error.message)
      return false
    }
  }
  const acoes = acoesTarefa(salvarTarefa)

  // Onde a pessoa pode criar: gestão em qualquer projeto ativo; os demais onde participam (equipe atual ou liderança da área).
  const ativos = (dados?.projetos || []).filter(p => STATUS_ATIVOS.includes(p.status))
  const meus = gestao ? ativos : ativos.filter(p => papelNaTarefa({ me, gestao, projeto: p }).participa)
  const gruposCriar = gruposDeProjetos(meus).map(g => ({ rotulo: g.rotulo, opcoes: g.projetos.map(p => [p.codigo, p.nome]) }))
  const codigosCriar = gruposCriar.flatMap(g => g.opcoes.map(([codigo]) => codigo))
  // Equipe, papel e etapas do projeto escolhido na janela de criação.
  const projetoDe = codigo => {
    const projeto = porCodigo.get(codigo)
    return {
      p: projeto ? { id: projeto.codigo, nome: projeto.nome, membros: equipeAtual(projeto) } : null,
      papel: papelNaTarefa({ me, gestao, projeto }),
      colunas: projeto?.colunas?.map(adaptColuna),
    }
  }

  // Nova tarefa: projeto do filtro (se a pessoa cria nele) ou o primeiro; `i` = semana clicada no quadro (padrão das datas).
  const { m } = semanas(D)
  const nova = i => {
    const codigo = codigosCriar.find(c => 'proj:' + c === filtro.origem) || codigosCriar[0]
    const { p, papel, colunas } = projetoDe(codigo)
    setCriando(
      rascunhoNovo({
        projetoId: codigo,
        organiza: papel.organiza,
        membros: p?.membros,
        me,
        colunas,
        responsaveis: filtro.pessoa && filtro.pessoa !== me && gestao ? [filtro.pessoa] : [],
        ...(typeof i == 'number' && i < 3 ? { inicio: D.c.hoje, fim: iso(m + (7 * i + 4) * DAY) } : {}),
      }),
    )
  }
  const podeCriar = codigosCriar.length > 0

  const pessoas = [
    ['', 'Pessoa: todas'],
    [me, 'Minhas tarefas'],
    ...D.u.filter(u => u.id !== me && u.ativo !== false).map(u => [u.id, u.nome]),
  ]
  const gruposOrigem = gruposDeProjetos(dados?.projetos || []).map(g => ({
    rotulo: g.rotulo,
    opcoes: g.projetos.map(p => ['proj:' + p.codigo, p.nome]),
  }))
  const sel = (rotulo, k, opcoes, grupos) => (
    <select
      className="form-select w-auto"
      style={{ maxWidth: 260 }}
      aria-label={rotulo}
      value={filtro[k]}
      onChange={e => set(k, e.target.value)}
    >
      {opcoes.map(([v, l]) => (
        <option key={v} value={v}>
          {l}
        </option>
      ))}
      {(grupos || []).map(g => (
        <optgroup key={g.rotulo} label={g.rotulo}>
          {g.opcoes.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </optgroup>
      ))}
    </select>
  )

  const colunas = [
    {
      k: 'titulo',
      l: 'Tarefa',
      render: t => (
        <button type="button" className="btn-nome" onClick={() => setTk(t.id)}>
          {t.titulo}
        </button>
      ),
    },
    { k: 'origem', l: 'Projeto', get: origemTarefa },
    { k: 'resp', l: 'Responsáveis', get: t => nm(D, t.responsaveis) },
    { k: 'fim', l: 'Prazo', render: t => fm(t.fim) },
    {
      k: 'etapa',
      l: 'Etapa',
      get: t => t.coluna?.nome || '',
      render: t => <SeloEtapa coluna={t.coluna} />,
    },
    { k: 'situacao', l: 'Situação', get: t => ST[t.status], render: t => <Situacao s={t.status}>{ST[t.status]}</Situacao> },
  ]

  const aberta = tk && (dados?.tarefas || []).find(x => x.id == tk)
  const projetoAberto = aberta ? porCodigo.get(aberta.projetoId) : null
  return (
    <>
      {/* Sem "N tarefas" abaixo do título (pacote 7): o rodapé da lista já conta. */}
      <PageBar title="Tarefas">
        <div data-ajuda="visoes-tarefas">
          <Seg junto rotulo="Visão" items={VISOES} value={visao} onChange={setVisao} />
        </div>
        {podeCriar && (
          <button className="btn btn-primary" data-ajuda="nova-tarefa" onClick={() => nova()}>
            <Ic k="plus" />
            Nova tarefa
          </button>
        )}
      </PageBar>
      <div className="fl d-flex flex-wrap gap-2 mb-3" data-ajuda="filtros-tarefas">
        <input
          type="search"
          className="form-control w-auto flex-grow-1"
          style={{ maxWidth: 260 }}
          placeholder="Buscar tarefa"
          aria-label="Buscar tarefa"
          value={filtro.busca || ''}
          onChange={e => set('busca', e.target.value)}
        />
        {gestao ? (
          sel('Pessoa', 'pessoa', pessoas)
        ) : (
          <Seg
            junto
            rotulo="De quem"
            items={[
              [me, 'Minhas tarefas'],
              ['', 'Tudo o que vejo'],
            ]}
            value={filtro.pessoa}
            onChange={v => set('pessoa', v)}
          />
        )}
        {sel('Projeto', 'origem', [['', 'Projeto: todos']], gruposOrigem)}
        {sel('Situação', 'status', [['', 'Situação: todas'], ...Object.entries(ST)])}
        {sel('Prazo', 'prazo', PRAZOS)}
        <label className="form-check m-0 align-self-center">
          <input
            type="checkbox"
            className="form-check-input"
            checked={Boolean(filtro.arquivadas)}
            onChange={e => set('arquivadas', e.target.checked)}
          />
          <span className="form-check-label">Mostrar arquivadas</span>
        </label>
      </div>
      {/* Um aviso de vazio só (pacote 7): a lista não desenha a tabela vazia por baixo. */}
      {!carregando && !T.length && (
        <div className="card card-body mb-3 vazio-filtros">
          {filtrando(filtro, me) ? (
            <>
              <span>Nenhuma tarefa com esses filtros.</span>
              <button
                type="button"
                className="btn btn-g btn-sm"
                onClick={() => setFiltro(f => ({ ...filtroPadrao(me), arquivadas: f.arquivadas }))}
              >
                Limpar filtros
              </button>
            </>
          ) : (
            <span>
              {'Você não tem tarefas.' +
                (podeCriar ? ' Use “Nova tarefa” para criar uma.' : ' Quando alguém atribuir uma a você, ela aparece aqui.')}
            </span>
          )}
        </div>
      )}
      {carregando && !dados ? (
        <Esqueleto />
      ) : visao == 'kanban' ? (
        <KanbanTarefas D={D} T={T} papelDe={papelDe} acoes={acoes} abrir={setTk} adicionar={podeCriar ? nova : null} origem />
      ) : T.length ? (
        <div className="card card-body">
          <Table cols={colunas} rows={T} busca={false} itens={['tarefa', 'tarefas']} porPagina={20} />
        </div>
      ) : null}
      {criando && (
        <TaskModal
          D={D}
          modo="criar"
          me={me}
          t={criando}
          T={T}
          projetos={gruposCriar}
          projetoDe={projetoDe}
          criar={(rascunho, arquivos) =>
            criarDaJanela(rascunho, arquivos, {
              aoCriar: async () => {
                await recarregar()
                refresh().catch(() => {})
              },
              // A tarefa criada pode estar fora dos filtros: limpa para a janela achá-la.
              abrir: codigo => {
                setFiltro(f => ({ ...f, pessoa: '', origem: '', status: '', prazo: '', busca: '' }))
                setTk(codigo)
              },
            })
          }
          close={() => setCriando(null)}
        />
      )}
      {aberta && (
        <TaskModal
          D={D}
          papel={papelDe(aberta)}
          me={me}
          t={aberta}
          T={T}
          colunas={projetoAberto?.colunas?.map(adaptColuna)}
          mover={acoes.mover}
          p={projetoAberto ? { id: projetoAberto.codigo, nome: projetoAberto.nome, membros: equipeAtual(projetoAberto) } : null}
          salvar={(antes, depois) => acoes.salvar(antes, depois, 'Tarefa salva')}
          close={() => setTk(null)}
          del={acoes.del}
          tog={acoes.tog}
          acoes={acoes}
          recarregar={async () => {
            await recarregar()
            refresh().catch(() => {})
          }}
        />
      )}
    </>
  )
}
