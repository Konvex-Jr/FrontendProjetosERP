import { useState } from 'react'
import { useApp } from '../../context/AppContext'
import useCarregar from '../../lib/useCarregar'
import { PERIODOS_RELATORIO } from '../../lib/periodo'
import { antesDoHistorico, textoNumero } from '../../lib/relatorios'
import { relatorios } from '../../services/relatorios'
import Esqueleto from '../Esqueleto'
import SeletorPeriodo, { usePeriodo } from '../SeletorPeriodo'
import { Seg } from '../Ui'
import Table from '../Table'
import FiltroClasse from './FiltroClasse'

const PADRAO = { tipo: 'semana', datas: { de: '', ate: '' } }
const CARTOES = [
  ['criadas', 'Criadas'],
  ['concluidas', 'Concluídas'],
  ['atrasadasAgora', 'Atrasadas hoje'],
  ['enviadasAnalise', 'Enviadas à análise'],
  ['aprovadas', 'Aprovadas'],
  ['devolvidas', 'Devolvidas'],
]

const AGRUPAR = [
  ['area', 'Por área'],
  ['projeto', 'Por projeto'],
]

/**
 * O que aconteceu na semana ou no mês (sessão 35a), tirado do histórico das tarefas, e o prazo por área
 * ou, desde a 35b, por projeto. Por área, cada linha conta só os projetos da própria área (sem somar as subáreas).
 */
export default function Resumo() {
  const { me } = useApp()
  const [periodo, setPeriodo, intervalo] = usePeriodo('relatorios-resumo', PADRAO)
  const [agrupar, setAgrupar] = useState('area')
  const [classe, setClasse] = useState('')
  const { dados, carregando } = useCarregar(
    () => relatorios.resumo(intervalo, { agrupar, classe }),
    [me, intervalo.de, intervalo.ate, agrupar, classe],
    { chave: `relatorios:resumo:${me}:${intervalo.de}:${intervalo.ate}:${agrupar}:${classe}` },
  )
  const porProjeto = agrupar === 'projeto'
  const colunas = [
    { k: 'nome', l: porProjeto ? 'Projeto' : 'Área' },
    { k: 'concluidas', l: 'Concluídas' },
    { k: 'noPrazo', l: 'No prazo', get: a => a.noPrazo ?? -1, render: a => (a.noPrazo === null ? '–' : `${a.noPrazo}%`) },
    { k: 'atrasadas', l: 'Atrasadas hoje' },
  ]

  return (
    <>
      <div className="d-flex flex-wrap align-items-center gap-3 mb-3">
        <SeletorPeriodo valor={periodo} onChange={setPeriodo} id="periodo-resumo" opcoes={PERIODOS_RELATORIO} />
        <FiltroClasse valor={classe} onChange={setClasse} id="classe-resumo" />
        <Seg items={AGRUPAR} value={agrupar} onChange={setAgrupar} />
      </div>
      {antesDoHistorico(intervalo.de) && (
        <p className="text-mu small">
          Antes de 29/11/2026, Criadas conta pela data de início da tarefa, e análise, aprovação e devolução não foram registradas.
        </p>
      )}
      {carregando && !dados ? (
        <Esqueleto />
      ) : (
        <>
          <div className="row g-3 mb-3">
            {CARTOES.map(([k, rotulo]) => (
              <div className="col-6 col-md-4 col-xl-2" key={k}>
                <div className="card card-body stat">
                  <b>{textoNumero(dados?.totais?.[k])}</b>
                  <span>{rotulo}</span>
                </div>
              </div>
            ))}
          </div>
          <Table
            key={agrupar}
            cols={colunas}
            rows={(dados?.linhas || []).map(a => ({ ...a, id: a.codigo ?? 'sem-area' }))}
            busca={false}
            itens={porProjeto ? ['projeto', 'projetos'] : ['área', 'áreas']}
            vazio={porProjeto ? 'Nenhum projeto nesta alçada e neste período.' : 'Nenhuma área nesta alçada.'}
          />
        </>
      )}
    </>
  )
}
