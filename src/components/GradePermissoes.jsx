import { useMemo, useState } from 'react'
import alerts from '../lib/alerts'
import { alternar, colunasAlteradas, linhasPorGrupo, quantasAlteracoes, textoAlteracoes, textoBotaoSalvar } from '../lib/permissoes'

/**
 * Grade de permissões (sessão 31a): cargos nas colunas (presidente primeiro) e mais "Sem cargo" e "Trainee";
 * permissões nas linhas, agrupadas. A API diz em `podeAlterar` quais colunas a pessoa altera (só abaixo do
 * cargo dela). Um só "Salvar alterações", na barra fixa embaixo, grava todos os cargos mudados (29/11).
 * No celular, um seletor de coluna e a lista dela. Quem usa passa uma `key` que muda com os dados gravados: o
 * rascunho recomeça a cada leitura da API. `aoSalvar(chave, permissoes)` grava um cargo (lança se falhar);
 * `aoTerminar(houveFalha)` recarrega a tela (sem recarregar quando algum falhou, para não perder o rascunho dele).
 */
export default function GradePermissoes({ dados, aoSalvar, aoTerminar }) {
  const grupos = useMemo(() => linhasPorGrupo(dados.catalogo), [dados.catalogo])
  const inicial = useMemo(() => Object.fromEntries(dados.colunas.map(c => [c.chave, c.permissoes])), [dados.colunas])
  // O que está gravado: começa com a leitura da API e acompanha os cargos que já foram salvos.
  const [original, setOriginal] = useState(inicial)
  const [rascunho, setRascunho] = useState(inicial)
  const [salvando, setSalvando] = useState(false)
  const primeiraEditavel = dados.colunas.find(c => c.podeAlterar)?.chave || dados.colunas[0]?.chave
  const [colunaCelular, setColunaCelular] = useState(primeiraEditavel)
  const rotulo = chave => dados.catalogo.find(i => i.chave === chave)?.rotulo || chave

  const marcar = (coluna, chave) => setRascunho(r => ({ ...r, [coluna]: alternar(r[coluna] || [], chave) }))

  const alteradas = colunasAlteradas(dados.colunas, original, rascunho)

  const salvar = async () => {
    const comSaida = alteradas.filter(c => c.saem.length)
    if (comSaida.length) {
      const ok = await alerts.confirm({
        title: 'Tirar permissões?',
        text:
          comSaida.map(c => `${c.nome} perde: ${c.saem.map(rotulo).join(', ')}.`).join('\n') +
          '\nVale no próximo clique de quem tem o cargo.',
        confirmText: 'Tirar e salvar',
      })
      if (!ok) return
    }
    setSalvando(true)
    const falhas = []
    for (const c of alteradas) {
      try {
        await aoSalvar(c.chave, c.permissoes)
        setOriginal(o => ({ ...o, [c.chave]: c.permissoes }))
      } catch (error) {
        falhas.push(`${c.nome}: ${error.message}`)
      }
    }
    setSalvando(false)
    const salvos = alteradas.length - falhas.length
    if (falhas.length)
      alerts.error(salvos ? `${salvos} de ${alteradas.length} cargos salvos` : 'Não foi possível salvar', falhas.join('\n'))
    else alerts.toastSuccess(alteradas.length === 1 ? 'Permissões salvas' : `Permissões de ${alteradas.length} cargos salvas`)
    await aoTerminar?.(falhas.length > 0)
  }

  const caixa = (coluna, item) => (
    <input
      type="checkbox"
      className="form-check-input"
      aria-label={`${item.rotulo}: ${coluna.nome}`}
      checked={(rascunho[coluna.chave] || []).includes(item.chave)}
      disabled={!coluna.podeAlterar || salvando}
      onChange={() => marcar(coluna.chave, item.chave)}
    />
  )

  const quantas = quantasAlteracoes(alteradas, original)

  const celular = dados.colunas.find(c => c.chave === colunaCelular) || dados.colunas[0]

  return (
    <div className="grade-perm">
      <p className="text-muted small mb-2">Você altera só cargos abaixo do seu e permissões que você tem.</p>

      <div className="grade-perm-tabela tbx">
        <div className="tw">
          <table className="table align-middle tc">
            <thead>
              <tr>
                <th className="grade-perm-nome">Permissão</th>
                {dados.colunas.map(c => (
                  <th key={c.chave} className="text-center">
                    {c.nome}
                    {!c.podeAlterar && <div className="small text-muted fw-normal">só leitura</div>}
                    {c.posicao != null && <div className="small text-muted fw-normal">posição {c.posicao}</div>}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {grupos.map(g => [
                <tr key={`g-${g.grupo}`} className="grade-perm-grupo">
                  <th colSpan={dados.colunas.length + 1}>{g.grupo}</th>
                </tr>,
                ...g.itens.map(item => (
                  <tr key={item.chave}>
                    <td className="grade-perm-nome">
                      {item.rotulo}
                      <div className="small text-muted">{item.descricao}</div>
                    </td>
                    {dados.colunas.map(c => (
                      <td key={c.chave} className="text-center">
                        {caixa(c, item)}
                      </td>
                    ))}
                  </tr>
                )),
              ])}
            </tbody>
          </table>
        </div>
      </div>

      {celular && (
        <div className="grade-perm-celular">
          <label className="form-label small" htmlFor="grade-perm-coluna">
            Cargo
          </label>
          <select
            id="grade-perm-coluna"
            className="form-select mb-3"
            value={celular.chave}
            onChange={e => setColunaCelular(e.target.value)}
          >
            {dados.colunas.map(c => (
              <option key={c.chave} value={c.chave}>
                {c.nome}
                {c.podeAlterar ? '' : ' (só leitura)'}
              </option>
            ))}
          </select>
          {grupos.map(g => (
            <div key={g.grupo} className="mb-3">
              <div className="fw-semibold mb-1">{g.grupo}</div>
              {g.itens.map(item => (
                <label key={item.chave} className="d-flex gap-2 align-items-start mb-2">
                  {caixa(celular, item)}
                  <span>
                    {item.rotulo}
                    <span className="d-block small text-muted">{item.descricao}</span>
                  </span>
                </label>
              ))}
            </div>
          ))}
        </div>
      )}

      {/* Pacote 8: barra fixa embaixo com a contagem e o único "Salvar alterações" (o do topo saiu). */}
      <div className="grade-perm-barra">
        <span aria-live="polite">{textoAlteracoes(quantas)}</span>
        <button className="btn btn-primary" disabled={!alteradas.length || salvando} onClick={salvar}>
          {textoBotaoSalvar(salvando)}
        </button>
      </div>
    </div>
  )
}
