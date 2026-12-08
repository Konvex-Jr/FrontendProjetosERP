import { useNavigate } from 'react-router-dom'
import Ic from './Icon'

const TEXTOS = {
  inexistente: {
    icone: 'link',
    titulo: 'Essa página não existe',
    texto: 'Confira o endereço ou volte ao início.',
  },
  'sem-acesso': {
    icone: 'lock',
    titulo: 'Esta tela não está liberada para você',
    texto: 'Se precisar dela, fale com a gestão.',
  },
}

/** Tela de "página não existe" (`tipo="inexistente"`) ou "sem acesso" dentro do Layout, com o botão de voltar ao início (27c). */
export default function TelaAviso({ tipo }) {
  const navigate = useNavigate(),
    { icone, titulo, texto } = TEXTOS[tipo]
  return (
    <section className="tela-aviso">
      <span className="tela-aviso-ic" aria-hidden="true">
        <Ic k={icone} />
      </span>
      <h1>{titulo}</h1>
      <p>{texto}</p>
      <button type="button" className="btn btn-dk" onClick={() => navigate('/')}>
        Ir para o início
      </button>
    </section>
  )
}
