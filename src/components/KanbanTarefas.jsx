import { CARTOES_POR_VEZ, cartoesVisiveis } from '../lib/quadroVisivel'
import { useRef, useState } from 'react'
import { DndContext, DragOverlay } from '@dnd-kit/core'
import { chip } from '../lib/utils'
import { COLUNAS_SEMANA, semanasDe, soltarNaSemana } from '../lib/quadro'
import alerts from '../lib/alerts'
import CartaoTarefa from './CartaoTarefa'
import { CartaoArrastavel, ColunaSoltavel, acessibilidade, colisaoQuadro, daColuna, ehColuna, useSensoresQuadro } from './Arrastar'
import Ic from './Icon'

export const COLUNAS = COLUNAS_SEMANA

/** Segunda-feira da semana de hoje e a coluna de cada tarefa (ver `semanasDe`). */
export const semanas = D => semanasDe(D.c.hoje)

// Ordem dentro da coluna: prioridade (P1 primeiro) e depois prazo (sem ordem manual aqui; ela é do quadro do projeto).
const ordem = (a, b) => (a.prioridade > b.prioridade ? 1 : a.prioridade < b.prioridade ? -1 : a.fim > b.fim ? 1 : -1)

/** O que a pessoa pode na tarefa, para o quadro por semana. */
const podeNa = (t, papel) => ({
  editar: papel.podeEditar(t),
  mudarStatus: papel.podeStatus(t),
  aprovar: Boolean(papel.podeAprovar?.(t)),
  retirar: Boolean(papel.podeRetirar?.(t)),
})

/**
 * Kanban de tarefas por semana do painel global (sessão 8c; dnd-kit e Em análise na 32a).
 * Arrastar entre semanas troca o prazo; Em análise e Concluído mudam a situação (concluir pode virar pedido de revisão).
 * O cartão vai para a coluna na hora e volta se a API recusar; cartão com movimento pendente não arrasta de novo.
 * `papelDe(t)` diz o que a pessoa pode em cada tarefa; `acoes` vem de `acoesTarefa`. `origem`: mostra o projeto no cartão.
 */
export default function KanbanTarefas({ D, T, papelDe, acoes, abrir, adicionar, origem = false }) {
  const sensores = useSensoresQuadro()
  const sem = semanas(D)
  // { [código]: coluna } dos movimentos sem resposta da API.
  const [pendentes, setPendentes] = useState({})
  const emCurso = useRef(new Set())
  const [ativo, setAtivo] = useState(null),
    [sobre, setSobre] = useState(null)
  // "Ver mais" (sessão 32b): quantos cartões cada coluna mostra (padrão 20).
  const [mostrados, setMostrados] = useState({})
  const colDe = t => pendentes[t.id] ?? sem.col(t)
  const tarefa = id => T.find(t => t.id === id)
  const alvoDe = over => (!over ? null : ehColuna(over.id) ? Number(daColuna(over.id)) : (o => (o ? colDe(o) : null))(tarefa(over.id)))
  const nome = id => (ehColuna(id) ? 'a coluna ' + COLUNAS[Number(daColuna(id))] : tarefa(id)?.titulo || 'a tarefa')

  const soltar = async ({ active, over }) => {
    setAtivo(null)
    setSobre(null)
    const t = tarefa(active.id),
      i = alvoDe(over)
    if (!t || i == null || emCurso.current.has(t.id)) return
    const acao = soltarNaSemana(t, i, sem, podeNa(t, papelDe(t)))
    if (acao.tipo === 'nada') return
    if (acao.tipo === 'proibido') return alerts.toastWarning('Não dá para mover', acao.motivo)
    emCurso.current.add(t.id)
    // Concluir sem poder concluir direto cai em Em análise (3), como na API.
    const destino = i === 4 && t.status !== 'analise' && t.pode && !t.pode.concluiDireto ? 3 : i
    setPendentes(p => ({ ...p, [t.id]: destino }))
    try {
      if (acao.tipo === 'status') await acoes.status(t, acao.status)
      else await acoes.salvar(t, { ...t, fim: acao.fim, ...(acao.inicio ? { inicio: acao.inicio } : {}) })
    } finally {
      emCurso.current.delete(t.id)
      setPendentes(({ [t.id]: _feito, ...resto }) => resto)
    }
  }

  const emArrasto = ativo && tarefa(ativo)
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
      <div className="kb kb-sem">
        {COLUNAS.map((c, i) => {
          const todas = T.filter(t => colDe(t) == i).sort(ordem)
          const { visiveis: l, restantes } = cartoesVisiveis(todas, mostrados[i])
          return (
            <ColunaSoltavel id={i} key={c} className="col-k" destacada={ativo && sobre === i}>
              <h3>
                {c}
                <span className={chip()}>{todas.length}</span>
              </h3>
              <div className="col-k-lista">
                {l.map(t => {
                  const papel = papelDe(t),
                    pode = podeNa(t, papel)
                  return (
                    <CartaoArrastavel
                      key={t.id}
                      D={D}
                      t={t}
                      papel={papel}
                      acoes={acoes}
                      abrir={abrir}
                      origem={origem}
                      etapa
                      desligado={t.id in pendentes || !(pode.editar || pode.mudarStatus || pode.aprovar)}
                    />
                  )
                })}
              </div>
              {restantes > 0 && (
                <button
                  type="button"
                  className="btn btn-g btn-sm w-100 mt-2 ver-mais"
                  onClick={() => setMostrados(m => ({ ...m, [i]: (m[i] ?? CARTOES_POR_VEZ) + CARTOES_POR_VEZ }))}
                >
                  Ver mais ({restantes})
                </button>
              )}
              {i < 3 && adicionar && (
                <button className="btn btn-ghost addc" onClick={() => adicionar(i)}>
                  <Ic k="plus" />
                  Adicionar tarefa
                </button>
              )}
            </ColunaSoltavel>
          )
        })}
      </div>
      <DragOverlay>
        {emArrasto ? (
          <CartaoTarefa D={D} t={emArrasto} papel={papelDe(emArrasto)} acoes={acoes} abrir={() => {}} origem={origem} etapa fantasma />
        ) : null}
      </DragOverlay>
    </DndContext>
  )
}
