/**
 * Datas e horas escritas no formato brasileiro (dd/mm/aaaa e HH:MM 24 h), para o CampoData e o CampoHora.
 * O Chrome desenha o input nativo de data no idioma do navegador (mm/dd/aaaa em inglês), por isso o campo é próprio.
 * Por dentro, o valor segue em 'AAAA-MM-DD' e 'HH:MM'.
 */

/** Meses em português, de janeiro (0) a dezembro (11). */
export const MESES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
]

/** Iniciais dos dias da semana, começando no domingo. */
export const DIAS_SEMANA = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']
/** Nomes dos dias da semana (para leitores de tela). */
export const NOMES_DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']

const dois = n => String(n).padStart(2, '0')

/** Ano, mês (1 a 12) e dia formam uma data que existe? */
const existe = (a, m, d) => {
  if (a < 1 || m < 1 || m > 12 || d < 1) return false
  return d <= new Date(a, m, 0).getDate()
}

/** 'AAAA-MM-DD' (ano, mês e dia; mês de 0 a 11) a partir dos números. */
export const isoDe = (a, m0, d) => `${String(a).padStart(4, '0')}-${dois(m0 + 1)}-${dois(d)}`

/** 'AAAA-MM-DD' → 'dd/mm/aaaa'. Vazio ou data que não existe = ''. */
export function isoParaBr(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '')
  if (!m || !existe(+m[1], +m[2], +m[3])) return ''
  return `${m[3]}/${m[2]}/${m[1]}`
}

/** 'dd/mm/aaaa' → 'AAAA-MM-DD'. Incompleta ou data que não existe (31/02, 29/02 fora do bissexto) = null. */
export function brParaIso(texto) {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(texto || '')
  if (!m || !existe(+m[3], +m[2], +m[1])) return null
  return `${m[3]}-${m[2]}-${m[1]}`
}

/** Deixa só os dígitos e põe as barras: '28022026' → '28/02/2026' (até 10 caracteres). */
export function mascararData(texto) {
  const n = String(texto ?? '')
    .replace(/\D/g, '')
    .slice(0, 8)
  if (n.length <= 2) return n
  if (n.length <= 4) return `${n.slice(0, 2)}/${n.slice(2)}`
  return `${n.slice(0, 2)}/${n.slice(2, 4)}/${n.slice(4)}`
}

/** Deixa só os dígitos e põe os dois-pontos: '1430' → '14:30' (até 5 caracteres). */
export function mascararHora(texto) {
  const n = String(texto ?? '')
    .replace(/\D/g, '')
    .slice(0, 4)
  return n.length <= 2 ? n : `${n.slice(0, 2)}:${n.slice(2)}`
}

/** 'HH:MM' de 00:00 a 23:59. */
export const horaValida = texto => /^([01]\d|2[0-3]):[0-5]\d$/.test(texto || '')

/**
 * Dias da grade de um mês (mês de 0 a 11), em semanas completas de domingo a sábado.
 * Cada dia: `{ iso, dia, doMes }`; `doMes` = false nos dias do mês anterior ou seguinte.
 */
export function diasDoCalendario(ano, mes0) {
  const inicio = new Date(ano, mes0, 1)
  inicio.setDate(1 - inicio.getDay())
  const fim = new Date(ano, mes0 + 1, 0)
  fim.setDate(fim.getDate() + (6 - fim.getDay()))
  const dias = []
  for (const x = inicio; x <= fim; x.setDate(x.getDate() + 1))
    dias.push({ iso: isoDe(x.getFullYear(), x.getMonth(), x.getDate()), dia: x.getDate(), doMes: x.getMonth() === mes0 })
  return dias
}
