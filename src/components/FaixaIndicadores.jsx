/**
 * Faixa de indicadores (pacote 4 da revisão visual): uma caixa só, com divisores de 1 px, número em `--fs-5` e
 * rótulo em `--fs-1`. Serve aos Relatórios (Geral e Resumo) e ao Cronograma.
 * Cada item: `{ chave, numero, rotulo, nota?, alerta?, cor?, dica?, onClick? }`. `alerta` deixa o número vermelho;
 * `cor` põe o ponto de situação antes do rótulo; com `onClick` o item vira botão.
 * `rotuloEmCima`: rótulo antes do número (datas do Cronograma).
 */
export default function FaixaIndicadores({ itens, rotulo, rotuloEmCima = false, className = '' }) {
  return (
    <div
      className={'fx' + (rotuloEmCima ? ' fx-topo' : '') + (className ? ' ' + className : '')}
      aria-label={rotulo}
      role={rotulo ? 'group' : undefined}
    >
      {itens.map(i => {
        const cls = 'fx-i' + (i.alerta ? ' al' : '')
        const conteudo = (
          <>
            <b>{i.numero}</b>
            <span>
              {i.cor && <i className={'sit-p kc-' + i.cor} aria-hidden="true" />}
              {i.rotulo}
            </span>
            {i.nota && <small>{i.nota}</small>}
          </>
        )
        return i.onClick ? (
          <button key={i.chave || i.rotulo} type="button" className={cls} title={i.dica} onClick={i.onClick}>
            {conteudo}
          </button>
        ) : (
          <div key={i.chave || i.rotulo} className={cls} title={i.dica}>
            {conteudo}
          </div>
        )
      })}
    </div>
  )
}
