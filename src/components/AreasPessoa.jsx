import { useApp } from '../context/AppContext'
import { fd, iso } from '../lib/utils'
import { cargosQuePodeDar, erroDatas, erroTroca, rotuloArea, separarPeriodos } from '../lib/periodos'
import { configuracoes, pessoas } from '../services/pessoas'
import alerts from '../lib/alerts'
import Ic from './Icon'
import Situacao from './Situacao'
import PedidosPeriodo from './PedidosPeriodo'

const dataISO = s => (s ? s.slice(0, 10) : '')

/**
 * Seção "Áreas e cargos" do perfil (sessão 23a): períodos atuais em cima, anteriores embaixo.
 * Com `podeGerir` (vem da API), a gestão adiciona, corrige, encerra e exclui períodos.
 * No próprio perfil (`meu`), quem não gere os próprios períodos pede a inclusão de um período passado (34a).
 */
export default function AreasPessoa({ periodos, podeGerir, codigoPessoa, onMudou, trainee, meu, podePedir }) {
  const { form, cargo: meuCargo } = useApp()
  const { atuais, anteriores } = separarPeriodos(periodos)
  const hoje = iso(new Date())

  const gravar = async (acao, sucesso) => {
    try {
      await acao()
      alerts.toastSuccess(sucesso)
      await onMudou()
    } catch (error) {
      alerts.error('Não foi possível salvar', error.message)
      return false
    }
  }

  // A janela mostra só áreas e cargos ativos, mais os que o período já tem (podem ter sido desativados).
  const abrir = async p => {
    let areas, cargos
    try {
      ;[areas, cargos] = await Promise.all([configuracoes.areas(), configuracoes.cargos()])
    } catch (error) {
      alerts.error('Não foi possível carregar as áreas', error.message)
      return
    }
    const areasOk = areas.filter(a => a.ativa || a.codigo === p?.area.codigo)
    // Só cargos abaixo do de quem lança (33d: a API recusava com mensagem); o do período em edição fica.
    const cargosOk = cargosQuePodeDar(cargos, meuCargo, p?.cargo?.codigo).filter(c => c.ativo || c.codigo === p?.cargo?.codigo)
    if (!areasOk.length) {
      alerts.error('Nenhuma área ativa', 'Cadastre ou reative uma área em Configurações antes de lançar períodos.')
      return
    }
    form(
      p ? 'Editar período' : 'Adicionar período',
      [
        { k: 'codigoArea', l: 'Área', o: areasOk.map(a => [a.codigo, a.nome]) },
        { k: 'codigoCargo', l: 'Cargo', o: [['', 'Sem cargo'], ...cargosOk.map(c => [c.codigo, c.nome])], opt: true },
        { k: 'inicio', l: 'Início', t: 'date', max: hoje },
        { k: 'fim', l: 'Fim', t: 'date', max: hoje, opt: true, h: 'Deixe em branco se a pessoa continua na área.' },
      ],
      p
        ? {
            codigoArea: p.area.codigo,
            codigoCargo: p.cargo?.codigo || '',
            inicio: dataISO(p.inicio),
            fim: dataISO(p.fim),
          }
        : { codigoArea: areasOk[0]?.codigo || '', codigoCargo: '', inicio: '', fim: '' },
      v => {
        const erro = erroDatas(v, hoje)
        if (erro) {
          alerts.error('Confira as datas', erro)
          return false
        }
        return p
          ? gravar(() => pessoas.editarPeriodo(codigoPessoa, p.codigo, v), 'Período atualizado')
          : gravar(() => pessoas.criarPeriodo(codigoPessoa, v), 'Período adicionado')
      },
    )
  }

  const encerrar = p =>
    form(
      `Encerrar ${rotuloArea(p)}`,
      [{ k: 'fim', l: 'Saiu da área em', t: 'date', max: hoje, h: 'O dia em que a pessoa deixou a área (não pode ser no futuro).' }],
      { fim: hoje },
      v => {
        const corpo = { codigoArea: p.area.codigo, codigoCargo: p.cargo?.codigo || '', inicio: dataISO(p.inicio), fim: v.fim }
        const erro = erroDatas(corpo, hoje)
        if (erro) {
          alerts.error('Confira a data', erro)
          return false
        }
        return gravar(() => pessoas.editarPeriodo(codigoPessoa, p.codigo, corpo), 'Período encerrado')
      },
    )

  // Promoção (32a): o período atual termina na data e outro, na mesma área com o cargo novo, começa nela.
  const trocar = async p => {
    let cargos
    try {
      cargos = await configuracoes.cargos()
    } catch (error) {
      alerts.error('Não foi possível carregar os cargos', error.message)
      return
    }
    // Do mais alto ao mais baixo; sugere o logo acima do atual (o caso comum é a promoção).
    const outros = cargosQuePodeDar(cargos, meuCargo)
      .filter(c => c.ativo && c.codigo !== p.cargo?.codigo)
      .sort((a, b) => (a.posicao ?? 99) - (b.posicao ?? 99))
    if (!outros.length && !p.cargo) {
      alerts.error('Nenhum cargo para dar', 'Você só dá cargos abaixo do seu, e não há outro cargo ativo abaixo dele.')
      return
    }
    const atual = cargos.find(c => c.codigo === p.cargo?.codigo)?.posicao ?? 99
    const sugerido = [...outros].reverse().find(c => (c.posicao ?? 99) < atual) || outros[0]
    const dia = new Date(dataISO(p.inicio) + 'T12:00:00')
    dia.setDate(dia.getDate() + 1)
    form(
      `Trocar o cargo em ${p.area.nome}`,
      [
        { k: 'codigoCargo', l: 'Novo cargo', o: [...(p.cargo ? [['', 'Sem cargo']] : []), ...outros.map(c => [c.codigo, c.nome])] },
        {
          k: 'data',
          l: 'A partir de',
          t: 'date',
          min: iso(dia),
          max: hoje,
          h: `O período atual (${p.cargo?.nome || 'sem cargo'}) fica no histórico até essa data.`,
        },
      ],
      { codigoCargo: sugerido?.codigo || '', data: hoje },
      v => {
        const erro = erroTroca(v, p, hoje)
        if (erro) {
          alerts.error('Confira a troca', erro)
          return false
        }
        return gravar(() => pessoas.trocarCargo(codigoPessoa, p.codigo, v), 'Cargo trocado')
      },
    )
  }

  const excluir = async p => {
    const ok = await alerts.confirm({
      title: 'Excluir este período?',
      text: `${rotuloArea(p)}, desde ${fd(p.inicio)}. Use para lançamentos errados; para registrar a saída da área, prefira Encerrar.`,
      confirmText: 'Excluir',
      danger: true,
    })
    if (ok) await gravar(() => pessoas.excluirPeriodo(codigoPessoa, p.codigo), 'Período excluído')
  }

  const linha = p => (
    <div className="ag periodo" key={p.codigo}>
      <div>
        <b>{rotuloArea(p)}</b>
        <small>
          desde {fd(p.inicio)}
          {p.fim ? ` até ${fd(p.fim)}` : ''}
        </small>
      </div>
      {!p.fim && <Situacao cor="verde">Atual</Situacao>}
      {podeGerir && (
        <div className="periodo-acoes">
          <button className="btn btn-g btn-sm" title="Editar" aria-label={`Editar ${rotuloArea(p)}`} onClick={() => abrir(p)}>
            <Ic k="edit" />
          </button>
          {/* Período que começou hoje não pode terminar hoje (fim > início): o caminho é excluir. */}
          {!p.fim && dataISO(p.inicio) < hoje && (
            <>
              <button className="btn btn-g btn-sm" onClick={() => trocar(p)}>
                Trocar cargo
              </button>
              <button className="btn btn-g btn-sm" onClick={() => encerrar(p)}>
                Encerrar
              </button>
            </>
          )}
          <button className="btn btn-g btn-sm" title="Excluir" aria-label={`Excluir ${rotuloArea(p)}`} onClick={() => excluir(p)}>
            <Ic k="trash" />
          </button>
        </div>
      )}
    </div>
  )

  // Sem cartão próprio (pacote 8): mora no bloco da direita do perfil, que já é o cartão.
  return (
    <>
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
        <h2 className="mb-0">Áreas e cargos</h2>
        {podeGerir && (
          <button className="btn btn-g btn-sm" onClick={() => abrir(null)}>
            <Ic k="plus" />
            Adicionar período
          </button>
        )}
      </div>
      {trainee && (
        <div className="ag periodo">
          <div>
            <b>Trainee</b>
            <small>
              {fd(trainee.inicio)} a {trainee.fim ? fd(trainee.fim) : 'até hoje'}
            </small>
          </div>
        </div>
      )}
      {atuais.length ? atuais.map(linha) : <small>Sem área no momento.</small>}
      {anteriores.length > 0 && (
        <>
          <h3 className="pf-sub">Anteriores</h3>
          {anteriores.map(linha)}
        </>
      )}
      <PedidosPeriodo codigoPessoa={codigoPessoa} ver={Boolean(meu || podeGerir)} podePedir={Boolean(podePedir)} onMudou={onMudou} />
    </>
  )
}
