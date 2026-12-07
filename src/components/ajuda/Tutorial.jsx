import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { NOME_DA_TELA } from '../../lib/ajuda'

const imagem = arquivo => import.meta.env.BASE_URL + 'assets/ajuda/' + arquivo

/** Janela comum do Dash: fecha com Esc e clique fora; foca o primeiro botão de ação. */
function Janela({ titulo, aoFechar, children, rotulo }) {
  const raiz = useRef(null)
  // O pai recria `aoFechar` a cada render: numa ref, o foco inicial não volta quando a tela se atualiza.
  const fecharRef = useRef(aoFechar)
  useLayoutEffect(() => {
    fecharRef.current = aoFechar
  })
  useEffect(() => {
    raiz.current?.querySelector('.btn-primary, .dj-item')?.focus()
    const esc = e => e.key === 'Escape' && fecharRef.current()
    document.addEventListener('keydown', esc)
    return () => document.removeEventListener('keydown', esc)
  }, [])
  return createPortal(
    <div className="dj-modal" onClick={e => e.target === e.currentTarget && aoFechar()}>
      <div ref={raiz} className="dj-cartao dj-tutorial" role="dialog" aria-modal="true" aria-label={rotulo || titulo}>
        <div className="dj-topo">
          <h2>{titulo}</h2>
          <button type="button" className="btn btn-g btn-sm" aria-label="Fechar" onClick={aoFechar}>
            Fechar
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  )
}

/** Tutorial em cartões (29b): passos numerados, com captura da tela quando ajuda. */
export function Tutorial({ tutorial, aoFechar }) {
  const [i, setI] = useState(0)
  const [semImagem, setSemImagem] = useState({})
  const passo = tutorial.passos[i]
  const ultimo = i === tutorial.passos.length - 1
  return (
    <Janela titulo={tutorial.titulo} aoFechar={aoFechar}>
      <ol className="dj-passos" aria-label="Passos">
        {tutorial.passos.map((p, n) => (
          <li key={n} className={n === i ? 'on' : n < i ? 'feito' : ''} aria-current={n === i ? 'step' : undefined} />
        ))}
      </ol>
      <p className="dj-texto">
        <b>{i + 1}.</b> {passo.texto}
      </p>
      {passo.imagem && !semImagem[passo.imagem] && (
        <img
          key={passo.imagem}
          className="dj-captura"
          src={imagem(passo.imagem)}
          alt=""
          onError={() => setSemImagem(s => ({ ...s, [passo.imagem]: true }))}
        />
      )}
      <div className="dj-pe">
        <small>
          Passo {i + 1} de {tutorial.passos.length}
        </small>
        <div className="dj-acoes">
          {i > 0 && (
            <button type="button" className="btn btn-g btn-sm" onClick={() => setI(i - 1)}>
              Voltar
            </button>
          )}
          <button type="button" className="btn btn-primary btn-sm" onClick={() => (ultimo ? aoFechar() : setI(i + 1))}>
            {ultimo ? 'Entendi' : 'Próximo'}
          </button>
        </div>
      </div>
    </Janela>
  )
}

/** Todos os tutoriais que valem para a pessoa, agrupados por tela. */
export function TodosTutoriais({ tutoriais, aoAbrir, aoFechar }) {
  const telas = [...new Set(tutoriais.map(t => t.tela))]
  return (
    <Janela titulo="Todos os tutoriais" aoFechar={aoFechar}>
      {telas.map(tela => (
        <section key={tela} className="dj-grupo">
          <h3>{NOME_DA_TELA[tela]}</h3>
          <ul className="dj-lista">
            {tutoriais
              .filter(t => t.tela === tela)
              .map(t => (
                <li key={t.id}>
                  <button type="button" className="dj-item" onClick={() => aoAbrir(t)}>
                    <span>{t.titulo}</span>
                    <em>{t.duracao}</em>
                  </button>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </Janela>
  )
}
