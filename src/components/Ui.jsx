import Ic from './Icon'
import Avatar from './Avatar'

/** Peças pequenas de interface usadas em várias telas. */

/** Avatares (iniciais) das pessoas de `ids`, com o nome no title. */
export const Av = ({ D, ids, max = 4 }) => {
  const extras = ids.length > max ? ids.length - (max - 1) : 0
  const vistos = extras ? ids.slice(0, max - 1) : ids
  const nomes = ids.map(i => D.u.find(x => x.id == i)?.nome).filter(Boolean)
  return (
    <span className="av-pilha">
      {vistos.map(i => {
        const u = D.u.find(x => x.id == i)
        return <Avatar key={i} pessoa={u} title={u?.nome} />
      })}
      {extras > 0 && (
        <span className="av av-mais" title={nomes.slice(max - 1).join(', ')}>
          +{extras}
        </span>
      )}
    </span>
  )
}

/** Nota de 1 a 5. Com `set` vira seletor (radiogroup); sem ele, só mostra. */
export const Stars = ({ n, set }) => (
  <span className="stars" role={set ? 'radiogroup' : 'img'} aria-label={'Nota ' + n + ' de 5'}>
    {[1, 2, 3, 4, 5].map(i =>
      set ? (
        <button
          type="button"
          key={i}
          role="radio"
          aria-checked={n == i}
          className={'st1' + (i <= n ? ' on' : '')}
          aria-label={i + ' de 5'}
          onClick={() => set(i)}
        >
          <Ic k="star" />
        </button>
      ) : (
        <span key={i} className={'st1' + (i <= n ? ' on' : '')}>
          <Ic k="star" />
        </span>
      ),
    )}
  </span>
)

/** Barra de progresso: `v` em %, ou `parts` = [[largura %, classe, opacidade], ...] para barra empilhada. */
export function Prog({ v, cls = '', parts }) {
  return (
    <div className="progress">
      {parts ? (
        parts.map(([w, c, o], i) => <div key={i} className={'progress-bar ' + c} style={{ width: w + '%', opacity: o }} />)
      ) : (
        <div className={'progress-bar ' + cls} style={{ width: v + '%' }} />
      )}
    </div>
  )
}

/** Título da tela, subtítulo e, à direita, os botões (`children`), que quebram linha no celular. */
export const PageBar = ({ title, sub, children }) => (
  <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
    <div>
      <h1>{title}</h1>
      {sub && <p className="text-mu mb-0">{sub}</p>}
    </div>
    {children && <div className="d-flex flex-wrap align-items-center gap-2">{children}</div>}
  </div>
)

/**
 * Opções (troca a forma de ver os mesmos dados): `items` = [[chave, rótulo]]; o ativo ganha a classe `on` e
 * `aria-pressed`. `junto`: controle segmentado (botões colados, 2 a 4 opções). Para trocar de seção, use `Abas`.
 */
export const Seg = ({ items, value, onChange, junto = false, rotulo }) => (
  <div className={junto ? 'seg' : 'd-flex flex-wrap gap-2'} role="group" aria-label={rotulo}>
    {items.map(([k, l]) => (
      <button
        key={k}
        type="button"
        className={'btn btn-g' + (value == k ? ' on' : '')}
        aria-pressed={value == k}
        onClick={() => onChange(k)}
      >
        {l}
      </button>
    ))}
  </div>
)

/**
 * Abas (troca a seção da tela): texto com traço embaixo; a ativa leva `aria-current`. No celular, uma linha que
 * rola na horizontal. `items` = [[chave, rótulo]].
 */
export const Abas = ({ items, value, onChange, rotulo = 'Seções', ...resto }) => (
  <nav className="abas" aria-label={rotulo} {...resto}>
    {items.map(([k, l]) => (
      <button
        key={k}
        type="button"
        className={'aba' + (value == k ? ' on' : '')}
        aria-current={value == k ? 'true' : undefined}
        onClick={() => onChange(k)}
      >
        {l}
      </button>
    ))}
  </nav>
)
