/** Textos do certificado por projeto (sessão 36). Datas em AAAA-MM-DD. Sem "·". */

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

const numero = n => String(n).replace('.', ',')

export const textoHoras = n => `${numero(n)} ${n === 1 ? 'hora' : 'horas'}`

export const dataPorExtenso = s => `${Number(s.slice(8, 10))} de ${MESES[Number(s.slice(5, 7)) - 1]} de ${s.slice(0, 4)}`

export const textoCertificado = d =>
  `Certificamos que ${d.pessoa} participou do projeto ${d.projeto}, da Konvex Jr, de ${dataPorExtenso(d.inicio)} a ${dataPorExtenso(d.fim)}, com carga horária de ${textoHoras(d.horas)}.`

const juntar = lista => (lista.length < 2 ? lista.join('') : `${lista.slice(0, -1).join(', ')} e ${lista.at(-1)}`)

const MAX_TITULO = 80
const curto = t => (t.length > MAX_TITULO ? `${t.slice(0, MAX_TITULO - 1)}…` : t)

/**
 * "Concluiu N tarefas, entre elas: ..." quando os destaques não são todas; vazio sem destaques. Cada título vai até
 * 80 caracteres, para as assinaturas não irem para a segunda página.
 */
export function textoAtividades({ tarefasConcluidas, destaques }) {
  if (!destaques?.length) return ''
  const tarefas = `${tarefasConcluidas} ${tarefasConcluidas === 1 ? 'tarefa' : 'tarefas'}`
  const ligacao = destaques.length < tarefasConcluidas ? ', entre elas:' : ':'
  return `Concluiu ${tarefas}${ligacao} ${juntar(destaques.map(curto))}.`
}

export const textoSemHoras = n =>
  !n ? '' : n === 1 ? '1 tarefa sem horas estimadas conta como 0.' : `${n} tarefas sem horas estimadas contam como 0.`

/** Aviso do cartão: sem nenhuma hora, o certificado sairia com 0 horas; senão, quantas tarefas ficaram sem horas. */
export const avisoDoCertificado = ({ horas, tarefasSemHoras }) =>
  horas === 0
    ? 'Nenhuma hora registrada: o certificado sairia com 0 horas. Peça ao líder as horas estimadas das suas tarefas.'
    : textoSemHoras(tarefasSemHoras)

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Professor orientador da aba Certificado: nome aparado e e-mail em minúsculas; vazio ou e-mail inválido vira erro. */
export function professorDoCertificado({ orientadorNome, orientadorEmail }) {
  const nome = String(orientadorNome ?? '').trim()
  const email = String(orientadorEmail ?? '')
    .trim()
    .toLowerCase()
  if (!nome) return { erro: 'Preencha o nome do professor orientador.' }
  if (!EMAIL.test(email)) return { erro: 'Preencha um e-mail válido do professor orientador.' }
  return { orientadorNome: nome, orientadorEmail: email }
}

const SITUACOES = {
  aguardando_presidente: 'Aguardando o presidente',
  aguardando_orientador: 'Aguardando o professor',
  disponivel: 'Disponível',
  assinado: 'Assinado',
}

export const rotuloSituacao = s => SITUACOES[s] || ''

const partesSP = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Sao_Paulo',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

/** "Assinado eletronicamente por Paula em 4 de dezembro de 2026, às 20h30." (horário de São Paulo). */
export function textoAssinatura({ nome, em }) {
  const p = Object.fromEntries(partesSP.formatToParts(new Date(em)).map(x => [x.type, x.value]))
  return `Assinado eletronicamente por ${nome} em ${dataPorExtenso(`${p.year}-${p.month}-${p.day}`)}, às ${Number(p.hour)}h${p.minute}.`
}

/** Endereço público de validação de um certificado. */
export const enderecoValidacao = (raiz, codigo) => `${raiz.replace(/\/?$/, '/')}#/validar/${encodeURIComponent(codigo)}`

/** Código de 6 dígitos digitado pelo professor (tira espaços e traços). */
export const codigoDigitado = texto =>
  String(texto ?? '')
    .replace(/\D/g, '')
    .slice(0, 6)

/** "o certificado" ou "os N certificados". */
export const textoQuantos = n => (n === 1 ? 'o certificado' : `os ${n} certificados`)

/** O código pedido pelo professor ainda vale (10 minutos)? Ao recarregar a página, a tela volta ao campo do código. */
export const codigoAindaVale = (enviadoEm, agora = new Date()) =>
  Boolean(enviadoEm) && new Date(agora) - new Date(enviadoEm) < 10 * 60 * 1000
