import { useApp } from '../context/AppContext'
import alerts from '../lib/alerts'
import { pausas as servico } from '../services/pausas'
import Ic from './Icon'
import Table from './Table'
import { useState } from 'react'
import { feriadosNacionais } from '../lib/feriados'

const TIPOS = [
  ['feriado', 'Feriado'],
  ['pausa', 'Pausa'],
]
const data = s => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : '—')
const paraGravar = p => ({ ...(p.codigo ? { codigo: p.codigo } : {}), nome: p.nome.trim(), tipo: p.tipo, inicio: p.inicio, fim: p.fim })

/**
 * Aba "Pausas e feriados" de Configurações (33a): valem para a Konvex inteira e tiram dias úteis do cronograma.
 * A API grava a lista inteira (`PUT /config/pausas`, `config.estrutura`); `recarregar` relê depois de gravar.
 */
export default function PausasKonvex({ lista, recarregar }) {
  const { form } = useApp()
  const ordenadas = [...lista].sort((a, b) => (a.inicio < b.inicio ? -1 : a.inicio > b.inicio ? 1 : 0))

  const gravar = async (nova, sucesso) => {
    try {
      await servico.gravar(nova.map(paraGravar))
      alerts.toastSuccess(sucesso)
      await recarregar()
    } catch (error) {
      alerts.error('Não foi possível salvar', error.message)
      return false
    }
  }

  const editar = p =>
    form(
      p ? 'Editar pausa ou feriado' : 'Nova pausa ou feriado',
      [
        { k: 'nome', l: 'Nome', maxLength: 80, h: 'Ex.: Carnaval, Semana livre, Férias coletivas.' },
        { k: 'tipo', l: 'Tipo', o: TIPOS, h: 'Pausa deixa a semana cinza no cronograma; feriado marca a semana no topo.' },
        { k: 'inicio', l: 'De', t: 'date' },
        { k: 'fim', l: 'Até', t: 'date', h: 'Inclui o último dia. Para um dia só, repita a data de início.' },
      ],
      { nome: p?.nome || '', tipo: p?.tipo || 'feriado', inicio: p?.inicio?.slice(0, 10) || '', fim: p?.fim?.slice(0, 10) || '' },
      v => {
        if (v.fim < v.inicio) {
          alerts.error('Não foi possível salvar', 'A data final não pode ser antes da inicial.')
          return false
        }
        const nova = p ? ordenadas.map(x => (x.codigo === p.codigo ? { ...x, ...v } : x)) : [...ordenadas, v]
        return gravar(nova, p ? 'Pausa salva' : 'Pausa criada')
      },
    )

  const excluir = async p => {
    const ok = await alerts.confirm({
      title: `Excluir ${p.nome}?`,
      text: 'Os cronogramas voltam a contar esses dias como úteis.',
      confirmText: 'Excluir',
      danger: true,
    })
    if (ok)
      await gravar(
        ordenadas.filter(x => x.codigo !== p.codigo),
        'Pausa excluída',
      )
  }

  return (
    <>
      <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
        <small className="me-auto">
          Valem para a Konvex inteira: os dias cobertos deixam de contar como dias úteis em todos os cronogramas.
        </small>
        <button className="btn btn-primary" onClick={() => editar()}>
          <Ic k="plus" />
          Nova pausa ou feriado
        </button>
      </div>
      <Table
        cols={[
          { k: 'nome', l: 'Nome' },
          { k: 'tipo', l: 'Tipo', filter: 1, get: p => (p.tipo === 'pausa' ? 'Pausa' : 'Feriado') },
          { k: 'inicio', l: 'De', render: p => data(p.inicio) },
          { k: 'fim', l: 'Até', render: p => data(p.fim) },
          {
            l: 'Ações',
            render: p => (
              <span className="d-inline-flex gap-1">
                <button className="btn btn-g btn-sm" onClick={() => editar(p)}>
                  <Ic k="edit" />
                  Editar
                </button>
                <button className="btn btn-g btn-sm" aria-label={`Excluir ${p.nome}`} onClick={() => excluir(p)}>
                  <Ic k="trash" />
                  Excluir
                </button>
              </span>
            ),
          },
        ]}
        rows={ordenadas.map(p => ({ ...p, id: p.codigo }))}
        vazio="Nenhuma pausa ou feriado. Use “Nova pausa ou feriado”."
      />
      <FeriadosNacionais />
    </>
  )
}

/** Feriados nacionais (33b): calculados pelo sistema, só leitura; o ano atual e o próximo. */
function FeriadosNacionais() {
  const atual = new Date().getFullYear()
  const [ano, setAno] = useState(atual)
  return (
    <section className="mt-4" aria-labelledby="feriados-nacionais">
      <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
        <h3 id="feriados-nacionais" className="h6 fw-bold mb-0 me-auto">
          Feriados nacionais de {ano}
        </h3>
        <div className="d-flex gap-1" role="group" aria-label="Ano">
          {[atual, atual + 1].map(a => (
            <button key={a} className={'btn btn-g btn-sm' + (a === ano ? ' on' : '')} aria-pressed={a === ano} onClick={() => setAno(a)}>
              {a}
            </button>
          ))}
        </div>
      </div>
      <small className="d-block mb-2">
        Entram sozinhos em todos os cronogramas, inclusive os que mudam de data a cada ano (Carnaval, Sexta-feira Santa e Corpus Christi).
        Cadastre acima só os feriados locais e as pausas.
      </small>
      <Table
        cols={[
          { k: 'nome', l: 'Feriado' },
          { k: 'inicio', l: 'Data', render: p => data(p.inicio) },
        ]}
        rows={feriadosNacionais(ano).map(p => ({ ...p, id: p.codigo }))}
        vazio="Nenhum feriado."
      />
    </section>
  )
}
