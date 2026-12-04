/** Cálculos de tela dos relatórios da gestão (sessão 35a). Os números vêm prontos da API. */

/** Antes desta data o histórico das tarefas não era gravado (sessão 32b). */
export const INICIO_DO_HISTORICO = '2026-11-29'

export const antesDoHistorico = de => de < INICIO_DO_HISTORICO

/** Número para mostrar; nulo (sem dado) vira travessão, nunca 0. */
export const textoNumero = v => (v === null || v === undefined ? '–' : String(v))

/** Tom da célula da Alocação: 0 (vazio) a 4 (o maior valor da tabela). */
export function tomDaCelula(valor, maximo) {
  if (!valor || !maximo) return 0
  return Math.max(1, Math.min(4, Math.ceil((valor / maximo) * 4)))
}

const COLUNAS_CSV = [
  ['Pessoa', 'nome'],
  ['Concluídas', 'concluidas'],
  ['Com atraso', 'comAtraso'],
  ['No prazo (%)', 'noPrazo'],
  ['Horas estimadas', 'horasEstimadas'],
  ['Projetos', 'projetos'],
  ['Liderou', 'liderou'],
  ['Deu capacitação', 'deuCapacitacao'],
  ['Assistiu', 'assistiu'],
]

function celula(v) {
  if (v === null || v === undefined) return ''
  const texto = String(v)
  return /[;"\r\n]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto
}

/** CSV para o Excel em português: separador `;`, UTF-8 com BOM, linhas em CRLF. */
export function csvContribuicao(linhas) {
  const corpo = [COLUNAS_CSV.map(([t]) => t).join(';'), ...linhas.map(l => COLUNAS_CSV.map(([, c]) => celula(l[c])).join(';'))]
  return `\uFEFF${corpo.join('\r\n')}`
}
