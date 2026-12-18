import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import { fm, prog } from '../lib/utils'
import Ic from '../components/Icon'
import ActionMenu from '../components/ActionMenu'
import Table from '../components/Table'
import { Av, PageBar, Prog, Seg } from '../components/Ui'
import { Alocacao, Campinho } from '../components/VisoesGestao'
import Avatar from '../components/Avatar'
import alerts from '../lib/alerts'
import useCarregar from '../lib/useCarregar'
import Esqueleto from '../components/Esqueleto'
import { SeloTipo, StatusProjeto } from '../components/SeloProjeto'
import { gravarProjeto } from '../lib/gravarProjeto'
import { consumir } from '../lib/atalho'
import {
  FILTRO_TIPO,
  TIPOS_PROJETO,
  areasDosProjetos,
  buscarProjetos,
  classesDosProjetos,
  comArea,
  erroDoFormularioProjeto,
  filtrarProjetos,
  pessoasNoProjeto,
  separarGerais,
} from '../lib/projetosInternos'
import { GRUPOS_PROJETO } from '../lib/indicadores'
import { CamposClientes } from '../components/ClientesProjeto'
import { clientesParaFormulario, erroDosClientes, nomesDosClientesNoCartao } from '../lib/clientesProjeto'
import { configuracoes, pessoas } from '../services/pessoas'
import { PRIORIDADE_PROJETO, STATUS_PROJETO, projetos, rotuloStatusProjeto } from '../services/projetos'

const dia = s => (s ? String(s).slice(0, 10) : '')
const membrosAtivos = p => (p.participacoes || []).filter(x => !x.dataSaida).map(x => x.usuario.codigo)

/** Campos do formulário do projeto, usados aqui e na Visão geral do projeto. */
export function camposProjeto({ lista, areas, novo, classes = [], podeClientes = false, geral = false }) {
  const opcoes = (itens, ok) => [['', '—'], ...itens.filter(ok).map(i => [i.codigo, i.nome])]
  // Em grupos (pacote 3 da revisão visual): Projeto, Prazo, Equipe e Clientes.
  return [
    { grupo: 'Projeto' },
    { k: 'nome', l: 'Nome' },
    { k: 'tipo', l: 'Tipo', o: TIPOS_PROJETO },
    { k: 'referencia', l: 'Referência', opt: true, h: 'Ex.: PRJ-2026-01.' },
    // Classe (31b): obrigatória no projeto novo; no antigo sem classe, a edição segue sem exigir.
    {
      k: 'codigoClasse',
      l: 'Classe',
      o: [['', '—'], ...classes.map(c => [c.codigo, c.nome])],
      opt: !novo,
      s: () => !geral,
    },
    {
      k: 'codigoArea',
      l: 'Área',
      o: opcoes(areas, a => a.ativa),
      opt: !novo,
    },
    { k: 'prioridade', l: 'Prioridade', o: PRIORIDADE_PROJETO },
    { k: 'status', l: 'Status', o: STATUS_PROJETO, s: () => !novo },
    { k: 'descricao', l: 'Descrição', t: 'textarea' },
    { k: 'objetivo', l: 'Objetivo', t: 'textarea', opt: true },
    { grupo: 'Prazo' },
    { k: 'dataInicio', l: 'Início', t: 'date' },
    { k: 'dataFim', l: 'Fim', t: 'date' },
    { grupo: 'Equipe', s: () => novo },
    // Líder na criação (sessão 27b): pessoa da EJ, menos trainee; entra na equipe junto. Depois, troca pela Equipe.
    {
      k: 'codigoLider',
      l: 'Líder',
      o: opcoes(lista, u => u.naEj && u.status !== 'trainee'),
      s: () => novo,
      h: 'Entra na equipe junto.',
    },
    {
      k: 'codigosMembros',
      l: 'Equipe inicial',
      c: (lista || []).filter(u => u.naEj).map(u => ({ id: u.codigo, nome: u.nome })),
      s: () => novo,
      opt: true,
      h: 'Se a área não for a do seu cargo, coloque-se na equipe.',
    },
    // Clientes (31b): só quem tem clientes.ver edita (telefone e e-mail são da diretoria).
    { grupo: 'Clientes', s: v => podeClientes && v.tipo !== 'interno' },
    {
      k: 'clientes',
      l: 'Clientes',
      opt: true,
      s: v => podeClientes && v.tipo !== 'interno',
      campo: (v, set) => <CamposClientes titulo={false} valor={v.clientes} aoMudar={x => set('clientes', x)} />,
    },
  ]
}

export function valoresProjeto(p, { podeClientes = false } = {}) {
  if (!p)
    return {
      tipo: 'cliente',
      prioridade: 'media',
      codigoLider: '',
      codigoArea: '',
      codigoClasse: '',
      ...(podeClientes ? { clientes: [] } : {}),
    }
  return {
    nome: p.nome,
    tipo: p.tipo || 'cliente',
    referencia: p.referencia || '',
    codigoClasse: p.classe?.codigo || '',
    // Só quem tem clientes.ver manda a lista (a API recusa dos demais).
    ...(podeClientes ? { clientes: clientesParaFormulario(p.clientes) } : {}),
    descricao: p.descricao,
    objetivo: p.objetivo || '',
    dataInicio: dia(p.dataInicio),
    dataFim: dia(p.dataFim),
    status: p.status,
    prioridade: p.prioridade || 'media',
    codigoArea: p.area?.codigo || '',
  }
}

/**
 * Chave e busca da lista de projetos. A tela e o menu (src/lib/antecipar.js) usam as mesmas,
 * para o dado buscado antes do clique ser o que a tela mostra. `contexto` = { me, mb, pode } do useApp().
 */
export function dadosDaTela({ pode }) {
  // Pessoas e áreas: para o formulário (projetos.editar) e para Alocação/Campinho (gestao.visoes, sessão 31a).
  const gestor = pode('projetos.editar') || pode('gestao.visoes')
  return {
    // Todos veem todos os projetos (sessão 27a): os de fora vêm como cartão. Filtrar pela pessoa esconderia os cartões.
    // `clientes.ver` na chave (31b), pelo mesmo motivo da ficha do projeto.
    chave: `projetos:todos:${gestor}:${pode('clientes.ver')}`,
    carregar: async () => {
      const [lista, gente, areas, classes] = await Promise.all([
        projetos.listar(),
        gestor ? pessoas.listar() : [],
        gestor ? configuracoes.areas() : [],
        gestor ? configuracoes.classes() : [],
      ])
      return { lista, gente, areas, classes }
    },
  }
}

/** Equipe atual no cartão (sessão 27b): foto ou iniciais, nome no title e no leitor de tela. */
export function EquipeDoCartao({ membros }) {
  if (!membros?.length) return <span className="text-mu">Sem equipe</span>
  return (
    <span className="d-inline-flex flex-wrap gap-1">
      {membros.map(m => (
        <Avatar key={m.codigo} pessoa={m} title={m.nome} aria-label={m.nome} role="img" />
      ))}
    </span>
  )
}

/**
 * Projeto que a pessoa vê só pelo cartão (sessão 27a): nome, tipo, área do interno, status e líder.
 * Sem clique e sem datas; desde a 31b, com a classe e o % de progresso.
 */
function CartaoNaLista({ p }) {
  return (
    <div className="card card-body h-100 pj-cartao" aria-label={'Projeto ' + p.nome + ' (só o cartão)'}>
      <span className="d-flex flex-wrap align-items-center gap-2">
        <StatusProjeto s={p.status} />
        <SeloTipo p={p} />
      </span>
      <h2 className="mt-3">{p.nome}</h2>
      <dl className="pj-cartao-dados">
        {p.tipo === 'interno' && p.areaNome && (
          <>
            <dt>Área</dt>
            <dd>{p.areaNome}</dd>
          </>
        )}
        {p.classe && (
          <>
            <dt>Classe</dt>
            <dd>{p.classe}</dd>
          </>
        )}
        {/* O geral da área não tem líder próprio (quem lidera é o líder da área), como na ficha completa. */}
        {!p.geralDaArea && (
          <>
            <dt>Líder</dt>
            <dd>{p.lider?.nome || 'Sem líder'}</dd>
          </>
        )}
        <dt>Equipe</dt>
        <dd>
          <EquipeDoCartao membros={p.membros} />
        </dd>
      </dl>
      <div className="mt-auto pt-2">
        <div className="d-flex justify-content-between small mb-1">
          <span>Progresso</span>
          <span className="fw-semibold">{p.progresso ?? 0}%</span>
        </div>
        <Prog v={p.progresso ?? 0} />
      </div>
    </div>
  )
}

/**
 * Gerais das áreas (pacote 7 da revisão visual): fora da grade de cartões, numa lista curta com nome, pessoas e desde quando.
 * O geral que a pessoa vê só como cartão não abre (sem botão), como o cartão da grade.
 */
function GeraisDasAreas({ gerais, abrir, periodo }) {
  return (
    <section className="pj-gerais" aria-labelledby="pj-gerais-t">
      <h2 id="pj-gerais-t">Gerais das áreas</h2>
      <ul>
        {gerais.map(p => {
          const n = pessoasNoProjeto(p)
          return (
            <li
              key={p.codigo}
              className={'pj-geral' + (p.cartao ? ' pj-geral-cartao' : '')}
              onClick={p.cartao ? undefined : () => abrir(p)}
              aria-label={p.cartao ? 'Projeto ' + p.nome + ' (só o cartão)' : undefined}
            >
              <h3>
                {p.cartao ? (
                  p.nome
                ) : (
                  <button type="button" className="abre">
                    {p.nome}
                  </button>
                )}
              </h3>
              <span className="pj-geral-n">
                {n} {n === 1 ? 'pessoa' : 'pessoas'}
              </span>
              <span className="pj-geral-d">{periodo(p)}</span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/** RF-020 e RF-021: lista de projetos. Equipe e tarefas ficam dentro de cada projeto. */
export default function Projetos() {
  const { D, form, go, pode, refresh } = useApp()
  const [pv, setPv] = useState('grid'),
    [grupo, setGrupo] = useState(() => consumir('projetos') || 'ativos'),
    [tipo, setTipo] = useState(''),
    [areaId, setAreaId] = useState(''),
    [classe, setClasse] = useState(''),
    [q, setQ] = useState('')
  const gestor = pode('projetos.editar')
  const visoes = pode('gestao.visoes')
  // `?visao=alocacao` (vem da seção "Equipe" do sininho, 32c): abre a Alocação, só para quem tem as visões da gestão.
  const [busca, setBusca] = useSearchParams()
  const visaoPedida = busca.get('visao')
  useEffect(() => {
    if (!visaoPedida) return
    // Reação ao endereço (sistema externo): a visão precisa mudar aqui.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (visaoPedida === 'alocacao' && visoes) setPv('alocacao')
    setBusca(
      b => {
        const n = new URLSearchParams(b)
        n.delete('visao')
        return n
      },
      { replace: true },
    )
  }, [visaoPedida, visoes, setBusca])
  const tela = dadosDaTela({ pode })
  const { dados, carregando, recarregar } = useCarregar(tela.carregar, [tela.chave], { chave: tela.chave })

  if (!dados)
    return (
      <>
        <PageBar title="Projetos" sub={carregando ? '' : 'Não foi possível carregar.'} />
        {carregando && <Esqueleto />}
      </>
    )
  const { gente, areas, classes = [] } = dados
  const podeClientes = pode('clientes.ver')
  const lista = dados.lista.map(comArea)

  const executar = async (acao, sucesso) => {
    try {
      const r = await acao()
      alerts.toastSuccess(sucesso)
      await recarregar()
      refresh().catch(() => {})
      return r
    } catch (error) {
      alerts.error('Não foi possível salvar', error.message)
      return false
    }
  }

  const editar = p =>
    form(
      p ? 'Editar projeto' : 'Novo projeto',
      camposProjeto({ lista: gente, areas, classes, novo: !p, podeClientes, geral: p?.geralDaArea }),
      valoresProjeto(p, { podeClientes }),
      async v => {
        const aviso = erroDoFormularioProjeto(v) || (v.clientes ? erroDosClientes(v.clientes) : '')
        if (aviso) {
          alerts.error('Não foi possível salvar', aviso)
          return false
        }
        const dados = v
        const r = await executar(() => gravarProjeto(dados, p), p ? 'Projeto atualizado' : 'Projeto criado')
        // Projeto novo abre já no cronograma (33a), para lançar fases e tarefas.
        if (r && !p) go('projeto', `${r.codigo}?visao=cronograma`)
        return r === false ? false : undefined
      },
      { largo: podeClientes },
    )
  const mudarStatus = p =>
    form('Mudar status', [{ k: 'status', l: 'Status', o: STATUS_PROJETO }], { status: p.status }, v =>
      executar(() => projetos.alterarStatus(p.codigo, v.status), 'Status atualizado').then(r => (r === false ? false : undefined)),
    )
  const excluir = async p => {
    const ok = await alerts.confirm({
      title: 'Excluir projeto?',
      text: 'Remove o projeto e as tarefas. Para guardar o histórico, use Arquivado.',
      confirmText: 'Excluir projeto',
      danger: true,
    })
    if (ok) await executar(() => projetos.excluir(p.codigo), 'Projeto excluído')
  }

  const Ac = ({ p }) =>
    p.cartao ? null : (
      <ActionMenu
        items={[
          ['open', 'Abrir', () => go('projeto', p.codigo)],
          ...(gestor && !p.geralDaArea
            ? [
                ['edit', 'Editar', () => editar(p)],
                ['check', 'Mudar status', () => mudarStatus(p)],
              ]
            : []),
          ...(pode('projetos.excluir') && !p.geralDaArea ? [['trash', 'Excluir', () => excluir(p), 1]] : []),
        ]}
      />
    )
  const pg = p => prog(D, { id: p.codigo, tarefas: p.tarefas })
  // O geral da área não tem fim (a data de 31/12/2099 é só técnica): mostra só o início.
  const periodo = p => (p.geralDaArea ? 'Desde ' + fm(dia(p.dataInicio)) : fm(dia(p.dataInicio)) + ' a ' + fm(dia(p.dataFim)))
  // Cartão (projeto de outra equipe): sem período e progresso, que a API nem manda; equipe atual com nome e foto (27b).
  const cols = [
    {
      k: 'nome',
      l: 'Projeto',
      render: p => (
        <>
          {p.nome} <SeloTipo p={p} />
          {p.tipo === 'interno' && p.areaNome && <small className="d-block text-mu">{p.areaNome}</small>}
        </>
      ),
    },
    { k: 'st', l: 'Status', filter: 1, get: p => rotuloStatusProjeto(p.status), render: p => <StatusProjeto s={p.status} /> },
    { k: 'lider', l: 'Líder', filter: 1, get: p => p.lider?.nome || '—' },
    { k: 'fim', l: 'Período', get: p => (p.cartao ? '' : dia(p.dataFim)), render: p => (p.cartao ? '—' : periodo(p)) },
    { k: 'pr', l: 'Progresso', get: p => (p.cartao ? -1 : pg(p)), render: p => (p.cartao ? '—' : pg(p) + '%') },
    { l: 'Equipe', render: p => (p.cartao ? <EquipeDoCartao membros={p.membros} /> : <Av D={D} ids={membrosAtivos(p)} />) },
    { l: 'Ações', render: p => <Ac p={p} /> },
  ]
  // Área que sumiu da lista (33d: projeto excluído, área renomeada): o filtro volta a "todas", sem lista vazia sem motivo.
  const opcoesArea = areasDosProjetos(lista)
  if (areaId && !opcoesArea.some(([k]) => String(k) === String(areaId))) setAreaId('')
  // Classe (35b): só as que aparecem na lista; a que sumiu volta a "todas", como a área.
  const opcoesClasse = classesDosProjetos(lista)
  if (classe && !opcoesClasse.includes(classe)) setClasse('')
  const linhas = filtrarProjetos(lista, { tipo, areaId, classe })
    .filter(p => !grupo || GRUPOS_PROJETO[grupo].status.includes(p.status))
    .map(p => ({ ...p, id: p.codigo }))
  // A busca (pacote 7) mora na fileira de filtros e vale só na Lista, onde a tabela não tem mais busca própria.
  const linhasDaLista = buscarProjetos(linhas, q)
  // Cartões: os gerais das áreas viram a lista curta "Gerais das áreas", abaixo da grade.
  const { projetos: cartoes, gerais } = separarGerais(linhas)
  const filtrando = grupo || tipo || areaId || classe || (pv == 'lista' && q.trim())
  const vazio = filtrando ? 'Nenhum projeto com estes filtros.' : gestor ? 'Nenhum projeto cadastrado.' : 'Nenhum projeto cadastrado.'
  const filtroGrupo = (
    <div className="fl d-flex flex-wrap gap-2 mb-3" data-ajuda="filtros-projetos">
      {pv == 'lista' && (
        <input
          type="search"
          className="form-control w-auto flex-grow-1"
          style={{ maxWidth: 260 }}
          placeholder="Buscar projeto"
          aria-label="Buscar projeto"
          value={q}
          onChange={e => setQ(e.target.value)}
        />
      )}
      <select
        className="form-select w-auto"
        style={{ maxWidth: 260 }}
        aria-label="Grupo de projetos"
        value={grupo}
        onChange={e => setGrupo(e.target.value)}
      >
        <option value="">Situação: todos</option>
        {Object.entries(GRUPOS_PROJETO).map(([k, g]) => (
          <option key={k} value={k}>
            {g.rotulo}
          </option>
        ))}
      </select>
      <select className="form-select w-auto" aria-label="Tipo de projeto" value={tipo} onChange={e => setTipo(e.target.value)}>
        {FILTRO_TIPO.map(([k, l]) => (
          <option key={k} value={k}>
            {k ? l : 'Tipo: todos'}
          </option>
        ))}
      </select>
      <select className="form-select w-auto" aria-label="Área do projeto" value={areaId} onChange={e => setAreaId(e.target.value)}>
        <option value="">Área: todas</option>
        {opcoesArea.map(([k, nome]) => (
          <option key={k} value={k}>
            {nome}
          </option>
        ))}
      </select>
      {opcoesClasse.length > 0 && (
        <select className="form-select w-auto" aria-label="Classe do projeto" value={classe} onChange={e => setClasse(e.target.value)}>
          <option value="">Classe: todas</option>
          {opcoesClasse.map(nome => (
            <option key={nome} value={nome}>
              {nome}
            </option>
          ))}
        </select>
      )}
    </div>
  )

  return (
    <>
      <PageBar title="Projetos">
        {/* Visões da gestão (sessão 28a; desde a 31a, pela permissão gestao.visoes): Campinho e Alocação. */}
        <span data-ajuda="visoes-projetos">
          <Seg
            junto
            rotulo="Visão"
            items={[
              ['grid', 'Cartões'],
              ['lista', 'Lista'],
              ...(visoes
                ? [
                    ['campinho', 'Campinho'],
                    ['alocacao', 'Alocação'],
                  ]
                : []),
            ]}
            value={pv}
            onChange={setPv}
          />
        </span>
        {gestor && (
          <button className="btn btn-primary" data-ajuda="novo-projeto" onClick={() => editar()}>
            <Ic k="plus" />
            Novo projeto
          </button>
        )}
      </PageBar>
      {pv != 'alocacao' && filtroGrupo}
      {visoes && pv == 'alocacao' ? (
        <Alocacao lista={lista} gente={gente} />
      ) : visoes && pv == 'campinho' ? (
        <Campinho projetos={linhas} lista={lista} />
      ) : pv == 'grid' ? (
        <>
          <div className="row g-3">
            {!linhas.length && (
              <div className="col-12">
                <div className="card card-body">{vazio}</div>
              </div>
            )}
            {cartoes.map(p => (
              <div className="col-md-6 col-xl-4" key={p.id}>
                {p.cartao ? (
                  <CartaoNaLista p={p} />
                ) : (
                  <div className="card card-body pj h-100 hoverable" onClick={() => go('projeto', p.codigo)}>
                    <div className="d-flex justify-content-between align-items-center gap-2">
                      <span className="d-flex flex-wrap align-items-center gap-2">
                        <StatusProjeto s={p.status} />
                        <SeloTipo p={p} />
                      </span>
                      <Av D={D} ids={membrosAtivos(p)} />
                    </div>
                    <h2 className="mt-3">
                      <button type="button" className="abre">
                        {p.nome}
                      </button>
                    </h2>
                    <p className="text-mu m-0">{p.descricao}</p>
                    <div className="pj-prog">
                      <Prog v={pg(p)} />
                      <b>{pg(p)}%</b>
                    </div>
                    <small className="pj-meta">
                      <Ic k="capacitacoes" />
                      {periodo(p)}
                    </small>
                    {p.clientes?.length > 0 && <small className="pj-meta pj-clientes">{nomesDosClientesNoCartao(p.clientes)}</small>}
                    <span className="cm" onClick={e => e.stopPropagation()}>
                      <Ac p={p} />
                    </span>
                  </div>
                )}
              </div>
            ))}
          </div>
          {gerais.length > 0 && <GeraisDasAreas gerais={gerais} abrir={p => go('projeto', p.codigo)} periodo={periodo} />}
        </>
      ) : (
        <Table
          cols={cols}
          busca={false}
          rows={linhasDaLista}
          vazio={vazio}
          itens={['projeto', 'projetos']}
          porPagina={20}
          linhaCls={p => (p.cartao ? 'linha-cartao' : undefined)}
        />
      )}
    </>
  )
}
