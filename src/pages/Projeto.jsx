import { useEffect, useState } from 'react'
import { useLocation, useParams, useSearchParams } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import { definirProjetoDaAjuda } from '../lib/ajudaContexto'
import { fm, hj } from '../lib/utils'
import Ic from '../components/Icon'
import TaskModal from '../components/TaskModal'
import KanbanEtapas from '../components/KanbanEtapas'
import Cronograma from '../components/Cronograma'
import RequisitosProjeto from '../components/RequisitosProjeto'
import { requisitos as servicoRequisitos } from '../services/requisitos'
import ColunasModal from '../components/ColunasModal'
import LixeiraProjeto from '../components/LixeiraProjeto'
import { adaptColuna } from '../lib/colunas'
import EquipeProjeto from '../components/EquipeProjeto'
import { Abas, Av, PageBar, Prog, Seg } from '../components/Ui'
import alerts from '../lib/alerts'
import useCarregar from '../lib/useCarregar'
import Esqueleto from '../components/Esqueleto'
import { projetos, rotuloPrioridade } from '../services/projetos'
import { acoesTarefa, criarDaJanela, faseDesatualizada, papelNasTarefas, quadroDesatualizado, tarefas } from '../services/tarefas'
import { rascunhoNovo } from '../lib/rascunhoTarefa'
import { PRAZOS, noPrazo } from '../lib/prazo'
import { gravarProjeto } from '../lib/gravarProjeto'
import { carregarProjeto } from '../lib/carregarProjeto'
import { guardarPreferencia, lerPreferencia } from '../lib/preferenciasTela'
import Table from '../components/Table'
import { EquipeDoCartao, camposProjeto, valoresProjeto } from './Projetos'
import { SeloTipo, StatusProjeto } from '../components/SeloProjeto'
import { ItensDoProjeto } from './Biblioteca'
import { TEXTO_EQUIPE_GERAL, erroDoFormularioProjeto } from '../lib/projetosInternos'
import { ListaClientes } from '../components/ClientesProjeto'
import { erroDosClientes } from '../lib/clientesProjeto'
import { ocupacao } from '../services/ocupacao'
import ChipOcupacao from '../components/ChipOcupacao'
import { contagemPorPessoa } from '../lib/ocupacao'

const ABAS = [
  ['tarefas', 'Tarefas'],
  ['geral', 'Visão geral'],
  ['equipe', 'Equipe'],
  ['biblioteca', 'Biblioteca'],
]

const dia = s => (s ? String(s).slice(0, 10) : '')

/**
 * Projeto aberto pela URL por quem só vê o cartão (sessão 27a): os mesmos campos da lista e o aviso de quem
 * vê os detalhes. Não é tela de erro e não tem abas.
 */
/** % do cartão (31b): número e barra. */
function ProgressoDoCartao({ v }) {
  return (
    <span className="d-block">
      {v ?? 0}%
      <Prog v={v ?? 0} />
    </span>
  )
}

function CartaoProjeto({ projeto, voltar }) {
  const dados = [
    ['Status', <StatusProjeto key="status" s={projeto.status} />],
    ['Tipo', <SeloTipo key="tipo" p={projeto} />],
    ...(projeto.tipo === 'interno' && projeto.area ? [['Área', projeto.area.nome]] : []),
    // O geral da área não tem líder próprio, como na ficha completa.
    ...(projeto.geralDaArea ? [] : [['Líder', projeto.lider?.nome || 'Sem líder']]),
    ...(projeto.classe ? [['Classe', projeto.classe]] : []),
    ['Equipe', <EquipeDoCartao key="equipe" membros={projeto.membros} />],
    ['Progresso', <ProgressoDoCartao key="progresso" v={projeto.progresso} />],
  ]
  return (
    <>
      <div className="cab d-flex flex-wrap align-items-center gap-2 mb-3">
        {voltar}
        <h1>{projeto.nome}</h1>
      </div>
      <div className="card card-body mb-3 pj-cartao">
        <div className="row g-3">
          {dados.map(([l, v]) => (
            <div className="col-6 col-lg-3" key={l}>
              <small className="d-block">{l}</small>
              <div className="fw-semibold">{v}</div>
            </div>
          ))}
        </div>
      </div>
      <p className="aviso-cartao" role="note">
        <Ic k="lock" />
        Para trabalhar neste projeto, peça à gestão para entrar na equipe.
      </p>
    </>
  )
}

/**
 * Projeto geral da área: a equipe vem dos períodos na área, sem editar aqui. A ocupação da semana é a
 * mesma da aba Equipe dos outros projetos (total da pessoa, que todo logado vê); se a chamada falhar, "—".
 */
function EquipeCalculada({ projeto }) {
  const { dados: ocupacoes } = useCarregar(() => ocupacao.todas().catch(() => null), [], { chave: 'ocupacao:todas' })
  const contagens = contagemPorPessoa(ocupacoes)
  const pessoas = projeto.participacoes.filter(x => !x.dataSaida).map(x => ({ ...x, id: x.codigo ?? x.usuario.codigo }))
  return (
    <>
      <p className="text-mu">{TEXTO_EQUIPE_GERAL}</p>
      <Table
        busca={false}
        rows={pessoas}
        vazio="Ninguém na área agora."
        cols={[
          { k: 'p', l: 'Pessoa', get: x => x.usuario.nome },
          {
            k: 'ocupacao',
            l: 'Abertas (semana)',
            get: x => contagens[x.usuario.codigo]?.abertas ?? -1,
            render: x => <ChipOcupacao contagem={contagens[x.usuario.codigo]} />,
          },
        ]}
      />
    </>
  )
}

/**
 * Página de um projeto (/projetos/:id), com as abas Tarefas (kanban ou cronograma), Visão geral, Equipe e Biblioteca.
 * Nas tarefas, gestão e líder organizam; quem está na equipe atual cria e conclui as suas (papelNasTarefas).
 */
export default function Projeto() {
  const { D, form, go, me, nav, pode, refresh } = useApp(),
    { id } = useParams(),
    pid = id
  const [busca] = useSearchParams()
  // `?visao=cronograma` (projeto recém-criado) abre direto no cronograma; `?visao=requisitos` (33b) nos requisitos.
  const [pt, setPt] = useState(() => (['cronograma', 'requisitos'].includes(busca.get('visao')) ? busca.get('visao') : 'kanban')),
    [tk, setTk] = useState(null),
    [criando, setCriando] = useState(null),
    [prazo, setPrazo] = useState(''),
    [editandoColunas, setEditandoColunas] = useState(false)
  // Voltando de um item da Biblioteca aberto pela aba do projeto: abre de novo na aba Biblioteca.
  const abaInicial = useLocation().state?.aba
  const [aba, setAba] = useState(abaInicial === 'biblioteca' ? 'biblioteca' : 'tarefas')
  // Quem não tem Biblioteca no menu (trainee) levaria 403 da API: a aba nem aparece (mesma regra do Perfil).
  const temBiblioteca = nav.some(([chave]) => chave === 'biblioteca')
  const abas = temBiblioteca ? ABAS : ABAS.filter(([k]) => k !== 'biblioteca')
  const gestor = pode('projetos.editar')
  const veClientes = pode('clientes.ver')
  // "Mostrar arquivadas" (32b): guardado na aba só para a pessoa logada.
  const [arquivadas, setArquivadasEstado] = useState(() => lerPreferencia(me, 'arquivadas:projeto', false))
  const setArquivadas = v => {
    setArquivadasEstado(v)
    guardarPreferencia(me, 'arquivadas:projeto', v)
  }
  // Projeto geral da área não tem cronograma (33a): sabido pela lista do app ou depois da primeira carga.
  const [geralVisto, setGeralVisto] = useState(null)
  const geralJa = geralVisto === pid || D.p.some(x => x.id == pid && x.geralDaArea)
  // O cronograma (33a) mostra também as arquivadas (concluídas há mais de 14 dias); no geral, nunca.
  const comArquivadas = arquivadas || (pt === 'cronograma' && !geralJa)
  const { dados, carregando, recarregar } = useCarregar(
    () => carregarProjeto(pid, gestor, { arquivadas: comArquivadas }),
    [pid, gestor, veClientes, comArquivadas],
    {
      // `clientes.ver` na chave (31b): ganhar a permissão não pode reaproveitar o projeto sem os contatos (salvar os apagaria).
      chave: `projeto:${pid}:${gestor}:${veClientes}:${comArquivadas ? 'arq' : ''}`,
    },
  )
  const geralCarregado = Boolean(dados?.projeto?.geralDaArea) && dados.projeto.codigo == pid
  // Ajuste durante a renderização (padrão do React): soube agora que é geral, guarda e sai do cronograma.
  if (geralCarregado && geralVisto !== pid) {
    setGeralVisto(pid)
    if (pt === 'cronograma' || pt === 'requisitos') setPt('kanban')
  }
  // Fases do cronograma (33a): vão para a janela da tarefa. Chave com a pessoa e o projeto (memória por aba).
  // Só quem abre o projeto completo lê as fases (cartão = 403). A chave inclui o estado para recarregar quando o projeto chegar.
  const projetoCompleto = Boolean(dados?.projeto && !dados.projeto.cartao)
  const { dados: fases, recarregar: recarregarFases } = useCarregar(
    () => (projetoCompleto ? projetos.listarFases(pid) : Promise.resolve([])),
    [pid, me, projetoCompleto],
    { chave: `fases:${me}:${pid}:${projetoCompleto ? 'completo' : 'sem'}` },
  )
  // Requisitos (33b): para a visão própria, a ficha da tarefa e o cronograma. O geral não tem.
  const comRequisitos = projetoCompleto && !dados?.projeto?.geralDaArea
  const { dados: requisitos, recarregar: recarregarRequisitos } = useCarregar(
    () => (comRequisitos ? servicoRequisitos.listar(pid) : Promise.resolve([])),
    [pid, me, comRequisitos],
    { chave: `requisitos:${me}:${pid}:${comRequisitos ? 'completo' : 'sem'}` },
  )
  // Ao abrir a aba (33d), relê: a memória mostra na hora e a contagem não fica velha depois do cronograma.
  useEffect(() => {
    if (pt === 'requisitos' && comRequisitos) recarregarRequisitos()
  }, [pt, comRequisitos, recarregarRequisitos])
  // Ajuda do Dash (29b): os tutoriais desta tela seguem o papel neste projeto.
  const organizaAqui =
    !!dados?.projeto &&
    !dados.projeto.cartao &&
    papelNasTarefas({ me, gestao: pode('tarefas.gerirTodas'), projeto: dados.projeto }).organiza
  useEffect(() => {
    definirProjetoDaAjuda({ organiza: organizaAqui })
    return () => definirProjetoDaAjuda(null)
  }, [organizaAqui])
  const voltar = (
    <button className="btn btn-g" onClick={() => go('projetos')}>
      <Ic k="back" />
      Voltar
    </button>
  )
  if (!dados)
    return (
      <>
        <PageBar title="Projeto" sub={carregando ? '' : 'Projeto não encontrado.'}>
          {voltar}
        </PageBar>
        {carregando && <Esqueleto />}
      </>
    )
  const { projeto, gente, areas, classes = [] } = dados
  const podeClientes = pode('clientes.ver')
  if (projeto.cartao) return <CartaoProjeto projeto={projeto} voltar={voltar} />
  // Depois de salvar: recarrega o projeto e os dados compartilhados (tarefas, avatares, painel).
  const aoSalvar = async () => {
    recarregarFases().catch(() => {})
    recarregarRequisitos().catch(() => {})
    await recarregar()
    refresh().catch(() => {})
  }
  const p = { id: projeto.codigo, nome: projeto.nome, membros: projeto.participacoes.filter(x => !x.dataSaida).map(x => x.usuario.codigo) }
  const ehGeral = Boolean(projeto.geralDaArea)
  // Projeto geral da área não tem cronograma (33a).
  const naCronograma = pt === 'cronograma' && !ehGeral
  const naRequisitos = pt === 'requisitos' && !ehGeral
  const papel = papelNasTarefas({ me, gestao: pode('tarefas.gerirTodas'), projeto })
  // `todas` vai para a janela da tarefa (dependências); quadro e cronograma mostram só as do filtro de prazo.
  const todas = dados.tarefas,
    h = hj(D),
    T = todas.filter(t => noPrazo(t, prazo, h))
  const colunas = projeto.colunas.map(adaptColuna)

  // Nova tarefa (botão ou "+" de uma coluna): janela da tarefa em modo criação, na coluna clicada.
  const add = colunaId => setCriando(rascunhoNovo({ projetoId: pid, organiza: papel.organiza, membros: p.membros, me, colunas, colunaId }))
  // Toda alteração de tarefa vai direto para a API; depois recarrega a tela e o painel.
  const salvarTarefa = async (chamada, ok) => {
    try {
      await chamada()
      if (ok) alerts.toastSuccess(ok)
      await aoSalvar()
    } catch (error) {
      // Coluna apagada ou quadro mudado por outra pessoa: mostra o aviso da API e recarrega o quadro.
      // Fase apagada por outra pessoa (FASE_INVALIDA): o aoSalvar recarrega também as fases do seletor.
      if (quadroDesatualizado(error) || faseDesatualizada(error)) await aoSalvar().catch(() => {})
      alerts.error('Não foi possível salvar', error.message)
      return false
    }
  }
  const acoes = acoesTarefa(salvarTarefa)

  // Grava as colunas e recarrega. A gravação que deu certo continua certa mesmo se a recarga falhar;
  // no 409 o erro devolvido é o do 409 (a janela recomeça do quadro recarregado).
  const gravarColunas = async corpo => {
    try {
      await projetos.gravarColunas(pid, corpo)
    } catch (e) {
      if (e.status === 409) await aoSalvar().catch(() => {})
      throw e
    }
    await aoSalvar().catch(() => {})
  }

  // Filtro de prazo (só na tela) acima do quadro e do cronograma; "Editar colunas" ao lado, no quadro.
  const barraTarefas = () => (
    <div className="fl d-flex flex-wrap gap-2 mb-2">
      {/* O cronograma mostra todas as tarefas (o nº é do cronograma inteiro): sem filtro de prazo nem arquivadas. */}
      {!naCronograma && (
        <select className="form-select w-auto" aria-label="Prazo" value={prazo} onChange={e => setPrazo(e.target.value)}>
          {PRAZOS.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      )}
      {!naCronograma && papel.organiza && (
        <button className="btn btn-g" onClick={() => setEditandoColunas(true)}>
          <Ic k="edit" />
          Editar colunas
        </button>
      )}
      {!naCronograma && (
        <label className="form-check m-0 align-self-center">
          <input type="checkbox" className="form-check-input" checked={arquivadas} onChange={e => setArquivadas(e.target.checked)} />
          <span className="form-check-label">Mostrar arquivadas</span>
        </label>
      )}
      <LixeiraProjeto codigoProjeto={pid} versao={todas.map(t => t.id).join(',')} aoRestaurar={aoSalvar} />
    </div>
  )

  const kanban = () => (
    <>
      <KanbanEtapas
        D={D}
        T={T}
        colunas={colunas}
        papelDe={() => papel}
        acoes={acoes}
        abrir={setTk}
        adicionar={papel.participa ? add : null}
      />
    </>
  )

  // Cronograma (33a): todas as tarefas fora da lixeira, inclusive arquivadas; sem o filtro de prazo.
  const gravarFases = async lista => {
    try {
      await projetos.gravarFases(
        pid,
        lista,
        (fases || []).map(f => f.codigo),
      )
    } catch (e) {
      // 409 CRONOGRAMA_MUDOU: recarrega antes de avisar, para a pessoa conferir o que mudou.
      if (e.status === 409) await aoSalvar().catch(() => {})
      throw e
    }
    await aoSalvar().catch(() => {})
  }
  const criarRapida = async ({ titulo, inicio, fim, faseId }) => {
    const rascunho = rascunhoNovo({ projetoId: pid, organiza: papel.organiza, membros: p.membros, me, colunas })
    try {
      await tarefas.criar(pid, { ...rascunho, titulo, inicio, fim, faseId })
      alerts.toastSuccess('Tarefa criada')
      await aoSalvar()
    } catch (error) {
      if (faseDesatualizada(error)) await aoSalvar().catch(() => {})
      alerts.error('Não foi possível criar a tarefa', error.message)
      return false
    }
  }
  const cronograma = () => (
    <Cronograma
      projeto={projeto}
      membros={p.membros}
      fases={fases}
      tarefas={todas}
      gente={D.u}
      papel={papel}
      abrir={setTk}
      gravarFases={gravarFases}
      criarRapida={criarRapida}
      requisitos={requisitos || []}
    />
  )

  const editarProjeto = () =>
    form(
      'Editar projeto',
      camposProjeto({ lista: gente, areas, classes, podeClientes, geral: ehGeral }),
      valoresProjeto(projeto, { podeClientes }),
      async v => {
        const aviso = erroDoFormularioProjeto(v) || (v.clientes ? erroDosClientes(v.clientes) : '')
        if (aviso) {
          alerts.error('Não foi possível salvar', aviso)
          return false
        }
        try {
          await gravarProjeto(v, projeto)
          alerts.toastSuccess('Projeto atualizado')
          await aoSalvar()
        } catch (error) {
          alerts.error('Não foi possível salvar', error.message)
          return false
        }
      },
      { largo: podeClientes },
    )

  // Pacote 8 (T12): campos em grupos, separados por linha fina, e "Editar projeto" no topo.
  const grupos = [
    [
      'Situação',
      [
        ['Status', <StatusProjeto key="status" s={projeto.status} />],
        ['Tipo', <SeloTipo key="tipo" p={projeto} />],
        ...(ehGeral ? [] : [['Classe', projeto.classe?.nome || '—']]),
        ['Prioridade', rotuloPrioridade(projeto.prioridade)],
        ['Referência', projeto.referencia || '—'],
      ],
    ],
    [
      'Prazo e pessoas',
      [
        ...(ehGeral ? [] : [['Período', fm(dia(projeto.dataInicio)) + ' a ' + fm(dia(projeto.dataFim))]]),
        ['Área', projeto.area?.nome || '—'],
        ...(ehGeral ? [] : [['Líder', projeto.lider?.nome || '—']]),
        ['Equipe', <Av key="equipe" D={D} ids={p.membros} />],
      ],
    ],
    ...(projeto.tipo === 'interno' ? [] : [['Clientes', [['Clientes', <ListaClientes key="clientes" clientes={projeto.clientes} />]]]]),
  ]
  const geral = () => (
    <div className="card card-body visao-geral">
      <div className="d-flex align-items-center justify-content-between gap-2">
        <h2 className="m-0">Visão geral</h2>
        {gestor && !ehGeral && (
          <button className="btn btn-g" onClick={editarProjeto}>
            <Ic k="edit" />
            Editar projeto
          </button>
        )}
      </div>
      {grupos.map(([titulo, campos]) => (
        <section className="vg-grupo" key={titulo}>
          <h3>{titulo}</h3>
          <div className={'row g-3' + (campos.length > 1 ? ' row-cols-1 row-cols-sm-2 row-cols-lg-5' : '')}>
            {campos.map(([l, v]) => (
              <div className="col" key={l}>
                <small className="d-block">{l}</small>
                <div className="fw-semibold">{v}</div>
              </div>
            ))}
          </div>
        </section>
      ))}
      <section className="vg-grupo">
        <h3>Descrição</h3>
        <p className="m-0" style={{ whiteSpace: 'pre-wrap' }}>
          {projeto.descricao}
        </p>
      </section>
      {projeto.objetivo && (
        <section className="vg-grupo">
          <h3>Objetivo</h3>
          <p className="m-0" style={{ whiteSpace: 'pre-wrap' }}>
            {projeto.objetivo}
          </p>
        </section>
      )}
    </div>
  )

  return (
    <>
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <div className="cab d-flex align-items-center gap-2">
          {voltar}
          <h1>{projeto.nome}</h1>
          {/* Um filho só depois do título: o CSS do celular (.cab) conta com isso. */}
          <span className="d-flex flex-wrap align-items-center gap-2">
            <StatusProjeto s={projeto.status} />
            <SeloTipo p={projeto} />
          </span>
        </div>
        {aba == 'tarefas' && papel.participa && (
          // Um laranja por tela (T1): na aba Requisitos a ação principal é "Novo requisito".
          <button className={'btn ' + (naRequisitos ? 'btn-g' : 'btn-primary')} data-ajuda="nova-tarefa" onClick={() => add()}>
            <Ic k="plus" />
            Nova tarefa
          </button>
        )}
      </div>
      <Abas items={abas} value={aba} onChange={setAba} rotulo="Seções do projeto" data-ajuda="abas-projeto" />
      {/* Kanban, Cronograma e Requisitos são visões da aba Tarefas; o projeto geral só tem o quadro. */}
      {aba == 'tarefas' && !ehGeral && (
        <div className="mb-3" data-ajuda="modos-projeto">
          <Seg
            junto
            rotulo="Visão das tarefas"
            items={[
              ['kanban', 'Kanban'],
              ['cronograma', 'Cronograma'],
              ['requisitos', 'Requisitos'],
            ]}
            value={naCronograma ? 'cronograma' : naRequisitos ? 'requisitos' : 'kanban'}
            onChange={setPt}
          />
        </div>
      )}
      {aba == 'tarefas' && !naRequisitos && barraTarefas()}
      {aba == 'tarefas' && naRequisitos && (
        <RequisitosProjeto
          pid={pid}
          projeto={projeto}
          lista={comRequisitos ? requisitos : []}
          tarefas={todas}
          organiza={papel.organiza}
          recarregar={() => recarregarRequisitos()}
        />
      )}
      {aba == 'tarefas' && !naRequisitos && (naCronograma ? cronograma() : kanban())}
      {aba == 'geral' && geral()}
      {aba == 'biblioteca' && temBiblioteca && <ItensDoProjeto projeto={projeto} />}
      {aba == 'equipe' && ehGeral && <EquipeCalculada projeto={projeto} />}
      {aba == 'equipe' && !ehGeral && <EquipeProjeto projeto={projeto} gente={gente} gestor={gestor} aoSalvar={aoSalvar} />}
      {editandoColunas && (
        <ColunasModal colunas={colunas} tarefas={todas} aoSalvar={gravarColunas} aoFechar={() => setEditandoColunas(false)} />
      )}
      {criando && (
        <TaskModal
          D={D}
          modo="criar"
          papel={papel}
          me={me}
          t={criando}
          colunas={colunas}
          fases={fases}
          requisitos={ehGeral ? null : requisitos || []}
          p={p}
          T={todas}
          criar={(rascunho, arquivos) => criarDaJanela(rascunho, arquivos, { aoCriar: aoSalvar, abrir: setTk })}
          close={() => setCriando(null)}
        />
      )}
      {tk && todas.find(x => x.id == tk) && (
        <TaskModal
          D={D}
          papel={papel}
          me={me}
          salvar={(antes, depois) => acoes.salvar(antes, depois, 'Tarefa salva')}
          t={todas.find(x => x.id == tk)}
          colunas={colunas}
          mover={acoes.mover}
          fases={fases}
          requisitos={ehGeral ? null : requisitos || []}
          p={p}
          T={todas}
          close={() => setTk(null)}
          del={acoes.del}
          tog={acoes.tog}
          acoes={acoes}
          recarregar={aoSalvar}
        />
      )}
    </>
  )
}
