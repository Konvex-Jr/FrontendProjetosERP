/** Selo com contorno e o nome da etapa (coluna do quadro do projeto), na cor da etapa. */
export default function SeloEtapa({ coluna }) {
  if (!coluna) return null
  return (
    <span className={'sit selo-etapa kc-' + coluna.cor} title={'Etapa: ' + coluna.nome}>
      {coluna.nome}
    </span>
  )
}
