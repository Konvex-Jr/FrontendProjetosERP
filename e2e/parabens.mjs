/**
 * Tela de parabéns (34a) nos e2e. Em dia de aniversário ela cobre o sistema na primeira entrada de cada
 * pessoa, e os dados fictícios sempre têm um aniversariante hoje. Os scripts que não testam essa tela
 * chamam `parabensJaVisto()` na preparação: todo mundo fica como quem já fechou a tela hoje.
 * O `aniversario-34a.mjs` usa `parabensNaoVisto()` para o contrário.
 *
 * Mexe direto no banco de dev (container `DB_CONTAINER`, padrão `konvex-dev-db-1`).
 */
import { execSync } from 'node:child_process'

const DB_CONTAINER = process.env.DB_CONTAINER || 'konvex-dev-db-1'

/** Roda um comando SQL no banco de dev e devolve a saída (sem cabeçalho nem alinhamento). */
export const sql = comando =>
  execSync(`docker exec -i ${DB_CONTAINER} psql -U postgres -d konvex_dev -v ON_ERROR_STOP=1 -At -c "${comando}"`).toString().trim()

// O servidor guarda o dia de São Paulo.
const HOJE = "(now() AT TIME ZONE 'America/Sao_Paulo')::date"

/** Todos como quem já viu a tela hoje (e as boas-vindas do Dash): nada cobre a tela em nenhum login. */
export const parabensJaVisto = () => {
  sql(`UPDATE usuarios SET parabens_visto_em = ${HOJE}`)
  // 29b: o Dash também cobriria os cliques (boas-vindas e passeios). Quem testa o Dash apaga as chaves depois.
  ajudaJaVista()
}

/** As pessoas dos e-mails (ou todas, sem argumento) voltam a ver a tela na próxima entrada. */
export const parabensNaoVisto = (...emails) =>
  sql(`UPDATE usuarios SET parabens_visto_em = NULL${emails.length ? ` WHERE email IN (${emails.map(e => `'${e}'`).join(', ')})` : ''}`)

/**
 * Ajuda do Dash (29b): todos como quem já viu as boas-vindas e desligou os passeios, para o Dash não cobrir os
 * cliques dos scripts. O `ajuda-29b.mjs` apaga as chaves das contas que testa.
 */
export const ajudaJaVista = () =>
  sql(
    "INSERT INTO ajuda_vistas (usuario_codigo, chave) SELECT codigo, c FROM usuarios, unnest(ARRAY['boas-vindas', 'passeios:desligados']) c ON CONFLICT DO NOTHING",
  )

/**
 * Os dados fictícios põem o aniversário do Caio no dia em que foram criados. Os scripts que testam os parabéns
 * levam o aniversário da pessoa para hoje (dia de São Paulo) e chamam a função devolvida no fim para restaurar.
 */
export function aniversarioHoje(email) {
  const antes = sql(`SELECT nascimento FROM usuarios WHERE email = '${email}'`)
  const SP = "(now() AT TIME ZONE 'America/Sao_Paulo')"
  sql(
    `UPDATE usuarios SET nascimento = make_date(2003, extract(month FROM ${SP})::int, extract(day FROM ${SP})::int) WHERE email = '${email}'`,
  )
  return () => sql(`UPDATE usuarios SET nascimento = ${antes ? `'${antes}'` : 'NULL'} WHERE email = '${email}'`)
}
