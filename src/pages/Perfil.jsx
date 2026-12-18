import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import { ajuda } from '../services/ajuda'
import { EVENTO_AJUDA_LIMPA } from '../lib/ajudaContexto'
import { chip, codigoDoPerfil, fd, iso } from '../lib/utils'
import Situacao from '../components/Situacao'
import Ic from '../components/Icon'
import Avatar from '../components/Avatar'
import FotoModal from '../components/FotoModal'
import { PageBar } from '../components/Ui'
import alerts from '../lib/alerts'
import useCarregar from '../lib/useCarregar'
import Esqueleto from '../components/Esqueleto'
import CampoNovaSenha from '../components/CampoNovaSenha'
import { forcaSenha } from '../lib/senha'
import { minhaConta, pessoas, rotuloStatus } from '../services/pessoas'
import { cartoesDeLinks } from '../lib/linksPerfil'
import LogoMarca from '../components/LogosMarcas'
import CartaoGoogle from '../components/CartaoGoogle'
import { horas } from '../services/capacitacoes'
import { itensDoAutor } from '../services/biblioteca'
import Clipe from '../components/Clipe'
import { SeloTipo, StatusProjeto } from '../components/SeloProjeto'
import AreasPessoa from '../components/AreasPessoa'
import { areasSemOCargo, periodoTrainee, rotuloCargo, rotuloMotivo } from '../lib/periodos'
import { copiarTexto, mascararIngresso, mascararTelefone, telefoneParaMostrar } from '../lib/pessoaContato'
import { mesDiaDe, textoAniversario } from '../lib/aniversario'
import { corpoEdicaoPerfil, erroApagarObrigatorio, erroCadastro, opcoesCurso } from '../lib/cadastroPessoa'
import { ocupacao } from '../services/ocupacao'
import { linhasDaSemana } from '../lib/ocupacao'
import SeletorPeriodo, { usePeriodo } from '../components/SeletorPeriodo'
import { tituloDoPeriodo } from '../lib/periodo'

/** Links do perfil na faixa do topo (pacote 8): logo e nome, link direto em nova aba (o endereço vai no title). */
function CartoesDeLinks({ cartoes }) {
  return (
    <div className="links-perfil">
      {cartoes.map(c => (
        <a key={c.tipo} className="link-perfil" href={c.url} target="_blank" rel="noreferrer" title={c.url}>
          <LogoMarca tipo={c.tipo} />
          <b>{c.rotulo}</b>
        </a>
      ))}
    </div>
  )
}

const NUMEROS = [
  ['abertas', 'Abertas'],
  ['vencem', 'Vencem'],
  ['atrasadas', 'Atrasadas'],
  ['emAnalise', 'Em análise'],
  ['projetos', 'Projetos'],
]

/**
 * "Receber avisos por e-mail" (32c): grava na hora; com erro, volta ao valor anterior e mostra o motivo.
 * Só no próprio perfil (a gestão não muda o de outra pessoa).
 */
function InterruptorEmail({ inicial, aoGravar }) {
  const [ligado, setLigado] = useState(inicial !== false)
  const [gravando, setGravando] = useState(false)
  // Troca de conta com o PUT em voo: a resposta (ou o erro) da pessoa anterior não aparece para a nova.
  const { me } = useApp()
  const pessoa = useRef(me)
  useEffect(() => {
    pessoa.current = me
  }, [me])
  const alternar = async () => {
    const quem = me
    const antes = ligado
    setLigado(!antes)
    setGravando(true)
    try {
      await minhaConta.editarPerfil({ avisosEmail: !antes })
      if (pessoa.current !== quem) return
      alerts.toastSuccess(antes ? 'E-mails de avisos desligados' : 'E-mails de avisos ligados')
      aoGravar()
    } catch (error) {
      if (pessoa.current !== quem) return
      setLigado(antes)
      alerts.error('Não foi possível salvar', error.message)
    } finally {
      if (pessoa.current === quem) setGravando(false)
    }
  }
  return (
    <div className="form-check form-switch mt-3 mb-0">
      <input
        className="form-check-input"
        type="checkbox"
        role="switch"
        id="avisos-email"
        checked={ligado}
        disabled={gravando}
        onChange={alternar}
      />
      <label className="form-check-label" htmlFor="avisos-email">
        Receber avisos por e-mail
      </label>
    </div>
  )
}

/** Tarefas do período (sessão 32b: contagem no lugar da %). `inicial` = semana atual, vinda do perfil. */
function CartaoOcupacao({ codigo, inicial }) {
  const [periodo, setPeriodo, intervalo] = usePeriodo('perfil')
  // Semana atual com o perfil já carregado: usa o que veio; outro período (ou perfil sem `ocupacao`): busca à parte.
  const usaInicial = periodo.tipo === 'semana' && inicial?.de === intervalo.de
  const { dados: outro, carregando } = useCarregar(
    () => (usaInicial ? Promise.resolve(null) : ocupacao.dePessoa(codigo, intervalo)),
    [codigo, usaInicial, intervalo.de, intervalo.ate],
    { chave: `ocupacao:${codigo}:${usaInicial ? 'atual' : `${intervalo.de}:${intervalo.ate}`}` },
  )
  const o = usaInicial ? inicial : outro

  return (
    <section className="pf-sec">
      <h2>{tituloDoPeriodo(periodo.tipo)}</h2>
      <div className="mb-2">
        <SeletorPeriodo id="periodo-perfil" valor={periodo} onChange={setPeriodo} />
      </div>
      {!o ? (
        <small>{carregando ? 'Carregando…' : 'Não foi possível carregar este período.'}</small>
      ) : (
        <>
          <div className="pf-contagem numeros-ocupacao">
            {NUMEROS.map(([k, rotulo]) => (
              <span key={k} className={k === 'atrasadas' && o.contagem[k] > 0 ? 'al' : undefined}>
                {rotulo}: <b>{o.contagem[k]}</b>
              </span>
            ))}
          </div>
          <LinhasDaSemana itens={o.itens} />
        </>
      )}
    </section>
  )
}

/**
 * "Esta semana" em lista (decisão do usuário, 18/12): linhas de 68 px com divisor, título e projeto abaixo, prazo
 * curto à direita; vencidas primeiro, com o selo vermelho do quadro. A linha da tarefa abre a ficha na tela Tarefas.
 */
function LinhasDaSemana({ itens }) {
  const navigate = useNavigate()
  const linhas = linhasDaSemana(itens)
  if (!linhas.length) return <small className="d-block mt-3">Sem tarefas abertas neste período.</small>
  return (
    <ul className="pf-semana">
      {linhas.map(l => (
        <li key={l.chave} className={l.destino ? 'pf-abre' : undefined} onClick={l.destino ? () => navigate(l.destino) : undefined}>
          <div>
            {l.destino ? (
              <button type="button" className="abre">
                {l.titulo}
              </button>
            ) : (
              <b>{l.titulo}</b>
            )}
            <small>{l.projeto}</small>
          </div>
          {l.atrasada ? <span className="selo-atraso">Venceu em {l.prazo}</span> : l.prazo && <span className="pf-prazo">{l.prazo}</span>}
        </li>
      ))}
    </ul>
  )
}

function Lista({ titulo, itens, vazio, linha, children }) {
  return (
    <section className="pf-sec">
      <h2>{titulo}</h2>
      {itens.length ? itens.map(linha) : !children && <small>{vazio}</small>}
      {children}
    </section>
  )
}

/**
 * Chave e busca do perfil. Sem `outro` é o próprio perfil (o que o menu, src/lib/antecipar.js,
 * busca antes do clique, com a mesma chave). `contexto` = { me } do useApp().
 */
export function dadosDaTela({ me }, outro) {
  return { chave: `perfil:${outro || 'eu'}`, carregar: () => pessoas.perfil(outro || me) }
}

/** RF-013: perfil da pessoa. Em /perfil é o próprio; em /perfil/:codigo, o de outra pessoa. */
export default function Perfil() {
  const { codigo: outro } = useParams()
  const { me, form, go, refresh, nav, setPendencias } = useApp()
  const [trocandoFoto, setTrocandoFoto] = useState(false)
  const codigo = codigoDoPerfil(me, outro)
  const meu = codigo === me
  const tela = dadosDaTela({ me }, outro)
  const { dados: perfil, carregando, recarregar } = useCarregar(tela.carregar, [codigo], { chave: tela.chave })

  // Quem não tem Biblioteca no menu (trainee) levaria 403 da API: nem busca, nem mostra a seção.
  const temBiblioteca = nav.some(([chave]) => chave === 'biblioteca')
  const itens = itensDoAutor(codigo)
  const { dados: itensBib, carregando: carregandoItens } = useCarregar(
    temBiblioteca ? itens.carregar : () => Promise.resolve(null),
    [codigo, temBiblioteca],
    { chave: temBiblioteca ? itens.chave : `${itens.chave}:sem` },
  )

  if (!perfil)
    return (
      <>
        <PageBar title={meu ? 'Meu perfil' : 'Perfil'} sub={carregando ? '' : 'Não foi possível carregar.'} />
        {carregando && <Esqueleto />}
      </>
    )

  const {
    usuario: u,
    projetosAtuais,
    projetosAnteriores,
    periodos,
    podeGerir,
    podePedirPeriodo,
    capacitacoes,
    ocupacao: ocupacaoAtual,
  } = perfil

  const editarDados = () =>
    form(
      'Editar meus dados',
      [
        { k: 'nomeExibicao', l: 'Como prefere ser chamado(a)', opt: true },
        {
          k: 'telefone',
          l: 'Telefone',
          campo: (v, set) => (
            <label className="form-label w-100 mb-0">
              Telefone
              <input
                className="form-control mt-1"
                type="tel"
                inputMode="tel"
                autoComplete="off"
                placeholder="(00) 00000-0000"
                value={v.telefone || ''}
                onChange={e => set('telefone', mascararTelefone(e.target.value))}
              />
            </label>
          ),
        },
        { k: 'emailPessoal', l: 'E-mail pessoal', t: 'email', opt: true, maxLength: 254 },
        { k: 'linkedinUrl', l: 'LinkedIn (link)', t: 'url', opt: true },
        { k: 'githubUrl', l: 'GitHub (link)', t: 'url', opt: true },
        { k: 'curso', l: 'Curso', o: opcoesCurso(u) },
        {
          k: 'ingresso',
          l: 'Ingresso na faculdade',
          opt: true,
          campo: (v, set) => (
            <label className="form-label w-100 mb-0">
              Ingresso na faculdade
              <input
                className="form-control mt-1"
                inputMode="numeric"
                autoComplete="off"
                placeholder="AAAA/S"
                value={v.ingresso || ''}
                onChange={e => set('ingresso', mascararIngresso(e.target.value))}
              />
              <small className="text-muted">Ex.: 2025/1</small>
            </label>
          ),
        },
        { k: 'dataEntrada', l: 'Entrada na EJ', t: 'date', opt: true, max: iso(new Date()) },
        { k: 'nascimento', l: 'Data de nascimento', t: 'date', opt: true, max: iso(new Date()) },
        { k: 'bio', l: 'Sobre você', t: 'textarea', opt: true },
      ],
      {
        nomeExibicao: u.nomeExibicao || '',
        telefone: u.telefone || '',
        emailPessoal: u.emailPessoal || '',
        linkedinUrl: u.linkedinUrl || '',
        githubUrl: u.githubUrl || '',
        curso: u.curso || '',
        ingresso: u.ingresso || '',
        dataEntrada: u.dataEntrada?.slice(0, 10) || '',
        nascimento: u.nascimento?.slice(0, 10) || '',
        bio: u.bio || '',
      },
      async v => {
        const erro = erroApagarObrigatorio(v, u) || erroCadastro(v, u)
        if (erro) {
          alerts.error(erro.titulo, erro.texto)
          return false
        }
        try {
          const gravada = await minhaConta.editarPerfil(corpoEdicaoPerfil(v, u))
          setPendencias(gravada?.pendenciasPerfil || [])
          alerts.toastSuccess('Dados atualizados')
          await recarregar()
          refresh().catch(() => {})
        } catch (error) {
          alerts.error('Não foi possível salvar', error.message)
          return false
        }
      },
    )

  // Depois de trocar ou remover: recarrega o perfil e os dados compartilhados (topo, listas, equipes).
  const aoMudarFoto = async () => {
    await recarregar()
    refresh().catch(() => {})
  }
  // Ajuda do Dash (29b): apaga o que já foi visto; as boas-vindas voltam na hora e os passeios na próxima visita.
  const reverAjuda = async () => {
    try {
      await ajuda.limpar()
      window.dispatchEvent(new Event(EVENTO_AJUDA_LIMPA))
    } catch (error) {
      alerts.error('Não foi possível', error.message)
    }
  }
  const removerFoto = async () => {
    if (
      !(await alerts.confirm({
        title: 'Remover a foto?',
        text: 'Voltam a aparecer as suas iniciais.',
        confirmText: 'Remover',
        danger: true,
      }))
    )
      return
    try {
      await minhaConta.removerFoto()
      alerts.toastSuccess('Foto removida')
      await aoMudarFoto()
    } catch (error) {
      alerts.error('Não foi possível remover a foto', error.message)
    }
  }

  const trocarSenha = () =>
    form(
      'Trocar senha',
      [
        { k: 'senhaAtual', l: 'Senha atual', t: 'password' },
        // Mesma regra e medidor do link de senha (lib/senha.js); a API confere de novo.
        {
          k: 'novaSenha',
          campo: (v, set) => (
            <CampoNovaSenha
              valor={v.novaSenha || ''}
              confirmacao={v.confirmar || ''}
              onValor={z => set('novaSenha', z)}
              onConfirmacao={z => set('confirmar', z)}
            />
          ),
        },
      ],
      {},
      async v => {
        if (forcaSenha(v.novaSenha) === 'fraca') {
          alerts.error('Senha fraca', 'A nova senha precisa cumprir todas as regras da lista.')
          return false
        }
        if (v.novaSenha !== v.confirmar) {
          alerts.error('As senhas não conferem', 'Digite a mesma senha nos dois campos.')
          return false
        }
        try {
          const r = await minhaConta.trocarSenha(v.senhaAtual, v.novaSenha)
          alerts.success('Senha alterada', r?.message || '')
        } catch (error) {
          alerts.error('Não foi possível trocar a senha', error.message)
          return false
        }
      },
    )

  const copiar = async texto => {
    if (await copiarTexto(texto)) alerts.toastSuccess('Copiado')
    else alerts.error('Não foi possível copiar', 'Selecione o texto e copie à mão.')
  }
  const telefone = u.telefone && telefoneParaMostrar(u.telefone)
  const botaoCopiar = (texto, rotulo) => (
    <button className="btn btn-g btn-sm" title={`Copiar ${rotulo}`} aria-label={`Copiar ${rotulo}`} onClick={() => copiar(texto)}>
      <Ic k="copy" />
    </button>
  )
  // Bloco "Dados" (pacote 8): o e-mail de login e o telefone ficam na faixa do topo. [rótulo, valor, copiar?]
  const info = [
    ['E-mail pessoal', u.emailPessoal, 'e-mail pessoal'],
    ['Curso', u.curso || 'Curso não informado'],
    ['Ingresso', u.ingresso],
    ['Aniversário', textoAniversario(u.aniversario || mesDiaDe(u.nascimento))],
    ['Na EJ desde', u.dataEntrada && fd(u.dataEntrada)],
    ['Saída', u.dataSaida && fd(u.dataSaida)],
    ['Motivo da saída', rotuloMotivo(u)],
  ].filter(([, v]) => v)
  const cartoes = cartoesDeLinks(u)

  const projeto = p => (
    <div
      className={'ag' + (p.restrito ? ' resumo-sigilo' : '')}
      key={p.codigo + p.dataEntrada}
      onClick={p.restrito ? undefined : () => go('projeto', p.codigo)}
    >
      <div>
        {p.restrito ? (
          <b>{p.nome}</b>
        ) : (
          <button type="button" className="abre">
            <b>{p.nome}</b>
          </button>
        )}
        <small>
          {/* Projeto que quem olha não abre (restrito): sem função e sem link. */}
          {p.restrito ? 'Detalhes restritos' : p.funcao || 'Sem função definida'}, desde {fd(p.dataEntrada)}
          {p.dataSaida ? ` até ${fd(p.dataSaida)}` : ''}
        </small>
      </div>
      <SeloTipo p={p} />
      <StatusProjeto s={p.status} />
    </div>
  )
  const capacitacao = c => (
    <div className="ag" key={c.codigo} onClick={() => go('capacitacoes', c.codigo)}>
      <span className={chip(c.presente === true ? 'ok' : '')}>
        {c.papel === 'instrutor' ? 'Ministrou' : c.presente === true ? 'Presente' : c.presente === false ? 'Faltou' : 'Inscrito'}
      </span>
      <div>
        <button type="button" className="abre">
          <b>{c.titulo}</b>
        </button>
        <small>
          {c.hora}, {horas(c.duracaoHoras)}
        </small>
      </div>
      <span className={chip()}>{fd(c.data)}</span>
    </div>
  )
  const itemBiblioteca = x => (
    <div className="ag" key={x.codigo}>
      <div>
        <a
          href={`#/biblioteca/${x.codigo}`}
          onClick={e => {
            e.preventDefault()
            go('biblioteca', x.codigo)
          }}
        >
          <b>{x.titulo}</b>
        </a>
        {x.tags.length > 0 && <small>{x.tags.map(t => '#' + t).join(' ')}</small>}
      </div>
      <Clipe n={x.anexos.length} />
      <span className={chip()}>{fd(x.atualizadoEm)}</span>
    </div>
  )
  // Mudou um período: recarrega o perfil e os dados compartilhados (a lista de Pessoas mostra as áreas).
  const aoMudarPeriodos = async () => {
    await recarregar()
    refresh().catch(() => {})
  }
  // Sem repetir a área do cargo, que já aparece na linha de cima (29/11).
  const outrasAreas = areasSemOCargo(u.areas, u.cargoExibido)

  const anteriores = projetosAnteriores.map(p =>
    p.restrito ? (
      <span key={p.codigo + p.dataEntrada}>{p.nome}</span>
    ) : (
      <button type="button" className="btn-nome" key={p.codigo + p.dataEntrada} onClick={() => go('projeto', p.codigo)}>
        {p.nome}
      </button>
    ),
  )

  return (
    <>
      {meu ? (
        <PageBar title="Meu perfil">
          <button className="btn btn-g" onClick={trocarSenha}>
            <Ic k="key" />
            Trocar senha
          </button>
          <button className="btn btn-primary" data-ajuda="perfil-editar" onClick={editarDados}>
            <Ic k="edit" />
            Editar meus dados
          </button>
        </PageBar>
      ) : (
        // "Voltar" sempre à esquerda do título, como na ficha do projeto (pacote 8).
        <div className="cab d-flex align-items-center gap-2 mb-3">
          <button className="btn btn-g" onClick={() => history.back()}>
            <Ic k="back" />
            Voltar
          </button>
          <h1>{u.nome}</h1>
        </div>
      )}

      {/* Faixa do topo (pacote 8): quem é e como falar com a pessoa. */}
      <section className="card pf-topo">
        <div className="pf-quem">
          {meu ? (
            <Avatar
              pessoa={u}
              tamanho="grande"
              className="av-troca"
              role="button"
              tabIndex={0}
              title="Trocar foto"
              onClick={() => setTrocandoFoto(true)}
              onKeyDown={e => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), setTrocandoFoto(true))}
            />
          ) : (
            <Avatar pessoa={u} tamanho="grande" />
          )}
          <div className="pf-nome">
            <h2>{u.nomeExibicao || u.nome}</h2>
            {rotuloCargo(u.cargoExibido) && <small className="fw-semibold">{rotuloCargo(u.cargoExibido)}</small>}
            {outrasAreas.length > 0 && <small>{outrasAreas.join(', ')}</small>}
            {!u.cargoExibido && !outrasAreas.length && <small>Sem área no momento</small>}
            {u.senioridade?.nome && <small>{u.senioridade.nome}</small>}
          </div>
          <Situacao s={u.status}>{rotuloStatus(u.status)}</Situacao>
        </div>
        <div className="pf-contato">
          <span className="pf-info-v">{u.email}</span>
          {telefone && (
            <span className="pf-info-v d-inline-flex align-items-center gap-1">
              {telefone}
              {botaoCopiar(telefone, 'telefone')}
            </span>
          )}
          {cartoes.length > 0 ? <CartoesDeLinks cartoes={cartoes} /> : meu && <small>Adicione seus links em Editar meus dados.</small>}
        </div>
      </section>

      <div className="pf-blocos">
        {/* Esquerda: o que a pessoa está fazendo. */}
        <div className="card card-body pf-bloco">
          <CartaoOcupacao key={codigo} codigo={codigo} inicial={ocupacaoAtual} />
          <Lista titulo="Projetos" itens={projetosAtuais} vazio="Nenhum projeto no momento." linha={projeto}>
            <small className="d-block pf-anteriores">
              {anteriores.length ? (
                <>
                  Anteriores:{' '}
                  {anteriores.map((x, n) => (
                    <span key={n}>
                      {n > 0 && ', '}
                      {x}
                    </span>
                  ))}
                </>
              ) : (
                'Nenhum projeto anterior.'
              )}
            </small>
          </Lista>
          <Lista
            titulo={`Capacitações (${horas(capacitacoes.horasCumpridas || 0)} cumpridas)`}
            itens={[...capacitacoes.proximas, ...capacitacoes.realizadas]}
            vazio="Nenhuma capacitação registrada."
            linha={capacitacao}
          />
          {itensBib ? (
            <Lista titulo="Biblioteca" itens={itensBib} vazio="Nenhum item na Biblioteca." linha={itemBiblioteca} />
          ) : (
            carregandoItens && (
              <section className="pf-sec">
                <h2>Biblioteca</h2>
                <Esqueleto />
              </section>
            )
          )}
        </div>

        {/* Direita: dados, áreas e preferências. */}
        <div className="card card-body pf-bloco">
          <section className="pf-sec">
            <h2>Dados</h2>
            <dl className="pf-dados">
              {info.map(([k, v, rotuloCopiar]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd className="pf-info-v">
                    {v}
                    {rotuloCopiar && botaoCopiar(v, rotuloCopiar)}
                  </dd>
                </div>
              ))}
            </dl>
            {u.bio && <p className="mt-3 mb-0">{u.bio}</p>}
          </section>
          <section className="pf-sec" data-ajuda="perfil-areas">
            <AreasPessoa
              periodos={periodos}
              trainee={periodoTrainee(u)}
              podeGerir={podeGerir}
              meu={meu}
              podePedir={meu && podePedirPeriodo}
              codigoPessoa={u.codigo}
              onMudou={aoMudarPeriodos}
            />
          </section>
          {meu && (
            <section className="pf-sec">
              <h2>Preferências</h2>
              <div data-ajuda="perfil-google">
                <CartaoGoogle />
              </div>
              <div data-ajuda="perfil-email">
                <InterruptorEmail key={codigo} inicial={u.avisosEmail} aoGravar={() => recarregar().catch(() => {})} />
              </div>
              <div className="d-flex flex-wrap gap-2 mt-3">
                <button className="btn btn-g btn-sm" onClick={() => setTrocandoFoto(true)}>
                  <Ic k="edit" />
                  Trocar foto
                </button>
                {u.foto && (
                  <button className="btn btn-g btn-sm" onClick={removerFoto}>
                    Remover foto
                  </button>
                )}
                <button className="btn btn-g btn-sm" onClick={reverAjuda}>
                  Rever as boas-vindas e os passeios
                </button>
              </div>
            </section>
          )}
        </div>
      </div>
      {trocandoFoto && <FotoModal aoFechar={() => setTrocandoFoto(false)} aoSalvo={aoMudarFoto} />}
    </>
  )
}
