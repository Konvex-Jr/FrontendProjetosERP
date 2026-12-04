/**
 * Telas que toda pessoa logada abre mesmo sem item no menu: o perfil abre pelo avatar do topo (sessão 22);
 * a agenda saiu do menu em 25/11 e o endereço antigo (favoritos) leva ao Dashboard (`App.jsx`); o lote de
 * certificados (36) abre pelo perfil e pelo e-mail do presidente (a API recusa quem não é presidente).
 */
const SEMPRE_LIBERADAS = ['perfil', 'agenda', 'certificados']

/** Seções que existem no sistema (primeiro trecho do caminho). As de fora mostram a tela "página não existe". */
const SECOES = [
  'tarefas',
  'projetos',
  'agenda',
  'capacitacoes',
  'biblioteca',
  'estrategia',
  'precificacao',
  'usuarios',
  'perfil',
  'configuracoes',
  'certificados',
]

/** A seção (primeiro trecho do caminho, sem "/") pode abrir? Início sempre; outras só se vieram no menu (`nav`). */
export function podeAbrirSecao(secao, nav) {
  // O React Router casa rotas sem diferenciar maiúsculas: /PROJETOS abre Projetos, então a guarda também.
  secao = (secao || '').toLowerCase()
  if (!secao || SEMPRE_LIBERADAS.includes(secao)) return true
  return nav.some(([, , caminho]) => caminho === '/' + secao)
}

/**
 * O que a tela logada mostra para a seção: 'liberada' (abre a página), 'sem-acesso' (existe, mas não está
 * no menu da pessoa) ou 'inexistente' (endereço errado). Antes da 27c as duas últimas voltavam ao início sem explicar.
 */
export function situacaoDaSecao(secao, nav) {
  if (podeAbrirSecao(secao, nav)) return 'liberada'
  return SECOES.includes((secao || '').toLowerCase()) ? 'sem-acesso' : 'inexistente'
}

export const ROTA_COMPLETAR_PERFIL = '/completar-perfil'

/** Pessoa com dados obrigatórios do perfil faltando só abre a tela de completar; devolve o caminho ou null. */
export function destinoPorPendencia(pendencias) {
  return pendencias?.length ? ROTA_COMPLETAR_PERFIL : null
}

/** Telas de onde não se volta depois de entrar (voltar a elas daria volta infinita ou tela sem sentido logado). */
const SEM_VOLTA = ['/login', '/senha/', '/esqueci-senha', ROTA_COMPLETAR_PERFIL]

/**
 * Para onde ir depois de entrar (ou de completar o perfil): o endereço guardado quando a pessoa caiu no login
 * (`state.de`, ex.: link do e-mail `/tarefas?tarefa=X&projeto=Y`). Só caminho interno: começa com "/" e não com
 * "//" nem "/\"; senão (ou vazio, ou tela de conta) vai ao início.
 */
/**
 * Endereço guardado que o login deve honrar. Quem clicou em Sair não "pediu" a tela em que estava: sem isto, a
 * próxima pessoa a entrar nesta aba caía na rota da anterior (ex.: Meu perfil). `saiuDe` é a rota de onde se saiu;
 * um endereço diferente (link aberto depois, com a aba deslogada) continua valendo.
 */
export const pedidoAntesDoLogin = (de, saiuDe) => (de && de === saiuDe ? undefined : de)

export function destinoAposEntrar(de) {
  if (typeof de !== 'string' || !de.startsWith('/') || de.startsWith('//') || de.startsWith('/\\')) return '/'
  const caminho = de.split(/[?#]/)[0].toLowerCase()
  if (SEM_VOLTA.some(r => (r.endsWith('/') ? caminho.startsWith(r) : caminho === r))) return '/'
  return de
}
