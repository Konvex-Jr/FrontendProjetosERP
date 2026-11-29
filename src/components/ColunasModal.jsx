import { useEffect, useRef, useState } from 'react'
import {
  CORES,
  corpoColunas,
  efeitoNaConclusao,
  erroDoRascunho,
  excluidasComTarefas,
  fixa,
  marcar,
  mover,
  novoRascunho,
  podeMover,
  posicaoDaNova,
} from '../lib/colunas'
import alerts from '../lib/alerts'
import Ic from './Icon'

const rotuloCor = cor => cor.charAt(0).toUpperCase() + cor.slice(1)
const assinatura = (colunas, tarefas) => JSON.stringify([colunas, (tarefas || []).map(t => [t.id, t.coluna?.id])])
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b)

/**
 * Janela "Editar colunas" do quadro. `colunas` no formato da tela (ver `adaptColuna`), `tarefas` as do projeto.
 * `aoSalvar(corpo)` grava (PUT) e recarrega; se falhar, a janela continua aberta. Erro 409 (quadro mudou
 * enquanto a janela estava aberta): o rascunho recomeça das colunas já recarregadas.
 * Coluna excluída que tem tarefas sai da lista e vira uma linha "Mover N tarefas para", com o destino obrigatório.
 * Em análise e Concluído (32a) são fixas: mudam nome e cor, mas não saem nem mudam de lugar.
 */
export default function ColunasModal({ colunas: colunasAtuais, tarefas: tarefasAtuais, aoSalvar, aoFechar }) {
  // Retrato do quadro na abertura: base do "alterado", das contagens e do efeito na conclusão.
  // O projeto pode recarregar com a janela aberta; só o 409 do servidor manda recomeçar (ver `resincronizar`).
  const [base, setBase] = useState({ colunas: colunasAtuais, tarefas: tarefasAtuais })
  const { colunas, tarefas } = base
  const [resincronizar, setResincronizar] = useState(false)
  const [rascunho, setRascunho] = useState(() => novoRascunho(colunas))
  const [destinos, setDestinos] = useState({})
  const [salvando, setSalvando] = useState(false)
  const contador = useRef(0)
  const foco = useRef(null)

  // Depois de um 409: assim que o quadro recarregado chegar (diferente do retrato), o rascunho recomeça dele.
  if (resincronizar && assinatura(colunasAtuais, tarefasAtuais) !== assinatura(colunas, tarefas)) {
    setBase({ colunas: colunasAtuais, tarefas: tarefasAtuais })
    setRascunho(novoRascunho(colunasAtuais))
    setDestinos({})
    setResincronizar(false)
  }

  const excluidas = excluidasComTarefas(colunas, rascunho, tarefas)
  const faltaDestino = excluidas.find(x => !rascunho.some(r => !r.nova && r.id === destinos[x.coluna.id]))
  const erro =
    erroDoRascunho(rascunho) || (faltaDestino ? `Escolha para onde vão as tarefas da coluna "${faltaDestino.coluna.nome}".` : null)
  const alterado = !igual(rascunho, novoRascunho(colunas)) || Object.keys(destinos).length > 0
  const naoNovas = rascunho.filter(r => !r.nova)

  useEffect(() => {
    // Coluna nova recebe o foco no campo do nome (teclado).
    if (foco.current) {
      document.getElementById(`col-nome-${foco.current}`)?.focus()
      foco.current = null
    }
  }, [rascunho.length])

  const fechar = async () => {
    if (salvando) return
    if (
      alterado &&
      !(await alerts.confirm({
        title: 'Descartar as alterações?',
        text: 'As mudanças nas colunas ainda não foram salvas.',
        confirmText: 'Descartar',
        danger: true,
      }))
    )
      return
    aoFechar()
  }
  const fecharRef = useRef(fechar)
  useEffect(() => {
    fecharRef.current = fechar
  })
  useEffect(() => {
    const k = e => e.key == 'Escape' && !document.querySelector('.swal2-popup:not(.swal2-toast)') && fecharRef.current()
    addEventListener('keydown', k)
    return () => removeEventListener('keydown', k)
  }, [])

  const mudar = (id, campos) => setRascunho(r => r.map(c => (c.id === id ? { ...c, ...campos } : c)))

  const nova = () => {
    contador.current += 1
    const linha = { id: `nova-${contador.current}`, nome: '', cor: 'cinza', papel: 'meio', nova: true }
    setRascunho(r => {
      const i = posicaoDaNova(r)
      return [...r.slice(0, i), linha, ...r.slice(i)]
    })
    foco.current = linha.id
  }

  const excluir = id => {
    setRascunho(r => r.filter(c => c.id !== id))
    setDestinos(d => Object.fromEntries(Object.entries(d).filter(([k, v]) => k !== id && v !== id)))
  }

  const desfazer = coluna => {
    const indice = colunas.findIndex(c => c.id === coluna.id)
    setRascunho(r => {
      const i = Math.min(indice, r.length)
      return [...r.slice(0, i), { ...novoRascunho([coluna])[0] }, ...r.slice(i)]
    })
    setDestinos(d => Object.fromEntries(Object.entries(d).filter(([k]) => k !== coluna.id)))
  }

  const salvar = async () => {
    if (erro || salvando) return
    const usados = Object.fromEntries(excluidas.map(x => [x.coluna.id, destinos[x.coluna.id]]))
    const { concluem, reabrem } = efeitoNaConclusao(colunas, rascunho, usados, tarefas)
    if (concluem > 0 || reabrem > 0) {
      const ok = await alerts.confirm({
        title: 'Trocar a coluna concluída?',
        text: `${concluem} ${concluem == 1 ? 'tarefa passa a contar como concluída' : 'tarefas passam a contar como concluídas'} hoje e ${reabrem} ${reabrem == 1 ? 'volta a aberta' : 'voltam a abertas'}.`,
        confirmText: 'Salvar',
      })
      if (!ok) return
    }
    setSalvando(true)
    try {
      await aoSalvar(corpoColunas(rascunho, usados))
      aoFechar()
    } catch (e) {
      if (e.status === 409) setResincronizar(true)
      await alerts.error('Não foi possível salvar', e.message)
    } finally {
      setSalvando(false)
    }
  }

  return (
    <>
      <div className="modal-backdrop show" />
      <div className="modal d-block" tabIndex="-1" onClick={fechar}>
        <div
          className="modal-dialog modal-dialog-centered modal-dialog-scrollable cl-dialog"
          role="dialog"
          aria-modal="true"
          aria-label="Editar colunas do quadro"
          onClick={e => e.stopPropagation()}
        >
          <form
            className="modal-content"
            onSubmit={e => {
              e.preventDefault()
              salvar()
            }}
          >
            <div className="modal-body">
              <h3 className="h5 fw-bold mb-1">Colunas do quadro</h3>
              <p className="text-muted small mb-3">
                De 3 a 12 colunas. A de entrada recebe as tarefas novas. Em análise e Concluído são fixas (a aprovação usa as duas): dá para
                mudar o nome e a cor, não excluir nem mover.
              </p>
              <div className="cl-lista">
                {rascunho.map((c, i) => {
                  const presa = fixa(c)
                  const travada = presa || c.papel === 'entrada' || rascunho.length <= 3
                  const dica = presa
                    ? 'Coluna fixa: não pode ser excluída'
                    : c.papel === 'entrada'
                      ? 'Marque outra coluna como entrada antes de excluir'
                      : rascunho.length <= 3
                        ? 'O quadro precisa de pelo menos 3 colunas'
                        : `Excluir a coluna ${c.nome || i + 1}`
                  const nome = c.nome || `${i + 1}`
                  return (
                    <div className={'cl-linha kc-' + c.cor} key={c.id}>
                      <div className="cl-mover">
                        <button
                          type="button"
                          className="btn btn-g btn-sm"
                          aria-label={`Subir coluna ${nome}`}
                          disabled={!podeMover(rascunho, i, -1)}
                          onClick={() => setRascunho(r => mover(r, i, -1))}
                        >
                          <span aria-hidden="true">↑</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-g btn-sm"
                          aria-label={`Descer coluna ${nome}`}
                          disabled={!podeMover(rascunho, i, 1)}
                          onClick={() => setRascunho(r => mover(r, i, 1))}
                        >
                          <span aria-hidden="true">↓</span>
                        </button>
                      </div>
                      <input
                        id={`col-nome-${c.id}`}
                        className="form-control cl-nome"
                        aria-label={`Nome da coluna ${i + 1}`}
                        maxLength={40}
                        value={c.nome}
                        onChange={e => mudar(c.id, { nome: e.target.value })}
                      />
                      <div className="cl-cores" role="group" aria-label={`Cor da coluna ${nome}`}>
                        {CORES.map(cor => (
                          <button
                            type="button"
                            key={cor}
                            className={'cl-cor kc-' + cor}
                            title={rotuloCor(cor)}
                            aria-label={`${rotuloCor(cor)}, cor da coluna ${nome}`}
                            aria-pressed={c.cor === cor}
                            onClick={() => mudar(c.id, { cor })}
                          />
                        ))}
                      </div>
                      <div className="cl-papeis">
                        {presa ? (
                          <span className="cl-op cl-fixa">{c.papel === 'analise' ? 'em análise · fixa' : 'concluída · fixa'}</span>
                        ) : (
                          <label className="cl-op">
                            <input
                              type="radio"
                              name="col-entrada"
                              checked={c.papel === 'entrada'}
                              onChange={() => setRascunho(r => marcar(r, c.id, 'entrada'))}
                            />
                            entrada
                          </label>
                        )}
                      </div>
                      <button
                        type="button"
                        className="btn btn-g btn-sm cl-excluir"
                        aria-label={`Excluir coluna ${nome}`}
                        title={dica}
                        disabled={travada}
                        onClick={() => excluir(c.id)}
                      >
                        <Ic k="trash" />
                      </button>
                    </div>
                  )
                })}
                {excluidas.map(({ coluna, quantidade }) => (
                  <div className={'cl-linha cl-excluida kc-' + coluna.cor} key={coluna.id}>
                    <span className="cl-nome-ex">
                      <s>{coluna.nome}</s> excluída
                    </span>
                    <label className="cl-destino">
                      <span>
                        Mover {quantidade} {quantidade == 1 ? 'tarefa' : 'tarefas'} para:
                      </span>
                      <select
                        className="form-select"
                        value={destinos[coluna.id] || ''}
                        onChange={e => setDestinos(d => ({ ...d, [coluna.id]: e.target.value }))}
                      >
                        <option value="">Escolha a coluna</option>
                        {/* Em análise e Concluído não recebem (concluir passa pela aprovação; a API recusa). */}
                        {naoNovas
                          .filter(r => !fixa(r))
                          .map(r => (
                            <option key={r.id} value={r.id}>
                              {r.nome}
                            </option>
                          ))}
                      </select>
                    </label>
                    <button type="button" className="btn btn-g btn-sm" onClick={() => desfazer(coluna)}>
                      Desfazer
                    </button>
                  </div>
                ))}
              </div>
              <button
                type="button"
                className="btn btn-g mt-3"
                disabled={rascunho.length >= 12}
                title={rascunho.length >= 12 ? 'O quadro aceita no máximo 12 colunas' : ''}
                onClick={nova}
              >
                <Ic k="plus" />
                Nova coluna
              </button>
              {erro && (
                <p className="cl-erro" role="alert">
                  {erro}
                </p>
              )}
              <div className="d-flex justify-content-end gap-2 mt-3">
                <button type="button" className="btn btn-g" onClick={fechar}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary" disabled={Boolean(erro) || salvando}>
                  {salvando ? 'Salvando…' : 'Salvar'}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </>
  )
}
