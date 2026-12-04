import { useMemo, useRef, useState } from 'react'
import { useApp } from '../../context/AppContext'
import useCarregar from '../../lib/useCarregar'
import { csvContribuicao, textoNumero } from '../../lib/relatorios'
import { PERIODOS_RELATORIO } from '../../lib/periodo'
import { relatorios } from '../../services/relatorios'
import Avatar from '../Avatar'
import Esqueleto from '../Esqueleto'
import SeletorPeriodo, { usePeriodo } from '../SeletorPeriodo'
import Table from '../Table'
import FiltroClasse from './FiltroClasse'

const PADRAO = { tipo: 'semestre', datas: { de: '', ate: '' } }

function baixar(texto, nome) {
  const url = URL.createObjectURL(new Blob([texto], { type: 'text/csv;charset=utf-8' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: nome })
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Quem mais ajudou a EJ no período (sessão 35a): só os números, sem pontuação; a diretoria interpreta. */
export default function Contribuicao() {
  const { me, go } = useApp()
  const [periodo, setPeriodo, intervalo] = usePeriodo('relatorios', PADRAO)
  const [soNaEj, setSoNaEj] = useState(true)
  const [classe, setClasse] = useState('')
  // Linhas que a busca da tabela deixa (35b): o CSV leva só essas.
  const visiveis = useRef([])
  const [quantasVisiveis, setQuantasVisiveis] = useState(0)
  const { dados, carregando } = useCarregar(
    () => relatorios.contribuicao(intervalo, { classe }),
    [me, intervalo.de, intervalo.ate, classe],
    {
      chave: `relatorios:contribuicao:${me}:${intervalo.de}:${intervalo.ate}:${classe}`,
    },
  )
  const linhas = useMemo(
    () =>
      (dados?.pessoas || [])
        .filter(p => !soNaEj || p.naEj)
        .map(p => ({ ...p, id: p.codigo }))
        .sort((a, b) => b.concluidas - a.concluidas || a.nome.localeCompare(b.nome, 'pt-BR')),
    [dados, soNaEj],
  )
  // Sem valor (null) fica no fim nos dois sentidos da ordenação (Table).
  const num = k => ({ k, get: p => p[k], render: p => textoNumero(p[k]) })
  const colunas = [
    {
      k: 'nome',
      l: 'Pessoa',
      render: p => (
        <button type="button" className="btn-nome" onClick={() => go('perfil', p.codigo)}>
          <Avatar pessoa={p} className="av-lista" />
          {p.nome}
        </button>
      ),
    },
    { ...num('concluidas'), l: 'Concluídas' },
    { ...num('comAtraso'), l: 'Com atraso' },
    { ...num('noPrazo'), l: 'No prazo', render: p => (p.noPrazo === null ? '–' : `${p.noPrazo}%`) },
    { ...num('horasEstimadas'), l: 'Horas estimadas' },
    { ...num('projetos'), l: 'Projetos' },
    { ...num('liderou'), l: 'Liderou' },
    { ...num('deuCapacitacao'), l: 'Deu capacitação' },
    { ...num('assistiu'), l: 'Assistiu' },
  ]

  return (
    <>
      <div className="d-flex flex-wrap align-items-center gap-3 mb-3">
        <SeletorPeriodo valor={periodo} onChange={setPeriodo} id="periodo-contribuicao" opcoes={PERIODOS_RELATORIO} />
        <FiltroClasse valor={classe} onChange={setClasse} id="classe-contribuicao" />
        <div className="form-check mb-0">
          <input id="so-na-ej" type="checkbox" className="form-check-input" checked={soNaEj} onChange={e => setSoNaEj(e.target.checked)} />
          <label className="form-check-label" htmlFor="so-na-ej">
            Só quem está na EJ hoje
          </label>
        </div>
        <button
          type="button"
          className="btn btn-g btn-sm ms-auto"
          disabled={!linhas.length || !quantasVisiveis}
          onClick={() => baixar(csvContribuicao(visiveis.current), `contribuicao-${intervalo.de}-a-${intervalo.ate}.csv`)}
        >
          Baixar CSV
        </button>
      </div>
      {carregando && !dados ? (
        <Esqueleto />
      ) : (
        <Table
          cols={colunas}
          rows={linhas}
          aoMudarVisiveis={l => {
            visiveis.current = l
            // Só muda o estado quando a contagem muda: senão a tabela redesenharia sem parar.
            if (l.length !== quantasVisiveis) setQuantasVisiveis(l.length)
          }}
          itens={['pessoa', 'pessoas']}
          vazio="Ninguém com atividade neste período."
        />
      )}
    </>
  )
}
