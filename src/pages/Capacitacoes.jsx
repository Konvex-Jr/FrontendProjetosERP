import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import { TIPO, chip, fd, iso } from '../lib/utils'
import Situacao from '../components/Situacao'
import { textoVagasLivres } from '../lib/situacao'
import Ic from '../components/Icon'
import ActionMenu from '../components/ActionMenu'
import Markdown from '../components/Markdown'
import Anexos from '../components/Anexos'
import Avatar from '../components/Avatar'
import { PageBar, Prog, Seg, Stars } from '../components/Ui'
import alerts from '../lib/alerts'
import useCarregar from '../lib/useCarregar'
import Esqueleto from '../components/Esqueleto'
import { DIAS_SEMANA, mesDe, mudarMes, nomeDoMes, semanasDoMes } from '../lib/calendario'
import { SITUACAO, capacitacoes, horas, valoresCapacitacao } from '../services/capacitacoes'

/**
 * Capacitações (sessão 13, RF-070 a RF-073). Todos veem; a gestão cria, edita, exclui e anexa material;
 * a gestão ou quem ministra faz a chamada depois do início (sessão 28b); cada pessoa se inscreve e cancela até o início; só quem compareceu avalia.
 * A API diz o que cada pessoa pode fazer em cada capacitação (`pode*`).
 */

// Filtros e visão ficam na memória ao abrir a ficha e voltar.
let ultimos = { visao: 'lista', mes: '' }

const MARKDOWN = 'Aceita Markdown simples: ## título, - lista, **negrito** e [texto](https://...).'
const quando = c => `${fd(c.data)} às ${c.hora}, ${horas(c.duracao)}`
const SituacaoCapacitacao = ({ c }) => <Situacao s={c.situacao}>{SITUACAO[c.situacao]?.[0]}</Situacao>

function abrirForm({ D, form, item, aoSalvar }) {
  const pessoas = (D.u || [])
    .filter(u => u.ativo !== false || u.id === item?.instrutorId)
    .map(u => [u.id, u.nome])
    .sort((a, b) => a[1].localeCompare(b[1]))
  form(
    item ? 'Editar capacitação' : 'Nova capacitação',
    [
      { k: 'titulo', l: 'Título' },
      { k: 'codigoInstrutor', l: 'Quem ministra', o: [['', 'Escolha…'], ...pessoas] },
      { k: 'data', l: 'Data', t: 'date' },
      { k: 'hora', l: 'Início', t: 'time' },
      { k: 'duracaoHoras', l: 'Duração (horas)', h: 'Ex.: 1,5' },
      { k: 'tipo', l: 'Tipo', o: Object.entries(TIPO) },
      { k: 'sala', l: 'Sala ou local', h: 'Ex.: Lab 2 ou link do Meet.' },
      { k: 'vagas', l: 'Vagas', t: 'number' },
      { k: 'descricao', l: 'Descrição (opcional)', t: 'textarea', rows: 5, opt: 1, h: MARKDOWN },
    ],
    valoresCapacitacao(item),
    async v => {
      try {
        const salva = await capacitacoes.salvar(item?.id, v)
        alerts.toastSuccess(item ? 'Capacitação atualizada' : 'Capacitação criada', salva.titulo)
        await aoSalvar(salva)
      } catch (error) {
        await alerts.error('Não foi possível salvar', error.message)
        return false
      }
    },
    { largo: true },
  )
}

/** Inscrever, cancelar e excluir ficam aqui para a lista e a ficha usarem igual. */
function useAcoes(aoMudar) {
  const { me, recarregarCapacitacoes } = useApp()
  const depois = async () => {
    await aoMudar?.()
    recarregarCapacitacoes().catch(() => {})
  }
  const tentar = async (fn, ok, titulo) => {
    try {
      await fn()
      alerts.toastSuccess(ok, titulo)
      await depois()
    } catch (error) {
      await alerts.error('Não deu certo', error.message)
    }
  }
  return {
    inscrever: c => tentar(() => capacitacoes.inscrever(c.id), 'Inscrição feita', c.titulo),
    cancelar: async (c, pessoa) => {
      const outra = pessoa && pessoa.id !== me
      const ok = await alerts.confirm({
        title: outra ? `Tirar ${pessoa.nome} da capacitação?` : 'Cancelar inscrição?',
        text: c.titulo,
        confirmText: outra ? 'Tirar inscrição' : 'Cancelar inscrição',
        cancelText: 'Manter',
        danger: true,
      })
      if (ok) await tentar(() => capacitacoes.cancelar(c.id, pessoa?.id || me), 'Inscrição cancelada', c.titulo)
    },
    excluir: async (c, depoisDeExcluir) => {
      const ok = await alerts.confirm({
        title: 'Excluir capacitação?',
        text: `${c.titulo}. Inscrições, avaliações e material também saem.`,
        confirmText: 'Excluir',
        danger: true,
      })
      if (!ok) return
      try {
        await capacitacoes.excluir(c.id)
        alerts.toastSuccess('Capacitação excluída', c.titulo)
        recarregarCapacitacoes().catch(() => {})
        depoisDeExcluir?.()
      } catch (error) {
        await alerts.error('Não foi possível excluir', error.message)
      }
    },
  }
}

function Cartao({ c, abrir, acoes }) {
  const itens = [
    ['open', 'Ver detalhes', () => abrir(c.id)],
    ...(c.podeInscrever ? [['check', 'Inscrever-se', () => acoes.inscrever(c)]] : []),
    ...(c.podeCancelar ? [['x', 'Cancelar inscrição', () => acoes.cancelar(c), 1]] : []),
  ]
  const dia = new Date(c.data + 'T00:00')
    .toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' })
    .replace(/[.,]/g, '')
  return (
    <div className={'cc' + (c.inscrito ? ' me' : '') + (c.situacao === 'realizada' ? ' past' : '')} onClick={() => abrir(c.id)}>
      <div className="ct">
        <h3>
          <button type="button" className="abre">
            {c.titulo}
          </button>
        </h3>
        {c.inscrito && <span className={chip('ok')}>Inscrito</span>}
      </div>
      <div className="cmeta">
        <span>
          <Ic k="capacitacoes" />
          {dia}
        </span>
        <span>
          <Ic k="clock" />
          {c.hora}, {horas(c.duracao)}
        </span>
        <span>
          <Ic k="pin" />
          {c.sala}
        </span>
      </div>
      <small>Com {c.instrutor}</small>
      <div className="cf2">
        <small>
          {c.situacao === 'realizada' ? (
            c.avaliacoes ? (
              <>
                Nota {String(c.media).replace('.', ',')} ({c.avaliacoes})
              </>
            ) : (
              'Sem avaliações ainda'
            )
          ) : (
            <>
              {textoVagasLivres(c.vagas, c.totalInscritos)}
              {c.situacao === 'lotada' ? ', esgotada' : ''}
            </>
          )}
        </small>
        <span onClick={e => e.stopPropagation()}>
          <ActionMenu items={itens} />
        </span>
      </div>
    </div>
  )
}

/** Quantos dias faltam, em texto: "hoje", "amanhã" ou "daqui a N dias". */
function falta(data) {
  const dias = Math.round((new Date(data + 'T00:00') - new Date(iso(new Date()) + 'T00:00')) / 86400000)
  return dias <= 0 ? 'hoje' : dias === 1 ? 'amanhã' : `daqui a ${dias} dias`
}

/** As duas próximas capacitações em destaque (25/11), com a inscrição à vista. */
function Destaque({ c, abrir, acoes }) {
  const dia = new Date(c.data + 'T00:00')
    .toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' })
    .replace(/[.,]/g, '')
  return (
    <div className="cc cc-dest" onClick={() => abrir(c.id)}>
      <span className="cc-quando">
        {dia}, {falta(c.data)}
      </span>
      <div className="ct">
        <h3>
          <button type="button" className="abre">
            {c.titulo}
          </button>
        </h3>
        {c.inscrito && <span className={chip('ok')}>Inscrito</span>}
      </div>
      <div className="cmeta">
        <span>
          <Ic k="clock" />
          {c.hora}, {horas(c.duracao)}
        </span>
        <span>
          <Ic k="pin" />
          {c.sala}
        </span>
      </div>
      <small>Com {c.instrutor}</small>
      <div className="cf2">
        <small>
          {textoVagasLivres(c.vagas, c.totalInscritos)}
          {c.situacao === 'lotada' ? ', esgotada' : ''}
        </small>
        <span onClick={e => e.stopPropagation()}>
          {c.podeInscrever && (
            <button type="button" className="btn btn-g btn-sm" onClick={() => acoes.inscrever(c)}>
              Inscrever-se
            </button>
          )}
          {c.podeCancelar && (
            <button type="button" className="btn btn-g btn-sm" onClick={() => acoes.cancelar(c)}>
              Cancelar inscrição
            </button>
          )}
        </span>
      </div>
    </div>
  )
}

function Calendario({ lista, mes, setMes, abrir }) {
  const semanas = semanasDoMes(mes, lista)
  const doMes = lista.filter(c => mesDe(c.data) === mes)
  const hoje = iso(new Date())
  return (
    <div className="card card-body">
      <div className="d-flex align-items-center justify-content-between gap-2 mb-2">
        <button className="btn btn-g" aria-label="Mês anterior" onClick={() => setMes(mudarMes(mes, -1))}>
          <Ic k="back" />
        </button>
        <h2 className="m-0 text-center">{nomeDoMes(mes)}</h2>
        <button className="btn btn-g cal-prox" aria-label="Próximo mês" onClick={() => setMes(mudarMes(mes, 1))}>
          <Ic k="back" />
        </button>
      </div>
      {/* Grade com linhas (role="row", display: contents): o leitor de tela anda por semana e por dia. */}
      <div className="cal" role="grid" aria-label={nomeDoMes(mes)}>
        <div className="cal-r" role="row">
          {DIAS_SEMANA.map(d => (
            <div key={d} className="cal-h" role="columnheader">
              {d}
            </div>
          ))}
        </div>
        {semanas.map(s => (
          <div className="cal-r" role="row" key={s[0].data}>
            {s.map(d => (
              <div key={d.data} role="gridcell" className={'cal-d' + (d.doMes ? '' : ' fora') + (d.data === hoje ? ' hoje' : '')}>
                <span className="cal-n">{d.dia}</span>
                {d.eventos.map(c => (
                  <button
                    key={c.id}
                    type="button"
                    className={'cal-e ag-capacitacao' + (c.inscrito ? ' me' : '')}
                    title={`${c.hora} ${c.titulo}`}
                    onClick={() => abrir(c.id)}
                  >
                    <b>{c.hora}</b> {c.titulo}
                  </button>
                ))}
              </div>
            ))}
          </div>
        ))}
      </div>
      {/* No celular a grade vira agenda (responsive.css). */}
      <div className="cal-ag">
        {doMes.length ? (
          doMes.map(c => (
            <div className="ag" key={c.id} onClick={() => abrir(c.id)}>
              <span className={chip()}>{fd(c.data).slice(0, 5)}</span>
              <div>
                <button type="button" className="abre">
                  <b>{c.titulo}</b>
                </button>
                <small>
                  {c.hora}, {c.sala}
                </small>
              </div>
              {c.inscrito && <span className={chip('ok')}>Inscrito</span>}
            </div>
          ))
        ) : (
          <small>Nenhuma capacitação neste mês.</small>
        )}
      </div>
    </div>
  )
}

/**
 * Chave e busca das opções da lista (a lista em si vem dos dados globais). O menu
 * (src/lib/antecipar.js) usa as mesmas para buscar antes do clique.
 */
export function dadosDaTela() {
  return { chave: 'capacitacoes:opcoes', carregar: capacitacoes.opcoes }
}

function Lista() {
  const { D, form, go, recarregarCapacitacoes } = useApp()
  const telaOpcoes = dadosDaTela()
  const op = useCarregar(telaOpcoes.carregar, [], { chave: telaOpcoes.chave }).dados || { podeGerir: false }
  // A lista já vem nos dados globais (mesmo formato de capacitacoes.listar()); salvar recarrega pelo contexto.
  const [f, setF] = useState(ultimos)
  const set = (k, v) => setF(o => (ultimos = { ...o, [k]: v }))
  const acoes = useAcoes(recarregarCapacitacoes)
  // A lista aparece na hora com D.k, mas ele só muda quando esta tela ou o refresh o recarregam:
  // criar, editar, presença, avaliação e anexos (feitos na ficha) ou mudanças de outras pessoas.
  // Por isso, ao abrir, busca de novo por trás, como as telas com chave.
  useEffect(() => {
    recarregarCapacitacoes().catch(() => {})
    // Só ao abrir: a função muda a cada render do contexto e repetiria a busca sem parar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const abrir = id => go('capacitacoes', id)
  const todas = D.k || []
  // Sem filtros (25/11): todas aparecem, as duas próximas em destaque, depois as outras próximas e as realizadas.
  const lista = todas
  // Mês local: toISOString (UTC) abriria o mês seguinte no último dia do mês, depois das 21h.
  const mes = f.mes || mesDe(iso(new Date()))
  const futuras = lista.filter(c => c.situacao !== 'realizada')
  const destaques = futuras.slice(0, 2),
    proximas = futuras.slice(2)
  const realizadas = lista.filter(c => c.situacao === 'realizada').reverse()
  const secao = (titulo, itens) =>
    itens.length > 0 && (
      <>
        <div className="sec">
          <h2>{titulo}</h2>
          <span className={chip()}>{itens.length}</span>
        </div>
        <div className="row g-3 mb-2">
          {itens.map(c => (
            <div key={c.id} className="col-md-6 col-xl-4">
              <Cartao c={c} abrir={abrir} acoes={acoes} />
            </div>
          ))}
        </div>
      </>
    )
  const vazio =
    'Nenhuma capacitação cadastrada ainda. ' + (op.podeGerir ? 'Use “Nova capacitação”.' : 'Quando a gestão marcar uma, ela aparece aqui.')
  return (
    <>
      <PageBar title="Capacitações">
        {op.podeGerir && (
          <button
            className="btn btn-primary"
            data-ajuda="nova-capacitacao"
            onClick={() => abrirForm({ D, form, aoSalvar: c => abrir(c.id) })}
          >
            <Ic k="plus" />
            Nova capacitação
          </button>
        )}
      </PageBar>
      <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3" data-ajuda="visoes-capacitacoes">
        <Seg
          junto
          rotulo="Visão"
          items={[
            ['lista', 'Lista'],
            ['calendario', 'Calendário'],
          ]}
          value={f.visao}
          onChange={v => set('visao', v)}
        />
      </div>
      {f.visao === 'calendario' ? (
        <Calendario lista={lista} mes={mes} setMes={m => set('mes', m)} abrir={abrir} />
      ) : todas.length ? (
        <>
          {destaques.length > 0 && (
            <div className="row g-3 mb-2">
              {destaques.map(c => (
                <div key={c.id} className="col-md-6">
                  <Destaque c={c} abrir={abrir} acoes={acoes} />
                </div>
              ))}
            </div>
          )}
          {secao('Próximas', proximas)}
          {secao('Já realizadas', realizadas)}
        </>
      ) : (
        <div className="card card-body">
          <small>{vazio}</small>
        </div>
      )}
    </>
  )
}

const Secao = ({ titulo, children }) => (
  <div className="kc-s">
    <h3 className="h6 fw-bold">{titulo}</h3>
    {children}
  </div>
)

/** Chamada (sessão 28b): lista como a de escola, com foto ou iniciais; gestão ou quem ministra marca. */
function Presenca({ c, aoMudar }) {
  const [marcados, setMarcados] = useState(() => new Set(c.inscritos.filter(i => i.presente).map(i => i.id)))
  const [salvando, setSalvando] = useState(false)
  const alternar = id =>
    setMarcados(s => {
      const n = new Set(s)
      n.has(id) ? n.delete(id) : n.add(id)
      return n
    })
  const salvar = async () => {
    setSalvando(true)
    try {
      await capacitacoes.marcarPresencas(c.id, [...marcados])
      alerts.toastSuccess('Chamada salva', `${marcados.size} de ${c.inscritos.length} presentes`)
      await aoMudar()
    } catch (error) {
      await alerts.error('Não foi possível salvar a chamada', error.message)
    } finally {
      setSalvando(false)
    }
  }
  const ordenados = [...c.inscritos].sort((a, b) => a.nome.localeCompare(b.nome))
  return (
    <>
      <div className="d-flex flex-wrap gap-2 mb-2">
        <button type="button" className="btn btn-g btn-sm" onClick={() => setMarcados(new Set(c.inscritos.map(i => i.id)))}>
          Todos presentes
        </button>
        <button type="button" className="btn btn-g btn-sm" onClick={() => setMarcados(new Set())}>
          Limpar
        </button>
        <span className="ms-auto align-self-center">
          <b>{marcados.size}</b> de {c.inscritos.length} presentes
        </span>
      </div>
      <ul className="chamada" aria-label="Chamada">
        {ordenados.map(i => {
          const presente = marcados.has(i.id)
          return (
            <li key={i.id}>
              <button
                type="button"
                className={'chamada-l' + (presente ? ' sim' : '')}
                aria-pressed={presente}
                onClick={() => alternar(i.id)}
              >
                <Avatar pessoa={i} />
                <span className="chamada-n">{i.nome}</span>
                <span className="chamada-s">{presente ? 'Presente' : 'Ausente'}</span>
              </button>
            </li>
          )
        })}
      </ul>
      <button className="btn btn-primary mt-2" disabled={salvando} onClick={salvar}>
        <Ic k="check" />
        {salvando ? 'Salvando…' : 'Salvar chamada'}
      </button>
    </>
  )
}

function Inscritos({ c, aoMudar, acoes }) {
  const { D, form } = useApp()
  const inscrever = () => {
    const ja = new Set(c.inscritos.map(i => i.id))
    const opcoes = (D.u || [])
      .filter(u => u.status === 'ativo' && !ja.has(u.id))
      .map(u => [u.id, u.nome])
      .sort((a, b) => a[1].localeCompare(b[1]))
    if (!opcoes.length) return alerts.error('Ninguém para inscrever', 'Todas as pessoas ativas já estão inscritas.')
    form('Inscrever pessoa', [{ k: 'pessoa', l: 'Pessoa', o: opcoes }], { pessoa: opcoes[0][0] }, async v => {
      try {
        await capacitacoes.inscrever(c.id, v.pessoa)
        alerts.toastSuccess('Pessoa inscrita')
        await aoMudar()
      } catch (error) {
        await alerts.error('Não foi possível inscrever', error.message)
        return false
      }
    })
  }
  return (
    <>
      {c.podeFazerChamada && c.inscritos.length > 0 ? (
        <Presenca key={c.inscritos.map(i => i.id + i.presente).join()} c={c} aoMudar={aoMudar} />
      ) : c.inscritos.length ? (
        <div className="kc-tags">
          {c.inscritos.map(i => (
            <span key={i.id} className={chip(i.presente === true ? 'ok' : '')}>
              {i.nome}
              {i.presente === true ? ', presente' : i.presente === false ? ', faltou' : ''}
              {c.podeGerir && (
                <button type="button" className="dots ms-1" aria-label={`Tirar ${i.nome}`} onClick={() => acoes.cancelar(c, i)}>
                  <Ic k="x" />
                </button>
              )}
            </span>
          ))}
        </div>
      ) : (
        <small className="d-block">Ninguém inscrito ainda.</small>
      )}
      {c.podeGerir && (
        <button className="btn btn-g mt-2" onClick={inscrever}>
          <Ic k="plus" />
          Inscrever pessoa
        </button>
      )}
    </>
  )
}

function Avaliar({ c, aoMudar }) {
  const inicial = c.minhaAvaliacao || { nota: 0, bom: '', melhorar: '' }
  const [v, setV] = useState({ nota: inicial.nota, bom: inicial.bom || '', melhorar: inicial.melhorar || '' })
  const set = (k, x) => setV(o => ({ ...o, [k]: x }))
  const enviar = async e => {
    e.preventDefault()
    try {
      await capacitacoes.avaliar(c.id, v)
      alerts.toastSuccess('Avaliação salva', 'Obrigado!')
      await aoMudar()
    } catch (error) {
      await alerts.error('Não foi possível salvar a avaliação', error.message)
    }
  }
  return (
    <form onSubmit={enviar} style={{ maxWidth: 520 }}>
      <div className="form-label">Sua nota</div>
      <Stars n={v.nota} set={n => set('nota', n)} />
      <label className="form-label w-100 mt-3 mb-2">
        O que funcionou bem?
        <textarea className="form-control mt-1" rows={2} value={v.bom} onChange={e => set('bom', e.target.value)} />
      </label>
      <label className="form-label w-100 mb-2">
        O que pode melhorar?
        <textarea className="form-control mt-1" rows={2} value={v.melhorar} onChange={e => set('melhorar', e.target.value)} />
      </label>
      <button className="btn btn-primary" disabled={!v.nota}>
        {c.minhaAvaliacao ? 'Atualizar avaliação' : 'Enviar avaliação'}
      </button>
    </form>
  )
}

function Avaliacoes({ c }) {
  const { dados } = useCarregar(() => capacitacoes.avaliacoes(c.id), [c.id, c.avaliacoes, c.media], {
    chave: `capacitacao:${c.id}:avaliacoes`,
  })
  if (!dados) return <Esqueleto linhas={2} />
  if (!dados.length) return <small>Nenhuma avaliação ainda.</small>
  return dados.map((a, i) => (
    <div className="fbk" key={a.usuario?.codigo || i}>
      <div className="d-flex justify-content-between gap-2">
        <b>{a.usuario?.nome || 'Participante'}</b>
        <Stars n={a.nota} />
      </div>
      {a.bom && (
        <p className="mt-2 mb-0">
          <small>O que funcionou</small>
          <br />
          {a.bom}
        </p>
      )}
      {a.melhorar && (
        <p className="mt-2 mb-0">
          <small>O que melhorar</small>
          <br />
          {a.melhorar}
        </p>
      )}
    </div>
  ))
}

function Ficha({ id }) {
  const { D, form, go } = useApp()
  const { dados: c, carregando, recarregar } = useCarregar(() => capacitacoes.buscar(id), [id], { chave: `capacitacao:${id}` })
  const acoes = useAcoes(recarregar)
  const voltar = (
    <button className="btn btn-g" onClick={() => go('capacitacoes')}>
      <Ic k="back" />
      Voltar
    </button>
  )
  if (!c)
    return (
      <>
        <PageBar title="Capacitações" sub={carregando ? '' : 'Capacitação não encontrada. Ela pode ter sido excluída.'}>
          {voltar}
        </PageBar>
        {carregando && <Esqueleto />}
      </>
    )
  const comecou = c.situacao === 'realizada'
  return (
    <>
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <div className="cab d-flex align-items-center gap-2">
          {voltar}
          <h1>{c.titulo}</h1>
          <SituacaoCapacitacao c={c} />
        </div>
        <div className="d-flex flex-wrap gap-2">
          {c.podeInscrever && (
            <button className="btn btn-primary" onClick={() => acoes.inscrever(c)}>
              <Ic k="check" />
              Inscrever-se
            </button>
          )}
          {c.podeCancelar && (
            <button className="btn btn-g" onClick={() => acoes.cancelar(c)}>
              <Ic k="x" />
              Cancelar inscrição
            </button>
          )}
          {c.podeGerir && (
            <>
              <button className="btn btn-g" onClick={() => abrirForm({ D, form, item: c, aoSalvar: recarregar })}>
                <Ic k="edit" />
                Editar
              </button>
              <button className="btn btn-g" onClick={() => acoes.excluir(c, () => go('capacitacoes'))}>
                <Ic k="trash" />
                Excluir
              </button>
            </>
          )}
        </div>
      </div>
      <div className="card card-body kc">
        <div className="kc-m">
          <span>
            <Ic k="clock" />
            {quando(c)}
          </span>
          <span>
            <Ic k="pin" />
            {c.sala}
          </span>
          <span>
            <Ic k="perfil" />
            Com {c.instrutor}
          </span>
          <span className={chip('tp-' + c.tipo)}>{TIPO[c.tipo]}</span>
          {c.inscrito && (
            <span className={chip('ok')}>
              {c.presente === true ? 'Você compareceu' : c.presente === false ? 'Faltou' : 'Você está inscrito'}
            </span>
          )}
        </div>
        <div style={{ maxWidth: 420 }}>
          <Prog v={c.vagas ? (c.totalInscritos / c.vagas) * 100 : 0} />
          <small>{textoVagasLivres(c.vagas, c.totalInscritos)}</small>
        </div>
        <Secao titulo="Descrição">{c.descricao.trim() ? <Markdown texto={c.descricao} /> : <small>Sem descrição.</small>}</Secao>
        {(c.anexos.length > 0 || c.podeGerir) && (
          <Secao titulo="Material">
            <Anexos dono="capacitacoes" codigo={c.id} lista={c.anexos} podeAlterar={c.podeGerir} aoMudar={recarregar} />
          </Secao>
        )}
        {c.verInscritos && (
          <Secao
            titulo={
              c.podeFazerChamada && c.totalInscritos > 0 ? `Chamada (${c.totalInscritos} inscritos)` : `Inscritos (${c.totalInscritos})`
            }
          >
            <Inscritos c={c} aoMudar={recarregar} acoes={acoes} />
          </Secao>
        )}
        <Secao titulo="Avaliação">
          <div className="d-flex align-items-center gap-2 mb-2">
            {c.avaliacoes ? (
              <>
                <Stars n={Math.round(c.media)} />
                <b>{String(c.media).replace('.', ',')}</b>
                <small>
                  ({c.avaliacoes} {c.avaliacoes === 1 ? 'avaliação' : 'avaliações'})
                </small>
              </>
            ) : (
              <small>{comecou ? 'Nenhuma avaliação ainda.' : 'A avaliação abre depois da capacitação, para quem comparecer.'}</small>
            )}
          </div>
          {c.podeAvaliar && <Avaliar key={c.minhaAvaliacao?.nota ?? 0} c={c} aoMudar={recarregar} />}
          {comecou && c.inscrito && !c.podeAvaliar && (
            <small className="d-block">
              {c.presente === false
                ? 'Sua presença não foi marcada na chamada; por isso a avaliação não está disponível.'
                : 'Assim que a chamada marcar sua presença, você poderá avaliar.'}
            </small>
          )}
        </Secao>
        {c.podeVerAvaliacoes && comecou && (
          <Secao titulo={c.podeGerir ? 'Avaliações individuais' : 'Avaliações individuais (sem nome)'}>
            <Avaliacoes c={c} />
          </Secao>
        )}
      </div>
    </>
  )
}

/** /capacitacoes mostra a lista (ou o calendário); /capacitacoes/:id, a ficha. */
export default function Capacitacoes() {
  const { id } = useParams()
  return id ? <Ficha id={id} /> : <Lista />
}
