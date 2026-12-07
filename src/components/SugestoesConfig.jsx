import Table from './Table'
import Esqueleto from './Esqueleto'
import useCarregar from '../lib/useCarregar'
import { linhaSugestao } from '../lib/ajuda'
import { sugestoes } from '../services/ajuda'
import { useApp } from '../context/AppContext'

const COLUNAS = [
  { k: 'quando', l: 'Data', get: x => x.ordem, render: x => x.quando },
  { k: 'tipo', l: 'Tipo', filter: true, fl: 'Tipo' },
  { k: 'tela', l: 'Tela' },
  { k: 'autor', l: 'Quem mandou' },
  { k: 'texto', l: 'Texto', render: x => <span className="sg-texto">{x.texto}</span> },
]

/** Configurações → Sugestões (29b): problemas e melhorias enviados pelo Dash, só para ler. Mais novas primeiro. */
export default function SugestoesConfig() {
  const { me } = useApp()
  const { dados, carregando } = useCarregar(() => sugestoes.listar(), [me], { chave: `sugestoes:${me}` })
  if (!dados) return carregando ? <Esqueleto /> : <div className="card card-body">Não foi possível carregar as sugestões.</div>
  return (
    <Table
      cols={COLUNAS}
      rows={(dados.sugestoes || []).map(linhaSugestao)}
      itens={['sugestão', 'sugestões']}
      porPagina={20}
      vazio="Nenhuma sugestão ainda. Quando alguém mandar uma pelo Dash, ela aparece aqui."
    />
  )
}
