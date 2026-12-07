import { useEffect, useLayoutEffect, useRef } from 'react'
import { createPortal } from 'react-dom'

const bandeira = import.meta.env.BASE_URL + 'assets/dash/dash-bandeira.webp'

/**
 * Boas-vindas do Dash (29b), na primeira entrada. `aoEscolher('passeio' | 'agora-nao' | 'fechou')`:
 * só "Agora não" desliga os passeios; fechar por Esc ou clique fora só marca as boas-vindas como vistas.
 */
export default function BoasVindas({ nome, aoEscolher }) {
  const comecar = useRef(null)
  // O pai recria `aoEscolher` a cada render: guardado numa ref, o foco vai ao botão só ao abrir.
  const escolher = useRef(aoEscolher)
  useLayoutEffect(() => {
    escolher.current = aoEscolher
  })
  useEffect(() => {
    comecar.current?.focus()
    const esc = e => e.key === 'Escape' && escolher.current('fechou')
    document.addEventListener('keydown', esc)
    return () => document.removeEventListener('keydown', esc)
  }, [])

  return createPortal(
    <div className="dj-modal" onClick={e => e.target === e.currentTarget && aoEscolher('fechou')}>
      <div className="dj-cartao dj-boas" role="dialog" aria-modal="true" aria-labelledby="dj-boas-titulo">
        <img className="dj-grande" src={bandeira} alt="O Dash, mascote da Konvex, com a bandeira" width={260} height={173} />
        <h2 id="dj-boas-titulo">Olá{nome ? `, ${nome}` : ''}! Eu sou o Dash</h2>
        <p>Sou o mascote da Konvex e vou te mostrar o sistema. É rápido: em cada tela, um passeio curto.</p>
        <ul className="dj-resumo">
          <li>
            <strong>Menu</strong> com o que você usa, em Trabalho, Equipe e Gestão.
          </li>
          <li>
            <strong>Sininho</strong> com o que precisa de você.
          </li>
          <li>
            <strong>Eu</strong> fico no canto da tela, para tirar dúvidas e levar suas sugestões.
          </li>
        </ul>
        <div className="dj-acoes">
          <button ref={comecar} type="button" className="btn btn-primary" onClick={() => aoEscolher('passeio')}>
            Começar o passeio
          </button>
          <button type="button" className="btn btn-g" onClick={() => aoEscolher('agora-nao')}>
            Agora não
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
