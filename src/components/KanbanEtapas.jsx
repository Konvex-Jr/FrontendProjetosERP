import { useRef, useState } from 'react'
import { DndContext, DragOverlay } from '@dnd-kit/core'
import { CARTOES_POR_VEZ, cartoesVisiveis } from '../lib/quadroVisivel'
import { SortableContext, arrayMove, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { agrupar } from '../lib/colunas'
import { destinoReal, motivoProibido, moverNoQuadro, permitido } from '../lib/quadro'
import alerts from '../lib/alerts'
import CartaoTarefa from './CartaoTarefa'
import { CartaoOrdenavel, ColunaSoltavel, acessibilidade, colisaoQuadro, daColuna, ehColuna, useSensoresQuadro } from './Arrastar'
import Ic from './Icon'
import SeloEtapa from './SeloEtapa'
import { chip } from '../lib/utils'

/** A pessoa pode arrastar o cartão para algum lugar? (sem `pode` da API vale o papel antigo) */
const arrastavel = (t, papel) =>
  t.pode ? Boolean(t.pode.reordenar || t.pode.mudarStatus || t.pode.aprovar) : Boolean(papel.organiza || papel.podeStatus(t))

/**
 * Quadro do projeto (sessão 32a, como o Trello): uma coluna por etapa (`colunas` já no formato da tela, ver
 * `adaptColuna`) e as tarefas na ordem manual que a API manda. Arrastar troca de coluna e/ou de posição
 * (`acoes.mover(t, colunaId, antesDe)`); o prazo não muda. Soltar em Concluído sem poder concluir direto cai em
 * Em análise (pedido de revisão). O cartão vai para o lugar na hora (otimista); se a API recusar, volta com o erro,
 * e o 409 recarrega o quadro (feito pelo `salvarTarefa` da tela). Cartão com movimento pendente não arrasta de novo.
 * `adicionar(colunaId)` liga o "+" do cabeçalho (ou null).
 */
export default function KanbanEtapas({ D, T, colunas, papelDe, acoes, abrir, adicionar }) {
  const sensores = useSensoresQuadro()
  // Movimentos enviados e ainda sem resposta: aplicados por cima do que veio da API, na ordem.
  const [pendentes, setPendentes] = useState([])
  // Cópia síncrona dos códigos pendentes: dois cliques rápidos no "Mover para…" não mandam dois movimentos.
  const emCurso = useRef(new Set())
  const [ativo, setAtivo] = useState(null),
    [sobre, setSobre] = useState(null)
  // "Ver mais" (sessão 32b): quantos cartões cada coluna mostra (padrão 20).
  const [mostrados, setMostrados] = useState({})

  const grupos = agrupar(colunas, T)
  const base = Object.fromEntries(grupos.map(g => [g.coluna.id, g.tarefas]))
  const quadro = pendentes.reduce((q, m) => moverNoQuadro(q, m.codigo, m.coluna, m.antesDe), base)
  const colunaDe = id => Object.keys(quadro).find(c => quadro[c].some(t => t.id === id))
  const colunaPorId = id => colunas.find(c => c.id === id)
  const tarefaPorId = id => quadro[colunaDe(id)]?.find(t => t.id === id)
  const alvoDe = over => (!over ? null : ehColuna(over.id) ? daColuna(over.id) : colunaDe(over.id))
  const nome = id => (ehColuna(id) ? 'a coluna ' + (colunaPorId(daColuna(id))?.nome || '') : tarefaPorId(id)?.titulo || 'a tarefa')

  /** Move a tarefa para `colunaId`, antes de `antesDe` (null = fim): otimista, depois a API. */
  const moverCartao = async (t, colunaId, antesDe = null) => {
    if (emCurso.current.has(t.id)) return
    const origem = colunaPorId(colunaDe(t.id)),
      destino = colunaPorId(colunaId)
    if (!permitido(t, origem, destino)) {
      alerts.toastWarning('Não dá para mover', motivoProibido(t, origem, destino))
      return
    }
    const real = destinoReal({ ...t, coluna: origem }, colunaId, colunas)
    const movimento = { codigo: t.id, coluna: real, antesDe: real === colunaId ? antesDe : null }
    emCurso.current.add(t.id)
    setPendentes(p => [...p, movimento])
    try {
      // Sucesso: a tela já recarregou o quadro quando isto volta. Falha: o aviso já saiu e o cartão volta.
      await acoes.mover(t, colunaId, antesDe)
    } finally {
      emCurso.current.delete(t.id)
      setPendentes(p => p.filter(m => m !== movimento))
    }
  }

  const soltar = ({ active, over }) => {
    setAtivo(null)
    setSobre(null)
    const t = tarefaPorId(active.id),
      alvo = alvoDe(over)
    if (!t || !alvo || over.id === t.id) return
    const origem = colunaDe(t.id),
      lista = quadro[alvo]
    let antesDe = null
    if (origem === alvo) {
      // Solto no vazio da própria coluna: não mexe.
      if (ehColuna(over.id)) return
      const de = lista.findIndex(x => x.id === t.id),
        para = lista.findIndex(x => x.id === over.id)
      antesDe = arrayMove(lista, de, para)[para + 1]?.id ?? null
      if (antesDe === (lista[de + 1]?.id ?? null)) return
    } else if (!ehColuna(over.id)) {
      // Em cima de um cartão de outra coluna: entra antes dele, ou depois se passou da metade.
      const i = lista.findIndex(x => x.id === over.id),
        topo = active.rect.current.translated?.top
      const abaixo = topo != null && topo > over.rect.top + over.rect.height / 2
      antesDe = abaixo ? (lista[i + 1]?.id ?? null) : over.id
    }
    moverCartao(t, alvo, antesDe)
  }

  const emArrasto = ativo && tarefaPorId(ativo)
  return (
    <DndContext
      sensors={sensores}
      collisionDetection={colisaoQuadro}
      accessibility={acessibilidade(nome)}
      onDragStart={({ active }) => setAtivo(active.id)}
      onDragOver={({ over }) => setSobre(alvoDe(over))}
      onDragEnd={soltar}
      onDragCancel={() => {
        setAtivo(null)
        setSobre(null)
      }}
    >
      <div className="kb kb-et">
        {colunas.map(coluna => {
          const tarefas = quadro[coluna.id] || []
          const { visiveis, restantes } = cartoesVisiveis(tarefas, mostrados[coluna.id])
          return (
            <ColunaSoltavel id={coluna.id} key={coluna.id} className={'col-k kc-' + coluna.cor} destacada={ativo && sobre === coluna.id}>
              <h3>
                <span className="kc-nome">
                  <SeloEtapa coluna={coluna} />
                  {coluna.papel == 'entrada' && (
                    <span className="kc-sinal" title="Coluna de entrada: tarefas novas caem aqui">
                      <Ic k="entrada" />
                    </span>
                  )}
                  {coluna.papel == 'analise' && (
                    <span className="kc-sinal" title="Em análise: concluídas esperando aprovação">
                      <Ic k="clock" />
                    </span>
                  )}
                  {coluna.papel == 'concluida' && (
                    <span className="kc-sinal" title="Coluna concluída: conta no progresso">
                      <Ic k="check" />
                    </span>
                  )}
                </span>
                <span className="d-inline-flex align-items-center gap-1">
                  <span className={chip()}>{tarefas.length}</span>
                  {adicionar && (
                    <button
                      className="dots"
                      aria-label={'Adicionar tarefa em ' + coluna.nome}
                      title="Adicionar tarefa"
                      onClick={() => adicionar(coluna.id)}
                    >
                      <Ic k="plus" />
                    </button>
                  )}
                </span>
              </h3>
              <SortableContext items={visiveis.map(t => t.id)} strategy={verticalListSortingStrategy}>
                <div className="col-k-lista">
                  {visiveis.map(t => (
                    <CartaoOrdenavel
                      key={t.id}
                      D={D}
                      t={t}
                      papel={papelDe(t)}
                      acoes={acoes}
                      abrir={abrir}
                      colunas={colunas}
                      aoMover={moverCartao}
                      desligado={pendentes.some(m => m.codigo === t.id) || !arrastavel(t, papelDe(t))}
                    />
                  ))}
                </div>
              </SortableContext>
              {restantes > 0 && (
                <button
                  type="button"
                  className="btn btn-g btn-sm w-100 mt-2 ver-mais"
                  onClick={() => setMostrados(m => ({ ...m, [coluna.id]: (m[coluna.id] ?? CARTOES_POR_VEZ) + CARTOES_POR_VEZ }))}
                >
                  Ver mais ({restantes})
                </button>
              )}
            </ColunaSoltavel>
          )
        })}
      </div>
      <DragOverlay>
        {emArrasto ? <CartaoTarefa D={D} t={emArrasto} papel={papelDe(emArrasto)} acoes={acoes} abrir={() => {}} fantasma /> : null}
      </DragOverlay>
    </DndContext>
  )
}
