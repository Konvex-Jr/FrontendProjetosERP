import { useState } from 'react'
import { useApp } from '../../context/AppContext'
import useCarregar from '../../lib/useCarregar'
import { hojeLocal } from '../../lib/periodo'
import { textoNumero, tomDaCelula } from '../../lib/relatorios'
import { relatorios } from '../../services/relatorios'
import Avatar from '../Avatar'
import Esqueleto from '../Esqueleto'
import { Seg } from '../Ui'

const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']
const MEDIDAS = [
  ['concluidas', 'Tarefas concluídas'],
  ['projetos', 'Projetos ativos'],
]

/** Pessoas por mês no ano escolhido (sessão 35a): o tom da célula fica mais forte com o número, que sempre aparece. */
export default function Alocacao() {
  const { me, go } = useApp()
  const hoje = hojeLocal()
  const anoAtual = Number(hoje.slice(0, 4))
  const mesAtual = Number(hoje.slice(5, 7)) - 1
  const [ano, setAno] = useState(anoAtual)
  const [medida, setMedida] = useState('concluidas')
  const { dados, carregando } = useCarregar(() => relatorios.alocacao({ ano, medida }), [me, ano, medida], {
    chave: `relatorios:alocacao:${me}:${ano}:${medida}`,
  })
  const pessoas = (dados?.pessoas || []).filter(p => p.naEj || p.total > 0)
  const maximo = Math.max(0, ...pessoas.flatMap(p => p.meses.filter(v => v !== null)))
  const anos = Array.from({ length: anoAtual - 2019 }, (_, i) => anoAtual - i)

  return (
    <>
      <div className="d-flex flex-wrap align-items-center gap-3 mb-3">
        <label className="visually-hidden" htmlFor="ano-alocacao">
          Ano
        </label>
        <select id="ano-alocacao" className="form-select form-select-sm w-auto" value={ano} onChange={e => setAno(Number(e.target.value))}>
          {anos.map(a => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>
        <Seg junto items={MEDIDAS} value={medida} onChange={setMedida} />
      </div>
      {carregando && !dados ? (
        <Esqueleto />
      ) : !pessoas.length ? (
        <div className="card card-body">
          <small>Ninguém nesta alçada no ano escolhido.</small>
        </div>
      ) : (
        <div className="tbx alocacao">
          <div className="tw">
            <table className="table align-middle mb-0">
              <thead>
                <tr>
                  <th scope="col">Pessoa</th>
                  {MESES.map((m, i) => (
                    <th key={m} scope="col" className={ano === anoAtual && i === mesAtual ? 'mes-atual' : ''}>
                      {m}
                    </th>
                  ))}
                  <th scope="col">Total</th>
                </tr>
              </thead>
              <tbody>
                {pessoas.map(p => (
                  <tr key={p.codigo}>
                    <th scope="row">
                      <button type="button" className="btn-nome" onClick={() => go('perfil', p.codigo)}>
                        <Avatar pessoa={p} className="av-lista" />
                        {p.nome}
                      </button>
                    </th>
                    {p.meses.map((v, i) => (
                      <td key={i} data-tom={tomDaCelula(v, maximo)} className={ano === anoAtual && i === mesAtual ? 'mes-atual' : ''}>
                        {textoNumero(v)}
                      </td>
                    ))}
                    <td>
                      <b>{p.total}</b>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  )
}
