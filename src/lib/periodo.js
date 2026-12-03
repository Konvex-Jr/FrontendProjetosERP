/** Períodos do seletor de ocupação (sessão 32b). Datas são AAAA-MM-DD tratadas em UTC, nunca no fuso local. */

export const PERIODOS = [
  ['semana', 'Esta semana'],
  ['duasSemanas', 'Próximas 2 semanas'],
  ['mes', 'Este mês'],
  ['ano', 'Este ano'],
  ['anoPassado', 'Ano passado'],
  ['datas', 'Escolher datas'],
]

/** Períodos de Relatórios (sessão 35a): sem "Próximas 2 semanas", com os semestres. */
export const PERIODOS_RELATORIO = [
  ['semana', 'Esta semana'],
  ['mes', 'Este mês'],
  ['semestre', 'Este semestre'],
  ['semestrePassado', 'Semestre passado'],
  ['ano', 'Este ano'],
  ['anoPassado', 'Ano passado'],
  ['datas', 'Escolher datas'],
]

const DIA = 86_400_000
const data = iso => new Date(`${String(iso).slice(0, 10)}T00:00:00Z`)
const iso = d => d.toISOString().slice(0, 10)
const valida = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && iso(data(s)) === s

/** Hoje no relógio local, AAAA-MM-DD. */
export function hojeLocal() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function segunda(hoje) {
  const d = data(hoje)
  return new Date(d.getTime() - ((d.getUTCDay() + 6) % 7) * DIA)
}

/** `{ de, ate }` do período. `datas` usa `{ de, ate }` informados (invertidos são trocados; incompletos caem na semana). */
export function intervaloDoPeriodo(tipo, hoje = hojeLocal(), datas = {}) {
  const ano = Number(hoje.slice(0, 4))
  const mes = Number(hoje.slice(5, 7))
  const s = segunda(hoje)
  switch (tipo) {
    case 'duasSemanas':
      return { de: iso(s), ate: iso(new Date(s.getTime() + 13 * DIA)) }
    case 'mes':
      return { de: `${hoje.slice(0, 7)}-01`, ate: iso(new Date(Date.UTC(ano, mes, 0))) }
    case 'semestre':
      return mes <= 6 ? { de: `${ano}-01-01`, ate: `${ano}-06-30` } : { de: `${ano}-07-01`, ate: `${ano}-12-31` }
    case 'semestrePassado':
      return mes <= 6 ? { de: `${ano - 1}-07-01`, ate: `${ano - 1}-12-31` } : { de: `${ano}-01-01`, ate: `${ano}-06-30` }
    case 'ano':
      return { de: `${ano}-01-01`, ate: `${ano}-12-31` }
    case 'anoPassado':
      return { de: `${ano - 1}-01-01`, ate: `${ano - 1}-12-31` }
    case 'datas':
      if (valida(datas.de) && valida(datas.ate))
        return datas.de <= datas.ate ? { de: datas.de, ate: datas.ate } : { de: datas.ate, ate: datas.de }
      return intervaloDoPeriodo('semana', hoje)
    default:
      return { de: iso(s), ate: iso(new Date(s.getTime() + 6 * DIA)) }
  }
}

const curto = (d, comAno) => `${d.slice(8, 10)}/${d.slice(5, 7)}${comAno ? `/${d.slice(0, 4)}` : ''}`

/** "23/11 a 29/11"; com o ano quando as pontas são de anos diferentes. */
export function rotuloIntervalo({ de, ate }) {
  const comAno = de.slice(0, 4) !== ate.slice(0, 4)
  return `${curto(de, comAno)} a ${curto(ate, comAno)}`
}

const TITULOS = {
  semana: 'Tarefas da semana',
  duasSemanas: 'Tarefas das próximas 2 semanas',
  mes: 'Tarefas do mês',
  ano: 'Tarefas do ano',
  anoPassado: 'Tarefas do ano passado',
}

/** Título do cartão de tarefas do perfil, pelo período escolhido. */
export const tituloDoPeriodo = tipo => TITULOS[tipo] || 'Tarefas do período'
