/** Textos do certificado por projeto (sessão 36). Datas em AAAA-MM-DD. Sem "·". */

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

const numero = n => String(n).replace('.', ',')

export const textoHoras = n => `${numero(n)} ${n === 1 ? 'hora' : 'horas'}`

export const dataPorExtenso = s => `${Number(s.slice(8, 10))} de ${MESES[Number(s.slice(5, 7)) - 1]} de ${s.slice(0, 4)}`

export const textoCertificado = d =>
  `Certificamos que ${d.pessoa} participou do projeto ${d.projeto}, da Konvex Jr, de ${dataPorExtenso(d.inicio)} a ${dataPorExtenso(d.fim)}, com carga horária de ${textoHoras(d.horas)}.`

const juntar = lista => (lista.length < 2 ? lista.join('') : `${lista.slice(0, -1).join(', ')} e ${lista.at(-1)}`)

/** "Concluiu N tarefas, entre elas: ..." quando os destaques não são todas; vazio sem destaques. */
export function textoAtividades({ tarefasConcluidas, destaques }) {
  if (!destaques?.length) return ''
  const tarefas = `${tarefasConcluidas} ${tarefasConcluidas === 1 ? 'tarefa' : 'tarefas'}`
  const ligacao = destaques.length < tarefasConcluidas ? ', entre elas:' : ':'
  return `Concluiu ${tarefas}${ligacao} ${juntar(destaques)}.`
}

export const textoSemHoras = n =>
  !n ? '' : n === 1 ? '1 tarefa sem horas estimadas conta como 0.' : `${n} tarefas sem horas estimadas contam como 0.`

/** Aviso do cartão: sem nenhuma hora, o certificado sairia com 0 horas; senão, quantas tarefas ficaram sem horas. */
export const avisoDoCertificado = ({ horas, tarefasSemHoras }) =>
  horas === 0
    ? 'Nenhuma hora registrada: o certificado sairia com 0 horas. Peça ao líder as horas estimadas das suas tarefas.'
    : textoSemHoras(tarefasSemHoras)
