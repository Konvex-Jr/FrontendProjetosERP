/** Cálculo do cronograma do projeto (sessão 33a). Função pura: a tela e o PDF só desenham o resultado. */
import { diasUteis, ehDiaUtil, folgaEmDiasUteis } from './diasUteis.js'

const DIA = 86_400_000
const dia = s => (s ? String(s).slice(0, 10) : null)
const tempo = s => Date.parse(`${s}T00:00:00Z`)
const paraIso = t => new Date(t).toISOString().slice(0, 10)
const segundaDe = s => paraIso(tempo(s) - ((new Date(tempo(s)).getUTCDay() + 6) % 7) * DIA)
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

const menor = lista => lista.reduce((a, b) => (a === null || b < a ? b : a), null)
const maior = lista => lista.reduce((a, b) => (a === null || b > a ? b : a), null)

const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0)
function porData(a, b) {
  // Sem campo de criação na tela: o código desempata (spec 5.2: início, prazo, criação).
  return (
    cmp(dia(a.inicio), dia(b.inicio)) ||
    cmp(dia(a.fim), dia(b.fim)) ||
    cmp(a.criadoEm || '', b.criadoEm || '') ||
    cmp(String(a.id), String(b.id))
  )
}

function nomeSenioridade(u) {
  if (!u?.senioridade) return 'Sem senioridade'
  if (u.senioridadeRef?.nome) return u.senioridadeRef.nome
  const s = String(u.senioridade)
  return s.charAt(0).toUpperCase() + s.slice(1)
}

/** "Sênior (2) + Júnior (1)"; "—" sem responsável. */
function perfilDe(responsaveis, gente) {
  if (!responsaveis?.length) return '—'
  const cont = new Map()
  for (const id of responsaveis) {
    const nome = nomeSenioridade(gente.find(u => u.id == id))
    cont.set(nome, (cont.get(nome) || 0) + 1)
  }
  return [...cont.entries()]
    .sort((a, b) => b[1] - a[1] || cmp(a[0], b[0]))
    .map(([nome, n]) => `${nome} (${n})`)
    .join(' + ')
}

function semanasDe(de, ate, pausas) {
  const so = tipo => pausas.filter(p => p.tipo === tipo)
  const semanas = []
  let mesAnterior = null
  for (let t = tempo(segundaDe(de)); t <= tempo(ate); t += 7 * DIA) {
    const segunda = paraIso(t)
    const dias = Array.from({ length: 7 }, (_, i) => paraIso(t + i * DIA))
    const mes = segunda.slice(0, 7)
    semanas.push({
      segunda,
      rotuloMes: mes === mesAnterior ? '' : `${MESES[Number(mes.slice(5)) - 1]} ${mes.slice(0, 4)}`,
      pausa: dias.slice(0, 5).every(x => so('pausa').some(p => dia(p.inicio) <= x && x <= dia(p.fim))),
      feriado: dias.some(x => so('feriado').some(p => dia(p.inicio) <= x && x <= dia(p.fim))),
    })
    mesAnterior = mes
  }
  return semanas
}

function datasImportantes({ inicio, prazoFinal, conclusaoPrevista, pausas }) {
  const de = inicio
  const ate = maior([prazoFinal, conclusaoPrevista].filter(Boolean))
  if (!de || !ate) return []
  const itens = [{ data: de, texto: 'Início do projeto', tipo: 'inicio' }]
  for (const p of pausas) {
    const i = dia(p.inicio)
    const f = dia(p.fim)
    if (f < de || i > ate) continue
    const texto = p.nome
    itens.push({ data: i < de ? de : i, texto, tipo: p.tipo === 'feriado' ? 'feriado' : 'pausa' })
  }
  if (prazoFinal) itens.push({ data: prazoFinal, texto: 'Prazo final', tipo: 'prazo' })
  if (conclusaoPrevista) itens.push({ data: conclusaoPrevista, texto: 'Conclusão prevista', tipo: 'conclusao' })
  const ordem = { inicio: 0, feriado: 1, pausa: 1, prazo: 2, conclusao: 3 }
  return itens.sort((a, b) => cmp(a.data, b.data) || ordem[a.tipo] - ordem[b.tipo])
}

export function montarCronograma({ projeto, fases = [], tarefas = [], pausas = [], gente = [], hoje }) {
  const pa = pausas || []
  const hojeIso = dia(hoje)
  const inicio = dia(projeto?.inicio)
  const prazoFinal = dia(projeto?.fim)

  const ordenadas = [...fases].sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0))
  const codigos = new Set(ordenadas.map(f => f.codigo))
  const buckets = ordenadas.map(f => ({ fase: f, lista: tarefas.filter(t => t.faseId === f.codigo) }))
  const soltas = tarefas.filter(t => !t.faseId || !codigos.has(t.faseId))
  if (soltas.length) buckets.push({ fase: null, lista: soltas })

  // Número de 1 a N na ordem final.
  const numeros = new Map()
  let n = 0
  for (const b of buckets) {
    b.lista.sort(porData)
    for (const t of b.lista) numeros.set(t.id, ++n)
  }

  const grupos = buckets.map(({ fase, lista }) => {
    const gi = menor(lista.map(t => dia(t.inicio)))
    const gf = maior(lista.map(t => dia(t.fim)))
    return {
      fase,
      inicio: gi,
      fim: gf,
      diasUteis: lista.length ? diasUteis(gi, gf, pa) : null,
      progresso: lista.length ? Math.round((lista.filter(t => t.status === 'concluida').length / lista.length) * 100) : null,
      tarefas: lista.map(t => ({
        ...t,
        n: numeros.get(t.id),
        diasUteis: diasUteis(dia(t.inicio), dia(t.fim), pa),
        pessoas: (t.responsaveis || []).length,
        perfil: perfilDe(t.responsaveis, gente),
        dependeDeN: (t.dependeDe || [])
          .map(id => numeros.get(id))
          .filter(x => x !== undefined)
          .sort((a, b) => a - b),
        atrasada: t.status !== 'concluida' && t.status !== 'analise' && !!hojeIso && dia(t.fim) < hojeIso,
      })),
    }
  })

  const conclusaoPrevista = maior(tarefas.map(t => dia(t.fim)))
  const folga = conclusaoPrevista && prazoFinal ? folgaEmDiasUteis(conclusaoPrevista, prazoFinal, pa) : null
  const comHoras = tarefas.filter(t => Number(t.horas) > 0)
  const de = menor([inicio, ...tarefas.map(t => dia(t.inicio))].filter(Boolean))
  const ate = maior([prazoFinal, conclusaoPrevista].filter(Boolean))

  return {
    inicio,
    prazoFinal,
    conclusaoPrevista,
    folga,
    esforco: { horas: comHoras.reduce((s, t) => s + Number(t.horas), 0), comHoras: comHoras.length, total: tarefas.length },
    equipe: (projeto?.membros || []).length,
    grupos,
    semanas: de && ate ? semanasDe(de, ate, pa) : [],
    datasImportantes: datasImportantes({ inicio, prazoFinal, conclusaoPrevista, pausas: pa }),
  }
}

export { ehDiaUtil }

/** Dia de hoje em São Paulo, AAAA-MM-DD (o `hoje` do cronograma; nunca o dia em UTC). */
export function hojeEmSaoPaulo(agora = new Date()) {
  const partes = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' })
      .formatToParts(agora)
      .map(p => [p.type, p.value]),
  )
  return `${partes.year}-${partes.month}-${partes.day}`
}

/** Posição de [inicio, fim] na grade, em semanas contadas da primeira segunda (`ate` já inclui o dia do fim). */
export function trechoNaGrade(primeiraSegunda, inicio, fim) {
  const semanas = s => (tempo(dia(s)) - tempo(primeiraSegunda)) / DIA / 7
  return { de: semanas(inicio), ate: semanas(fim) + 1 / 7 }
}

/** Pausas (não feriados) que cortam [inicio, fim], recortadas ao trecho: a barra fica clara nelas. */
export function pausasNoTrecho(inicio, fim, pausas = []) {
  const i = dia(inicio)
  const f = dia(fim)
  return pausas
    .filter(p => p.tipo === 'pausa' && dia(p.inicio) <= f && dia(p.fim) >= i)
    .map(p => ({ inicio: dia(p.inicio) < i ? i : dia(p.inicio), fim: dia(p.fim) > f ? f : dia(p.fim) }))
}

// Lista de fases para o PUT /projetos/:codigo/fases: a ordem da lista é a ordem das fases.
const paraGravar = f => ({
  ...(f.codigo ? { codigo: f.codigo } : {}),
  nome: String(f.nome || '').trim(),
  entrega: String(f.entrega || '').trim() || null,
  cor: f.cor,
})
const naOrdem = fases => [...(fases || [])].sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0))

/** Fases com `fase` trocada (mesmo código) ou acrescentada no fim. */
export function comFase(fases, fase) {
  const lista = naOrdem(fases).map(paraGravar)
  const i = fase.codigo ? lista.findIndex(f => f.codigo === fase.codigo) : -1
  if (i < 0) return [...lista, paraGravar(fase)]
  return lista.map((f, j) => (j === i ? paraGravar(fase) : f))
}

/** Fases sem a de `codigo` (as tarefas dela vão para "Sem fase" na API). */
export const semFase = (fases, codigo) =>
  naOrdem(fases)
    .filter(f => f.codigo !== codigo)
    .map(paraGravar)

/** Fases com a de `codigo` andando `delta` posições (fora dos limites, a mesma ordem). */
export function moverFase(fases, codigo, delta) {
  const lista = naOrdem(fases).map(paraGravar)
  const i = lista.findIndex(f => f.codigo === codigo)
  const j = i + delta
  if (i < 0 || j < 0 || j >= lista.length) return lista
  const [fase] = lista.splice(i, 1)
  lista.splice(j, 0, fase)
  return lista
}
