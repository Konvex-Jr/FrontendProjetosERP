import { useState } from 'react'
import Ic from './Icon'
import { linhaEvento } from '../lib/historico'
import { tarefas } from '../services/tarefas'

/**
 * Histórico da tarefa (sessão 32b), recolhido: só busca quando a pessoa abre. `versao` muda a cada gravação da
 * tarefa, para recarregar se já estiver aberto.
 */
export default function HistoricoTarefa({ codigo, versao }) {
  const [aberto, setAberto] = useState(false)
  const [estado, setEstado] = useState({ chave: null, lista: null, erro: null })
  const chave = `${codigo}:${versao ?? ''}`
  if (aberto && estado.chave !== chave) {
    setEstado({ chave, lista: null, erro: null })
    tarefas
      .historico(codigo)
      .then(lista => setEstado(e => (e.chave === chave ? { chave, lista, erro: null } : e)))
      .catch(error => setEstado(e => (e.chave === chave ? { chave, lista: [], erro: error.message } : e)))
  }
  return (
    <details className="mt-4 historico" onToggle={e => setAberto(e.currentTarget.open)}>
      <summary>
        <h4 className="d-inline">
          <Ic k="clock" />
          Histórico
        </h4>
      </summary>
      {aberto && estado.lista === null && <small className="d-block mt-2">Carregando…</small>}
      {estado.erro && <small className="d-block mt-2 text-danger">Não foi possível carregar o histórico: {estado.erro}</small>}
      {estado.lista?.length === 0 && !estado.erro && <small className="d-block mt-2">Nada registrado ainda.</small>}
      {estado.lista?.length > 0 && (
        <ol className="historico-lista">
          {estado.lista.map(e => {
            const { quando, texto } = linhaEvento(e)
            return (
              <li key={e.codigo}>
                <small className="text-mu text-nowrap">{quando}</small>
                <small>{texto}</small>
              </li>
            )
          })}
        </ol>
      )}
    </details>
  )
}
