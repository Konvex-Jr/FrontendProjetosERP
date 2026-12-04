const BASE = import.meta.env.BASE_URL + 'assets/'

/**
 * Painel dividido do login (marca à esquerda, formulário à direita) para as telas sem sessão. `titulo` e `texto`
 * trocam a frase da marca (as telas públicas do certificado falam com quem é de fora).
 */
export default function CascaConta({
  children,
  titulo = 'Sistema interno da Konvex',
  texto = 'Projetos, tarefas, pessoas e capacitações num lugar só.',
}) {
  return (
    <div className="lgv">
      <section className="lgv-hx">
        <img className="lgv-logo" src={BASE + 'logo-branca.webp'} width={192} height={28} alt="Konvex Jr" />
        <div className="lgv-tx">
          <h1>{titulo}</h1>
          <p>{texto}</p>
        </div>
      </section>
      <main className="lgv-mold">{children}</main>
    </div>
  )
}
