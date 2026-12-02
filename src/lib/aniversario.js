/** Aniversário (sessão 34a): textos da tela de parabéns e conferência da data de nascimento. */

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

/** '03-15' (mês-dia, como a API manda para quem não vê o ano) → '15 de março'. Valor estranho vira ''. */
export function textoAniversario(mesDia) {
  const m = /^(\d{2})-(\d{2})$/.exec(mesDia || '')
  if (!m) return ''
  const mes = MESES[Number(m[1]) - 1]
  const dia = Number(m[2])
  if (!mes || dia < 1 || dia > 31) return ''
  return `${dia === 1 ? '1º' : dia} de ${mes}`
}

/** 'AAAA-MM-DD' (data completa, só da própria pessoa e de quem gere o cadastro) → 'MM-DD'. */
export const mesDiaDe = nascimento => (/^\d{4}-\d{2}-\d{2}/.test(nascimento || '') ? nascimento.slice(5, 10) : '')

const primeiroNome = nome => (nome || '').trim().split(/\s+/)[0] || ''

/** Título da tela de parabéns: fala com o aniversariante, ou apresenta quem faz aniversário. */
export function tituloParabens(pessoas, meuCodigo) {
  if (!pessoas?.length) return ''
  if (pessoas.length > 1) return 'Aniversariantes de hoje'
  const [p] = pessoas
  return p.codigo === meuCodigo ? `Parabéns, ${primeiroNome(p.nome)}!` : `Hoje é aniversário de ${p.nome}`
}

/** Frase abaixo do título. Com vários, diz se a própria pessoa está entre eles. */
export function fraseParabens(pessoas, meuCodigo) {
  if (!pessoas?.length) return ''
  const souEu = pessoas.some(p => p.codigo === meuCodigo)
  if (pessoas.length === 1) return souEu ? 'A Konvex deseja um ótimo dia para você.' : 'Aproveite para dar os parabéns.'
  return souEu ? 'Hoje o dia também é seu. Parabéns!' : 'Aproveite para dar os parabéns.'
}

const anosCompletos = (nascimento, hoje) => {
  const [an, mn, dn] = nascimento.split('-').map(Number)
  const [ah, mh, dh] = hoje.split('-').map(Number)
  return ah - an - (mh < mn || (mh === mn && dh < dn) ? 1 : 0)
}

/** Problema da data de nascimento ('' se está certa): obrigatória, no passado, entre 14 e 100 anos (regra do back). */
export function erroNascimento(nascimento, hojeISO) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(nascimento || '')) return 'Informe a sua data de nascimento.'
  if (nascimento >= hojeISO) return 'A data de nascimento precisa estar no passado.'
  const idade = anosCompletos(nascimento, hojeISO)
  if (idade < 14 || idade > 100) return 'Confira o ano da data de nascimento.'
  return ''
}
