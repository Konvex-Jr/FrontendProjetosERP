/**
 * Ajuda do Dash (29b): a página do projeto avisa aqui se a pessoa organiza o projeto aberto, para os tutoriais
 * seguirem o papel naquele projeto (não a liderança em outro). Fora da página do projeto, fica null.
 */
let projetoAberto = null

export function definirProjetoDaAjuda(valor) {
  projetoAberto = valor
}

export function projetoDaAjuda() {
  return projetoAberto
}

/** Perfil → "Rever as boas-vindas e os passeios": o Dash esquece o que já mostrou nesta aba. */
export const EVENTO_AJUDA_LIMPA = 'konvex:ajuda-limpa'
