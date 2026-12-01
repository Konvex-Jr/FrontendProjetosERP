import { useCallback, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useApp } from '../context/AppContext'
import useCarregar from '../lib/useCarregar'
import alerts from '../lib/alerts'
import { comFase, hojeEmSaoPaulo, montarCronograma, moverFase, pausasNoTrecho, semFase, trechoNaGrade } from '../lib/cronograma'
import { pausas as servicoPausas } from '../services/pausas'
import { comFeriadosNacionais } from '../lib/feriados'
import { daTarefa, faixas } from '../lib/requisitos'
import ActionMenu from './ActionMenu'
import abrirFase from './FasesModal'
import Ic from './Icon'
import Esqueleto from './Esqueleto'
import CronogramaImpressao from './CronogramaImpressao'
import { cartoesResumo, curta, longa } from '../lib/cronogramaImpressao'
import CampoData from './CampoData'

/** Largura de uma semana na grade, em px (o CSS usa a mesma em `--cr-sem`). */
const SEMANA = 44
const STATUS = { pendente: 'A fazer', andamento: 'Em andamento', analise: 'Em análise', concluida: 'Concluído' }
const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
// Colunas antes do calendário (nº, Tarefa, Pronto quando, Início, Prazo limite, Status) e depois dele (como na planilha).
const COLUNAS_ESQUERDA = 6
const COLUNAS_DIREITA = 7

const dia = s => (s ? String(s).slice(0, 10) : null)
const semana = s => DIAS[new Date(`${s}T00:00:00Z`).getUTCDay()]
const horas = n => (Number(n) > 0 ? Number(n).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) : '—')

/** Cartões do topo (como a planilha da Konvex): marcos, folga, esforço e equipe. */
function Resumo({ c }) {
  return (
    <div className="cr-resumo">
      {cartoesResumo(c).map(k => (
        <div className={'cr-card' + (k.tipo ? ' cr-' + k.tipo : '')} key={k.rotulo}>
          <span>{k.rotulo}</span>
          <b>{k.valor}</b>
          {k.nota && <small>{k.nota}</small>}
        </div>
      ))}
    </div>
  )
}

/** Botão "PDF" com a escolha da versão (Visão geral para o cliente ou Detalhado). */
function BotaoPdf({ gerar }) {
  const [aberto, setAberto] = useState(false)
  const escolher = v => {
    setAberto(false)
    gerar(v)
  }
  return (
    <div
      className="cr-pdf"
      onKeyDown={e => e.key === 'Escape' && setAberto(false)}
      onBlur={e => !e.currentTarget.contains(e.relatedTarget) && setAberto(false)}
    >
      <button className="btn btn-g" aria-haspopup="menu" aria-expanded={aberto} onClick={() => setAberto(v => !v)}>
        <Ic k="download" />
        PDF
      </button>
      {aberto && (
        <div className="cr-pdf-menu" role="menu">
          <button role="menuitem" autoFocus onClick={() => escolher('geral')}>
            <b>Visão geral</b>
            <small>Para o cliente: fases, marcos e datas</small>
          </button>
          <button role="menuitem" onClick={() => escolher('detalhado')}>
            <b>Detalhado</b>
            <small>Todas as tarefas da grade</small>
          </button>
        </div>
      )}
    </div>
  )
}

/**
 * Células vazias à direita do calendário, uma por coluna (sem colSpan): as três últimas são .cr-opc, que somem no
 * celular junto com Perfil, Depende de e Responsáveis do cabeçalho. `sem` = quantas das primeiras a linha já desenhou.
 */
function CelulasDireita({ sem = 0 }) {
  return Array.from({ length: COLUNAS_DIREITA - sem }, (_, i) => (
    <td key={i} className={i + sem >= COLUNAS_DIREITA - 4 ? 'cr-opc' : undefined} />
  ))
}

/** Barra de um trecho no calendário, com as datas e o trecho em pausa mais claro. */
function Barra({ primeira, inicio, fim, pausas, fase }) {
  if (!inicio || !fim) return null
  const { de, ate } = trechoNaGrade(primeira, inicio, fim)
  const largura = Math.max(ate - de, 1 / 7) * SEMANA
  const claros = fase ? [] : pausasNoTrecho(inicio, fim, pausas)
  return (
    <div
      className={'cr-barra' + (fase ? ' cr-barra-fase' : '')}
      style={{ left: de * SEMANA, width: largura }}
      title={`${longa(inicio)} a ${longa(fim)}`}
    >
      {claros.map(p => {
        const t = trechoNaGrade(primeira, p.inicio, p.fim)
        return <i key={p.inicio} className="cr-claro" style={{ left: (t.de - de) * SEMANA, width: (t.ate - t.de) * SEMANA }} />
      })}
      {!fase && largura >= 2 * SEMANA && <span className="cr-d1">{curta(inicio)}</span>}
      {!fase && largura >= SEMANA - 4 && <span className="cr-d2">{curta(fim)}</span>}
    </div>
  )
}

/** Semanas do calendário de uma linha; a 1ª leva a barra e a linha de hoje (posicionadas sobre as demais). */
function Calendario({ semanas, hoje, children }) {
  const primeira = semanas[0]?.segunda
  const h = primeira && hoje ? trechoNaGrade(primeira, hoje, hoje) : null
  const mostraHoje = h && h.de >= 0 && h.de <= semanas.length
  return semanas.map((s, i) => (
    <td key={s.segunda} className={'cr-sem' + (i === 0 ? ' cr-sem0' : '') + (s.pausa ? ' cr-pau' : '')}>
      {i === 0 && (
        <div className="cr-camada">
          {mostraHoje && <i className="cr-hoje" style={{ left: (h.de + 1 / 14) * SEMANA }} />}
          {children}
        </div>
      )}
    </td>
  ))
}

/** "+ Adicionar tarefa" dentro da fase: título, início e prazo; Enter grava e a linha continua aberta. */
function LinhaRapida({ faseId, nomeFase, criar, semanas }) {
  const [aberta, setAberta] = useState(false)
  const [v, setV] = useState({ titulo: '', inicio: '', fim: '' })
  const [gravando, setGravando] = useState(false)
  const titulo = useRef(null)
  const idForm = useId()
  const enviar = async e => {
    e.preventDefault()
    if (gravando) return
    if (!v.titulo.trim() || !v.inicio || !v.fim) return alerts.error('Faltam dados', 'Preencha o título, o início e o prazo.')
    if (v.fim < v.inicio) return alerts.error('Datas trocadas', 'O prazo não pode ser antes do início.')
    setGravando(true)
    const ok = await criar({ titulo: v.titulo.trim(), inicio: v.inicio, fim: v.fim, faseId })
    setGravando(false)
    if (ok !== false) setV(x => ({ ...x, titulo: '' }))
    titulo.current?.focus()
  }
  return (
    <tr className="cr-rapida">
      {/* O formulário fica na coluna Tarefa (fixa ao rolar); datas e botões ligam-se a ele pelo atributo `form`. */}
      <td className="cr-n cr-fixa" />
      <td className="cr-tarefa cr-fixa cr-rapida-td">
        {aberta ? (
          <form id={idForm} onSubmit={enviar} aria-label={`Nova tarefa em ${nomeFase}`}>
            <input
              ref={titulo}
              autoFocus
              className="form-control form-control-sm"
              aria-label="Título da nova tarefa"
              placeholder="O que fazer"
              maxLength={200}
              value={v.titulo}
              onChange={e => setV(x => ({ ...x, titulo: e.target.value }))}
            />
          </form>
        ) : (
          <button type="button" className="btn btn-g btn-sm" onClick={() => setAberta(true)}>
            <Ic k="plus" />
            Adicionar tarefa
          </button>
        )}
      </td>
      {/* Span de 3 + uma célula .cr-opc no fim: no celular .cr-opc some e a linha segue com as colunas do cabeçalho. */}
      <td colSpan={COLUNAS_ESQUERDA - 3} className="cr-rapida-td">
        {aberta && (
          <div className="cr-rapida-form">
            <CampoData
              form={idForm}
              className="form-control form-control-sm"
              aria-label="Início da nova tarefa"
              value={v.inicio}
              onChange={e => setV(x => ({ ...x, inicio: e.target.value }))}
            />
            <CampoData
              form={idForm}
              className="form-control form-control-sm"
              aria-label="Prazo da nova tarefa"
              min={v.inicio || undefined}
              value={v.fim}
              onChange={e => setV(x => ({ ...x, fim: e.target.value }))}
            />
            <button form={idForm} className="btn btn-primary btn-sm" disabled={gravando}>
              {gravando ? 'Gravando…' : 'Adicionar'}
            </button>
            <button type="button" className="btn btn-g btn-sm" onClick={() => setAberta(false)}>
              Fechar
            </button>
          </div>
        )}
      </td>
      <td className="cr-opc" />
      {semanas.map(s => (
        <td key={s.segunda} className={'cr-sem' + (s.pausa ? ' cr-pau' : '')} />
      ))}
      <CelulasDireita />
    </tr>
  )
}

/**
 * Cronograma do projeto (sessão 33a): resumo, grade por semana com as fases e a linha rápida.
 * `projeto` é o da API; `membros` os códigos da equipe atual; `tarefas` todas as do projeto fora da lixeira
 * (inclusive arquivadas); `gente` as pessoas (senioridade do Perfil). `papel` decide quem organiza as fases
 * e cria tarefas pela linha rápida (`organiza`, 33b: o cronograma é do líder e da gestão; os demais só consultam). `gravarFases(lista)` grava a lista inteira e recarrega
 * (409 `CRONOGRAMA_MUDOU` já recarregado); `criarRapida(dados)` cria a tarefa e devolve false se falhou.
 */
export default function Cronograma({ projeto, membros, fases, tarefas, gente, papel, abrir, gravarFases, criarRapida, requisitos = [] }) {
  const { form, me } = useApp()
  const { dados: cadastradas } = useCarregar(() => servicoPausas.listar(), [me], { chave: `pausas:${me}` })
  // Versão do PDF sendo impressa ('geral' | 'detalhado'); o documento só existe enquanto imprime.
  const [pdf, setPdf] = useState(null)
  const fecharPdf = useCallback(() => setPdf(null), [])
  if (!fases || !cadastradas) return <Esqueleto />

  const hoje = hojeEmSaoPaulo()
  // Feriados nacionais (33b) do ano do início ao ano seguinte ao último dia que a grade pode mostrar.
  const ano = s => Number(String(s || hoje).slice(0, 4))
  const ultimo = [projeto.dataFim, hoje, ...tarefas.map(t => t.fim)].filter(Boolean).reduce((m, s) => Math.max(m, ano(s)), 0)
  const pausas = comFeriadosNacionais(cadastradas, Math.min(ano(projeto.dataInicio), ano(hoje)), ultimo + 1)
  const c = montarCronograma({
    projeto: { inicio: projeto.dataInicio, fim: projeto.dataFim, membros },
    fases,
    tarefas,
    pausas,
    gente,
    hoje,
  })
  const semanas = c.semanas
  const primeira = semanas[0]?.segunda
  const organiza = papel.organiza
  // Sem nenhuma fase nem tarefa, a grade mostra só o "Sem fase" com a linha rápida.
  const grupos = c.grupos.length ? c.grupos : [{ fase: null, inicio: null, fim: null, progresso: null, tarefas: [] }]

  const gravar = async (lista, sucesso) => {
    try {
      await gravarFases(lista)
      alerts.toastSuccess(sucesso)
    } catch (e) {
      if (e.status === 409)
        alerts.info('O cronograma mudou', 'Outra pessoa mudou as fases. A tela foi recarregada: confira e tente de novo.')
      else alerts.error('Não foi possível salvar', e.message)
      return e.status === 409 ? undefined : false
    }
  }
  const editar = fase => abrirFase({ form, fase, quantas: fases.length, salvar: f => gravar(comFase(fases, f), 'Fase salva') })
  const excluir = async fase => {
    const n = tarefas.filter(t => t.faseId === fase.codigo).length
    const ok = await alerts.confirm({
      title: `Excluir a fase ${fase.nome}?`,
      text:
        n === 1
          ? 'A tarefa desta fase vai para Sem fase.'
          : n
            ? `As ${n} tarefas desta fase vão para Sem fase.`
            : 'A fase não tem tarefas.',
      confirmText: 'Excluir',
      danger: true,
    })
    if (ok) await gravar(semFase(fases, fase.codigo), 'Fase excluída')
  }
  const ordenadas = [...fases].sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0))

  // Meses do topo: cada um cobre as semanas seguidas que começam nele.
  const meses = []
  for (const s of semanas) {
    if (s.rotuloMes || !meses.length) meses.push({ rotulo: s.rotuloMes, n: 1 })
    else meses[meses.length - 1].n++
  }
  const feriadosDa = s =>
    pausas
      .filter(p => p.tipo === 'feriado' && dia(p.inicio) <= addDias(s.segunda, 6) && dia(p.fim) >= s.segunda)
      .map(p => p.nome)
      .join(', ')

  return (
    <div className="crono">
      <Resumo c={c} />
      <div className="d-flex flex-wrap gap-2 mb-2">
        {organiza && (
          <button className="btn btn-g" onClick={() => editar(null)}>
            <Ic k="plus" />
            Nova fase
          </button>
        )}
        <BotaoPdf gerar={setPdf} />
      </div>
      {pdf &&
        createPortal(
          <CronogramaImpressao
            key={pdf}
            versao={pdf}
            c={c}
            projeto={projeto}
            clientes={projeto.clientes}
            pausas={pausas}
            hoje={hoje}
            aoFechar={fecharPdf}
            requisitos={requisitos}
          />,
          document.body,
        )}
      <div className="card cr-grade">
        <div className="cr-rolagem" style={{ '--cr-sem': SEMANA + 'px' }}>
          <table className="cr-tab">
            <thead>
              <tr>
                <th rowSpan={2} className="cr-n cr-fixa">
                  Nº
                </th>
                <th rowSpan={2} className="cr-tarefa cr-fixa">
                  Tarefa
                </th>
                <th rowSpan={2} className="cr-opc cr-pronto">
                  Pronto quando
                </th>
                <th rowSpan={2}>Início</th>
                <th rowSpan={2} className="cr-prazo-th">
                  Prazo limite
                </th>
                <th rowSpan={2}>Status</th>
                {meses.map((m, i) => (
                  <th key={i} colSpan={m.n} className="cr-mes">
                    {m.rotulo}
                  </th>
                ))}
                <th rowSpan={2} className="cr-num">
                  Dias úteis
                </th>
                <th rowSpan={2} className="cr-num">
                  Horas
                </th>
                <th rowSpan={2} className="cr-num">
                  Pessoas
                </th>
                <th rowSpan={2} className="cr-opc">
                  Perfil
                </th>
                <th rowSpan={2} className="cr-opc">
                  Depende de
                </th>
                <th rowSpan={2} className="cr-opc">
                  Requisitos
                </th>
                <th rowSpan={2} className="cr-opc">
                  Responsáveis
                </th>
              </tr>
              <tr>
                {semanas.map(s => {
                  const feriados = s.feriado ? feriadosDa(s) : ''
                  return (
                    <th
                      key={s.segunda}
                      className={'cr-sem-th' + (s.pausa ? ' cr-pau' : '') + (s.feriado ? ' cr-fer' : '')}
                      title={
                        [s.pausa ? 'Semana sem trabalho' : '', feriados ? 'Feriado: ' + feriados : ''].filter(Boolean).join('. ') ||
                        undefined
                      }
                    >
                      {curta(s.segunda)}
                    </th>
                  )
                })}
              </tr>
            </thead>
            <tbody>
              {grupos.map(g => {
                const fase = g.fase
                const i = fase ? ordenadas.findIndex(f => f.codigo === fase.codigo) : -1
                const cor = fase ? fase.cor : 'cinza'
                const acoes = fase
                  ? [
                      ['edit', 'Editar', () => editar(fase)],
                      ...(i > 0 ? [['acima', 'Subir', () => gravar(moverFase(fases, fase.codigo, -1), 'Ordem salva')]] : []),
                      ...(i < ordenadas.length - 1
                        ? [['abaixo', 'Descer', () => gravar(moverFase(fases, fase.codigo, 1), 'Ordem salva')]]
                        : []),
                      ['trash', 'Excluir', () => excluir(fase), 1],
                    ]
                  : []
                return [
                  <tr key={'f' + (fase?.codigo || 'sem')} className={'cr-fase kc-' + cor}>
                    <td className="cr-n cr-fixa cr-fase-td" />
                    <td className="cr-tarefa cr-fixa cr-fase-td">
                      <div className="cr-fase-txt">
                        <b className="cr-fase-n">{fase ? `FASE ${i + 1}` : 'SEM FASE'}</b>
                        {fase && <b className="cr-fase-nome">{fase.nome}</b>}
                        {organiza && fase && (
                          <span className="cr-fase-menu">
                            <ActionMenu items={acoes} />
                          </span>
                        )}
                      </div>
                    </td>
                    <td colSpan={COLUNAS_ESQUERDA - 3} className="cr-fase-td">
                      <div className="cr-fase-txt">
                        <span>{g.inicio ? `de ${curta(g.inicio)} a ${curta(g.fim)}` : '—'}</span>
                        {fase?.entrega && <span className="cr-entrega">{fase.entrega}</span>}
                        {g.progresso != null && <span className="cr-pct">{g.progresso}%</span>}
                      </div>
                    </td>
                    <td className="cr-opc" />
                    <Calendario semanas={semanas} hoje={hoje}>
                      {primeira && <Barra fase primeira={primeira} inicio={g.inicio} fim={g.fim} pausas={pausas} />}
                    </Calendario>
                    <td className="cr-num cr-fase-du">{g.diasUteis ?? '—'}</td>
                    <CelulasDireita sem={1} />
                  </tr>,
                  ...g.tarefas.map(t => (
                    <tr
                      key={t.id}
                      className={
                        'kc-' +
                        cor +
                        (t.status === 'concluida' ? ' cr-ok' : t.status === 'andamento' || t.status === 'analise' ? ' cr-and' : '')
                      }
                    >
                      <td className="cr-n cr-fixa">{t.n}</td>
                      <td className="cr-tarefa cr-fixa">
                        <button type="button" className="cr-tit" onClick={() => abrir(t.id)} title="Abrir a tarefa">
                          {t.titulo}
                        </button>
                      </td>
                      <td className="cr-opc cr-pronto">{t.prontoQuando || '—'}</td>
                      <td className="cr-data">
                        {longa(dia(t.inicio))}
                        <small>{semana(dia(t.inicio))}</small>
                      </td>
                      <td className={'cr-data cr-prazo' + (t.atrasada ? ' cr-atr' : '')}>
                        {longa(dia(t.fim))}
                        <small>{t.atrasada ? 'vencido' : semana(dia(t.fim))}</small>
                      </td>
                      <td className="cr-st">{STATUS[t.status] || t.status}</td>
                      <Calendario semanas={semanas} hoje={hoje}>
                        {primeira && <Barra primeira={primeira} inicio={dia(t.inicio)} fim={dia(t.fim)} pausas={pausas} />}
                      </Calendario>
                      <td className="cr-num">{t.diasUteis}</td>
                      <td className="cr-num">{horas(t.horas)}</td>
                      <td className="cr-num">{t.pessoas}</td>
                      <td className="cr-opc">{t.perfil}</td>
                      <td className="cr-opc">{t.dependeDeN.join(', ') || '—'}</td>
                      <td className="cr-opc cr-req">{faixas(daTarefa(t.requisitos, requisitos)) || '—'}</td>
                      <td className="cr-opc">
                        {(t.responsaveis || []).map(id => gente.find(u => u.id == id)?.nome || '—').join(', ') || '—'}
                      </td>
                    </tr>
                  )),
                  ...(organiza
                    ? [
                        <LinhaRapida
                          key={'r' + (fase?.codigo || 'sem')}
                          faseId={fase?.codigo || null}
                          nomeFase={fase?.nome || 'Sem fase'}
                          criar={criarRapida}
                          semanas={semanas}
                        />,
                      ]
                    : []),
                ]
              })}
            </tbody>
          </table>
        </div>
        <small className="cr-legenda">
          Cada linha mostra o que fazer, quando fica pronto, o prazo limite e a barra no calendário, com as datas de início e fim. Cinza =
          semana sem trabalho; amarelo no topo = semana com feriado; trecho claro na barra = pausa da Konvex. Linha vermelha = hoje. Prazo
          em vermelho = vencido e aberto.
        </small>
      </div>
    </div>
  )
}

function addDias(iso, n) {
  return new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10)
}
