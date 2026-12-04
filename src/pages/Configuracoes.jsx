import { useState } from 'react'
import { useApp } from '../context/AppContext'
import { chip } from '../lib/utils'
import Ic from '../components/Icon'
import Table from '../components/Table'
import { PageBar, Seg } from '../components/Ui'
import alerts from '../lib/alerts'
import useCarregar from '../lib/useCarregar'
import Esqueleto from '../components/Esqueleto'
import { configuracoes } from '../services/pessoas'
import { abasConfiguracoes } from '../lib/permissoes'
import GradePermissoes from '../components/GradePermissoes'
import PausasKonvex from '../components/PausasKonvex'
import { pausas as servicoPausas } from '../services/pausas'
import { configAvisos } from '../services/configAvisos'
import { certificados } from '../services/certificados'
import { professorDoCertificado } from '../lib/certificado'
import { textoLimiteSobrecarga } from '../lib/avisos'
import { lerPosicao } from '../lib/periodos'

const LIDERA = [
  ['false', 'Não'],
  ['true', 'Sim'],
]
const SIM_NAO = [
  ['true', 'Ativo'],
  ['false', 'Inativo'],
]

/**
 * Chave e busca da tela; o menu (src/lib/antecipar.js) usa as mesmas para buscar antes do clique.
 * A grade de permissões (31a) só é pedida por quem tem `permissoes.gerir`.
 */
export function dadosDaTela(contexto) {
  const veGrade = Boolean(contexto?.pode?.('permissoes.gerir'))
  const veAvisos = Boolean(contexto?.pode?.('config.estrutura'))
  return {
    chave: `configuracoes:${veGrade ? 'grade' : 'sem-grade'}:${veAvisos ? 'avisos' : 'sem-avisos'}`,
    carregar: async () => {
      const [areas, cargos, senioridades, grade, classes, avisos, pausas, certificado] = await Promise.all([
        configuracoes.areas(),
        configuracoes.cargos(),
        configuracoes.senioridades(),
        veGrade ? configuracoes.permissoes() : null,
        configuracoes.classes(),
        veAvisos ? configAvisos.obter() : null,
        // Pausas e feriados (33a): a aba é de quem tem `config.estrutura`, como Avisos.
        veAvisos ? servicoPausas.listar() : null,
        // Professor orientador do certificado (36): mesma permissão.
        veAvisos ? certificados.config() : null,
      ])
      return { areas, cargos, senioridades, grade, classes, avisos, pausas, certificado }
    },
  }
}

/** ADR-007: listas configuráveis (áreas, cargos, senioridades) e, desde a 31a, a grade de permissões. Cada aba pela sua permissão. */
export default function Configuracoes() {
  const { form, refresh, pode } = useApp()
  const abas = abasConfiguracoes(pode)
  const [escolhida, setAba] = useState(null)
  const aba = abas.some(([k]) => k === escolhida) ? escolhida : abas[0]?.[0]
  const tela = dadosDaTela({ pode })
  const { dados, carregando, recarregar } = useCarregar(tela.carregar, [], { chave: tela.chave })

  if (!dados)
    return (
      <>
        <PageBar title="Configurações" sub={carregando ? '' : 'Não foi possível carregar.'} />
        {carregando && <Esqueleto />}
      </>
    )

  const { areas, cargos, senioridades, grade, classes = [], avisos, pausas, certificado } = dados
  const nomeArea = codigo => areas.find(a => a.codigo === codigo)?.nome || '—'

  const salvar = async (acao, sucesso) => {
    try {
      await acao()
      alerts.toastSuccess(sucesso)
      await recarregar()
      if (aba === 'senioridades') refresh().catch(() => {})
    } catch (error) {
      alerts.error('Não foi possível salvar', error.message)
      return false
    }
  }

  const editarArea = a =>
    form(
      a ? 'Editar área' : 'Nova área',
      [
        { k: 'nome', l: 'Nome' },
        {
          k: 'codigoAreaPai',
          l: 'Área superior',
          o: [['', 'Nenhuma'], ...areas.filter(x => x.codigo !== a?.codigo).map(x => [x.codigo, x.nome])],
          opt: true,
        },
        { k: 'ativa', l: 'Situação', o: SIM_NAO, h: 'Áreas inativas somem das opções, mas o histórico das pessoas continua.' },
        { k: 'temGeral', l: 'Projeto geral', o: LIDERA, h: 'Escolher Não exclui o projeto geral da área (só se ele não tiver tarefas).' },
      ],
      {
        nome: a?.nome || '',
        codigoAreaPai: a?.codigoAreaPai || '',
        ativa: String(a?.ativa ?? true),
        temGeral: String(a?.temGeral ?? true),
      },
      v =>
        salvar(
          () =>
            configuracoes.salvarArea(a?.codigo, {
              nome: v.nome,
              codigoAreaPai: v.codigoAreaPai || null,
              ativa: v.ativa === 'true',
              temGeral: v.temGeral === 'true',
            }),
          'Área salva',
        ),
    )

  const editarCargo = c =>
    form(
      c ? 'Editar cargo' : 'Novo cargo',
      [
        { k: 'nome', l: 'Nome' },
        {
          k: 'posicao',
          l: 'Posição',
          t: 'number',
          min: 1,
          step: 1,
          h: '1 = presidente (um só). Menor = mais alto: diretores 2, gerentes 3, os demais 4. Você só usa posições abaixo da sua.',
        },
        { k: 'ativo', l: 'Situação', o: SIM_NAO },
        {
          k: 'lideraArea',
          l: 'Lidera a área',
          o: LIDERA,
          h: 'Para gerentes e diretores de área: quem tem este cargo numa área lidera a área e as que estão abaixo dela.',
        },
      ],
      {
        nome: c?.nome || '',
        posicao: c?.posicao ?? 4,
        ativo: String(c?.ativo ?? true),
        lideraArea: String(c?.lideraArea ?? false),
      },
      v => {
        // Vazio virava 0 (Number('')): a tela avisa antes de mandar.
        const posicao = lerPosicao(v.posicao)
        if (posicao == null) {
          alerts.error('Confira a posição', 'Informe a posição do cargo: um número inteiro de 1 em diante.')
          return false
        }
        return salvar(
          () =>
            configuracoes.salvarCargo(c?.codigo, {
              nome: v.nome,
              posicao,
              ativo: v.ativo === 'true',
              lideraArea: v.lideraArea === 'true',
            }),
          'Cargo salvo',
        )
      },
    )

  const editarSenioridade = s =>
    form(
      s ? 'Editar senioridade' : 'Nova senioridade',
      [
        { k: 'nome', l: 'Nome' },
        { k: 'ordem', l: 'Ordem na escada', t: 'number', h: '1 para o nível inicial; números maiores para níveis acima.' },
      ],
      { nome: s?.nome || '', ordem: s?.ordem ?? senioridades.length + 1 },
      v => salvar(() => configuracoes.salvarSenioridade(s?.codigo, { nome: v.nome, ordem: Number(v.ordem) }), 'Senioridade salva'),
    )

  const editarClasse = c =>
    form(
      c ? 'Editar classe de projeto' : 'Nova classe de projeto',
      [
        { k: 'nome', l: 'Nome', maxLength: 80, h: 'Ex.: Landing page, CRM, SaaS. Todo projeto novo escolhe uma.' },
        { k: 'ordem', l: 'Ordem na lista', t: 'number', min: 0, max: 100, step: 1 },
      ],
      { nome: c?.nome || '', ordem: c?.ordem ?? classes.length + 1 },
      v => salvar(() => configuracoes.salvarClasse(c?.codigo, { nome: v.nome, ordem: Number(v.ordem) }), 'Classe salva'),
    )

  // Limite do sininho (32c): acima dele a pessoa aparece em "Equipe" para quem tem as visões da gestão.
  const editarLimite = () =>
    form(
      'Limite de sobrecarga',
      [
        {
          k: 'limiteSobrecarga',
          l: 'Tarefas abertas na semana',
          t: 'number',
          min: 1,
          max: 99,
          step: 1,
          h: 'Entre 1 e 99.',
        },
      ],
      { limiteSobrecarga: avisos?.limiteSobrecarga ?? 8 },
      v => salvar(() => configAvisos.salvar(Number(v.limiteSobrecarga)), 'Limite salvo'),
    )

  const editarCertificado = () =>
    form(
      'Professor orientador',
      [
        { k: 'orientadorNome', l: 'Nome', maxLength: 120, h: 'Sai no certificado, abaixo da assinatura do professor.' },
        {
          k: 'orientadorEmail',
          l: 'E-mail',
          t: 'email',
          maxLength: 200,
          h: 'Recebe o link para assinar depois do presidente. Pode ser o e-mail da faculdade.',
        },
      ],
      { orientadorNome: certificado?.orientadorNome ?? '', orientadorEmail: certificado?.orientadorEmail ?? '' },
      v => {
        const professor = professorDoCertificado(v)
        if (professor.erro) {
          alerts.error('Não foi possível salvar', professor.erro)
          return false
        }
        return salvar(() => certificados.salvarConfig(professor), 'Professor salvo')
      },
    )

  const situacao = ativo => <span className={chip(ativo ? 'ok' : 'er')}>{ativo ? 'Ativo' : 'Inativo'}</span>
  // Senioridade que alguém usa a API recusa (409) e diz quantas pessoas; a mensagem aparece no erro.
  const excluirSenioridade = async s => {
    const ok = await alerts.confirm({ title: `Excluir a senioridade ${s.nome}?`, confirmText: 'Excluir', danger: true })
    if (ok) await salvar(() => configuracoes.excluirSenioridade(s.codigo), 'Senioridade excluída')
  }

  const editarBotao = fn => (
    <button className="btn btn-g btn-sm" onClick={fn}>
      <Ic k="edit" />
      Editar
    </button>
  )

  const telas = {
    areas: {
      novo: () => editarArea(),
      linhas: areas,
      colunas: [
        { k: 'nome', l: 'Nome' },
        { k: 'sup', l: 'Área superior', get: a => (a.codigoAreaPai ? nomeArea(a.codigoAreaPai) : '—') },
        { k: 'ge', l: 'Projeto geral', filter: 1, get: a => (a.temGeral === false ? 'Não' : 'Sim') },
        { k: 'st', l: 'Situação', filter: 1, get: a => (a.ativa ? 'Ativo' : 'Inativo'), render: a => situacao(a.ativa) },
        { l: 'Ações', render: a => editarBotao(() => editarArea(a)) },
      ],
    },
    cargos: {
      novo: () => editarCargo(),
      linhas: [...cargos].sort((a, b) => (a.posicao ?? 99) - (b.posicao ?? 99) || a.nome.localeCompare(b.nome)),
      colunas: [
        { k: 'posicao', l: 'Posição' },
        { k: 'nome', l: 'Nome' },
        { k: 'li', l: 'Lidera a área', filter: 1, get: c => (c.lideraArea ? 'Sim' : 'Não') },
        { k: 'st', l: 'Situação', filter: 1, get: c => (c.ativo ? 'Ativo' : 'Inativo'), render: c => situacao(c.ativo) },
        { l: 'Ações', render: c => editarBotao(() => editarCargo(c)) },
      ],
    },
    senioridades: {
      novo: () => editarSenioridade(),
      linhas: [...senioridades].sort((a, b) => a.ordem - b.ordem),
      colunas: [
        { k: 'ordem', l: 'Ordem' },
        { k: 'nome', l: 'Nome' },
        {
          l: 'Ações',
          render: s => (
            <span className="d-inline-flex gap-1">
              {editarBotao(() => editarSenioridade(s))}
              <button className="btn btn-g btn-sm" aria-label={`Excluir ${s.nome}`} onClick={() => excluirSenioridade(s)}>
                <Ic k="trash" />
                Excluir
              </button>
            </span>
          ),
        },
      ],
    },
  }
  telas.classes = {
    novo: () => editarClasse(),
    linhas: [...classes].sort((a, b) => a.ordem - b.ordem || a.nome.localeCompare(b.nome)),
    colunas: [
      { k: 'ordem', l: 'Ordem' },
      { k: 'nome', l: 'Nome' },
      { l: 'Ações', render: c => editarBotao(() => editarClasse(c)) },
    ],
  }
  // Grade (29/11): a grade grava cargo por cargo e avisa; aqui só grava um e, no fim, recarrega.
  const gravarColuna = (chave, permissoes) => configuracoes.salvarPermissoes(chave, permissoes)
  const depoisDaGrade = async houveFalha => {
    // Com falha, não recarrega: o rascunho do cargo que falhou fica na tela para tentar de novo.
    if (!houveFalha) await recarregar().catch(() => {})
    // A grade pode mudar o que a própria pessoa vê (menu): recarrega o acesso.
    refresh().catch(() => {})
  }

  if (!aba) return <PageBar title="Configurações" sub="Você não tem nenhuma configuração para alterar." />
  const atual = telas[aba]

  return (
    <>
      <PageBar title="Configurações">
        {atual && (
          <button className="btn btn-primary" onClick={atual.novo}>
            <Ic k="plus" />
            {atual.rotulo || 'Novo item'}
          </button>
        )}
      </PageBar>
      <div className="mb-3">
        <Seg items={abas} value={aba} onChange={setAba} />
      </div>
      {aba === 'avisos' ? (
        avisos ? (
          <div className="card card-body d-flex flex-row flex-wrap align-items-center gap-3">
            <div className="me-auto">
              <b>{textoLimiteSobrecarga(avisos.limiteSobrecarga)}</b>
              <small className="d-block">Quem passar deste número aparece em “Equipe” no sininho de gerentes e diretores.</small>
            </div>
            {editarBotao(editarLimite)}
          </div>
        ) : (
          <Esqueleto />
        )
      ) : aba === 'certificado' ? (
        certificado ? (
          <div className="card card-body d-flex flex-row flex-wrap align-items-center gap-3">
            <div className="me-auto">
              <dl className="mb-1 nomes-certificado">
                <dt>Professor orientador</dt>
                <dd>{certificado.orientadorNome || 'Não informado'}</dd>
                <dt>E-mail</dt>
                <dd>{certificado.orientadorEmail || 'Não informado'}</dd>
              </dl>
              <small className="d-block">
                Assina os certificados pelo link que recebe por e-mail, depois do presidente. O presidente é quem tem o cargo de posição 1.
                Sem o professor, o presidente não consegue assinar.
              </small>
            </div>
            {editarBotao(editarCertificado)}
          </div>
        ) : (
          <Esqueleto />
        )
      ) : aba === 'pausas' ? (
        pausas ? (
          <PausasKonvex lista={pausas} recarregar={recarregar} />
        ) : (
          <Esqueleto />
        )
      ) : aba === 'permissoes' ? (
        grade ? (
          <GradePermissoes
            key={grade.colunas.map(c => `${c.chave}:${[...c.permissoes].sort().join(',')}`).join('|')}
            dados={grade}
            aoSalvar={gravarColuna}
            aoTerminar={depoisDaGrade}
          />
        ) : (
          <Esqueleto />
        )
      ) : (
        <Table
          key={aba}
          cols={atual.colunas}
          rows={atual.linhas.map(x => ({ ...x, id: x.codigo }))}
          vazio="Nenhum item nesta lista. Use “Novo item”."
        />
      )}
    </>
  )
}
