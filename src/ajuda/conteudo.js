/**
 * Textos do Dash (sessão 29b): passeio da primeira visita a cada tela e tutoriais "como funciona".
 * Regras de escrita: o Dash fala em primeira pessoa, com "você", frases curtas; nunca "·" nem emoji.
 * `alvo` = valor do atributo `data-ajuda` de um elemento fixo da tela; passo sem alvo visível é pulado.
 * `quando(ctx)`: ctx = { pode, lideraAlgum, projeto: { organiza } | null } (ver lib/ajuda.js).
 * `imagem`: arquivo em public/assets/ajuda/, gerado por `npm run capturas:ajuda`.
 */

/** Organiza tarefas e quadro: a gestão, quem lidera algum projeto ou, na página do projeto, quem organiza aquele. */
const organiza = c => (c.projeto ? c.projeto.organiza : c.lideraAlgum || c.pode('projetos.abrirTodos') || c.pode('projetos.abrirDaArea'))
const aprova = c => (c.projeto ? c.projeto.organiza : c.lideraAlgum || c.pode('tarefas.aprovar'))

export const PASSEIOS = {
  dashboard: [
    {
      alvo: 'menu',
      titulo: 'O menu',
      texto: 'Tudo do sistema está aqui, separado em Trabalho, Equipe e Gestão. Você só vê o que o seu cargo usa.',
    },
    {
      alvo: 'sininho',
      titulo: 'O sininho',
      texto: 'Eu aviso por aqui quando uma tarefa chega para você, quando algo vence e quando alguém precisa da sua resposta.',
    },
    { alvo: 'dashboard-agenda', titulo: 'Sua agenda', texto: 'Reuniões, prazos e capacitações do mês ficam juntos aqui.' },
    {
      alvo: 'perfil-topo',
      titulo: 'Seu perfil',
      texto: 'Clique na sua foto para abrir o perfil: seus dados, suas áreas e a conexão com o Google Agenda.',
    },
    {
      alvo: 'dash',
      titulo: 'Eu fico aqui',
      texto: 'Sempre que tiver dúvida, me chame. Mostro como cada tela funciona e levo sua sugestão para a diretoria.',
    },
  ],
  tarefas: [
    {
      alvo: 'visoes-tarefas',
      titulo: 'Quadro ou lista',
      texto: 'Veja suas tarefas no quadro, por semana, ou numa lista com ordem e busca.',
    },
    {
      alvo: 'filtros-tarefas',
      titulo: 'Filtros',
      texto: 'Escolha o projeto, a situação e o prazo. Os filtros ficam guardados enquanto a aba estiver aberta.',
    },
    { alvo: 'nova-tarefa', titulo: 'Nova tarefa', texto: 'Crie uma tarefa num projeto de que você participa, com responsáveis e prazo.' },
    { alvo: 'dash', titulo: 'Quer saber mais?', texto: 'Clique em mim para ver como mover tarefas, pedir aprovação e usar o checklist.' },
  ],
  projetos: [
    {
      alvo: 'visoes-projetos',
      titulo: 'Cartões ou lista',
      texto: 'Escolha como ver os projetos. Projeto que você não abre aparece como cartão, com nome, equipe e progresso.',
    },
    { alvo: 'filtros-projetos', titulo: 'Filtros', texto: 'Filtre por situação, tipo, área e classe. A tela começa nos projetos ativos.' },
    {
      alvo: 'novo-projeto',
      titulo: 'Novo projeto',
      texto: 'Quem pode criar projetos escolhe aqui o líder, a classe e a equipe inicial.',
      permissao: 'projetos.editar',
    },
    { alvo: 'dash', titulo: 'Quer saber mais?', texto: 'Clique em mim para entender quem abre cada projeto.' },
  ],
  projeto: [
    { alvo: 'abas-projeto', titulo: 'As abas do projeto', texto: 'Tarefas, Visão geral, Equipe e Biblioteca do projeto ficam aqui.' },
    {
      alvo: 'modos-projeto',
      titulo: 'Kanban, Cronograma e Requisitos',
      texto: 'O mesmo trabalho em três jeitos: o quadro, as fases no tempo e a lista de requisitos.',
    },
    {
      alvo: 'nova-tarefa',
      titulo: 'Nova tarefa',
      texto: 'Quem está na equipe cria tarefas aqui. Também dá para usar o "+" de uma coluna do quadro.',
    },
    { alvo: 'dash', titulo: 'Quer saber mais?', texto: 'Clique em mim para ver como funcionam as colunas, o cronograma e os requisitos.' },
  ],
  capacitacoes: [
    { alvo: 'visoes-capacitacoes', titulo: 'Lista ou calendário', texto: 'Veja as capacitações numa lista ou no calendário do mês.' },
    {
      alvo: 'nova-capacitacao',
      titulo: 'Nova capacitação',
      texto: 'Quem organiza capacitações marca data, instrutor e vagas por aqui.',
      permissao: 'capacitacoes.editar',
    },
    { alvo: 'dash', titulo: 'Quer saber mais?', texto: 'Clique em mim para ver como se inscrever e avaliar.' },
  ],
  biblioteca: [
    { alvo: 'filtros-biblioteca', titulo: 'Busca', texto: 'Procure no título, no texto e nas tags. Acentos não atrapalham.' },
    { alvo: 'nova-biblioteca', titulo: 'Novo item', texto: 'Guarde um documento, uma pesquisa ou um aprendizado, com links e anexos.' },
    { alvo: 'dash', titulo: 'Quer saber mais?', texto: 'Clique em mim para ver quem enxerga cada item.' },
  ],
  perfil: [
    {
      alvo: 'perfil-cabecalho',
      titulo: 'Área e cargo',
      texto: 'Sua área e seu cargo ficam abaixo do nome. Quem muda é a gestão, em Pessoas.',
    },
    {
      alvo: 'perfil-editar',
      titulo: 'Seus dados',
      texto: 'Mantenha telefone, curso, links e apresentação em dia. A equipe usa para te encontrar.',
    },
    {
      alvo: 'perfil-google',
      titulo: 'Google Agenda',
      texto: 'Conecte sua conta @konvexjr.com.br para ver seus compromissos na agenda do sistema.',
    },
    { alvo: 'perfil-email', titulo: 'Avisos por e-mail', texto: 'Escolha se quer receber por e-mail os avisos de tarefas e prazos.' },
  ],
}

export const TUTORIAIS = [
  {
    id: 'sininho',
    tela: 'dashboard',
    titulo: 'Como funciona o sininho',
    duracao: '1 min',
    passos: [
      { texto: 'O número no sininho diz quantas coisas pedem a sua atenção.', imagem: 'sininho.webp' },
      { texto: '"Precisa de você" mostra o que depende de você: tarefas atrasadas, que vencem hoje ou amanhã, e pedidos para responder.' },
      { texto: '"Novidades" mostra o que aconteceu: tarefa recebida, tarefa aprovada ou devolvida, capacitação nova.' },
      { texto: 'Quem aprova tarefas pode aprovar ou devolver direto pelo sininho.', quando: aprova },
      { texto: '"Equipe" mostra quem está com tarefas demais.', quando: c => c.pode('gestao.visoes') },
      { texto: 'Clique num aviso para abrir a tarefa. Em Meu perfil você escolhe se também quer os avisos por e-mail.' },
    ],
  },
  {
    id: 'agenda',
    tela: 'dashboard',
    titulo: 'Agenda e reuniões',
    duracao: '1 min',
    passos: [
      { texto: 'A agenda junta suas reuniões, os prazos das suas tarefas e as capacitações do mês.', imagem: 'agenda.webp' },
      {
        texto: 'Em "Nova reunião", escolha data, horário e participantes. Eles veem a reunião na agenda deles.',
        quando: c => c.pode('reunioes.criar'),
      },
      { texto: 'Com o Google Agenda conectado no seu perfil, a reunião vira um evento no Google, com os convidados.' },
    ],
  },
  {
    id: 'criar-tarefa',
    tela: 'tarefas',
    titulo: 'Criar uma tarefa',
    duracao: '1 min',
    passos: [
      { texto: 'Clique em "Nova tarefa" e escolha o projeto. Você só cria tarefas nos projetos de que participa.' },
      { texto: 'Dê um título claro, escolha os responsáveis e o prazo.', imagem: 'nova-tarefa.webp' },
      { texto: 'No checklist, quebre a tarefa em passos pequenos. Cada passo pode ter um responsável.' },
      { texto: 'Salvou? A tarefa aparece no quadro e os responsáveis recebem um aviso no sininho.' },
    ],
  },
  {
    id: 'mover-tarefa',
    tela: 'tarefas',
    titulo: 'Mover tarefas no quadro',
    duracao: '1 min',
    passos: [
      {
        texto: 'Arraste o cartão para outra coluna para mudar a situação, ou para cima e para baixo para mudar a ordem.',
        imagem: 'quadro.webp',
      },
      { texto: 'No celular, segure o cartão um instante antes de arrastar.' },
      { texto: 'Cartão com selo vermelho está atrasado.' },
      { texto: 'Cada coluna mostra 20 cartões. Use "Ver mais" para ver o resto.' },
    ],
  },
  {
    id: 'pedir-aprovacao',
    tela: 'tarefas',
    titulo: 'Concluir e pedir aprovação',
    duracao: '1 min',
    passos: [
      { texto: 'Terminou? Leve a tarefa para "Concluída" ou use "Concluir" na ficha.' },
      { texto: 'A tarefa vai para "Em análise" e quem aprova recebe um aviso. É como uma revisão: alguém confere antes de fechar.' },
      { texto: 'Se for aprovada, ela vai para "Concluída". Se for devolvida, volta para você com o motivo.' },
    ],
  },
  {
    id: 'aprovar',
    tela: 'tarefas',
    titulo: 'Aprovar ou devolver tarefas',
    duracao: '1 min',
    quando: aprova,
    passos: [
      { texto: 'Tarefas esperando você ficam na coluna "Em análise" e em "Precisa de você", no sininho.' },
      {
        texto: 'Abra a tarefa e confira o que foi feito. Use "Aprovar" para concluir ou "Devolver" para pedir ajustes.',
      },
      { texto: 'Ao devolver, explique o que falta: a pessoa recebe um aviso com o seu comentário.' },
    ],
  },
  {
    id: 'lixeira-arquivadas',
    tela: 'tarefas',
    titulo: 'Lixeira e tarefas antigas',
    duracao: '30 s',
    passos: [
      { texto: 'Tarefa excluída fica 7 dias na lixeira do projeto. Dá para restaurar nesse tempo.' },
      { texto: 'Tarefa concluída há mais de 14 dias sai do quadro. Ligue "Mostrar arquivadas" nos filtros para vê-la.' },
      { texto: 'Cada tarefa guarda um histórico do que mudou e de quem mudou.' },
    ],
  },
  {
    id: 'cartao-projeto',
    tela: 'projetos',
    titulo: 'Quem abre cada projeto',
    duracao: '30 s',
    passos: [
      { texto: 'Você abre os projetos de que participa ou participou.' },
      {
        texto: 'Os outros aparecem como cartão, com nome, classe, equipe, líder e progresso.',
        imagem: 'cartao-projeto.webp',
      },
      // Pela grade de permissões (Configurações), não pelo nome do cargo.
      { texto: 'Pelo seu cargo, você também abre todos os projetos da Konvex.', quando: ({ pode }) => pode('projetos.abrirTodos') },
      {
        texto: 'Pelo seu cargo, você também abre os projetos da sua área.',
        quando: ({ pode }) => !pode('projetos.abrirTodos') && pode('projetos.abrirDaArea'),
      },
    ],
  },
  {
    id: 'equipe-lider',
    tela: 'projeto',
    titulo: 'Equipe e líder',
    duracao: '1 min',
    passos: [
      { texto: 'Na aba Equipe você vê quem está no projeto, desde quando, e quantas tarefas cada um tem.' },
      { texto: 'O líder organiza o projeto: o quadro, o cronograma e os requisitos.' },
      { texto: 'Use "Adicionar à equipe" para chamar alguém. A ocupação de cada pessoa aparece na hora de escolher.', quando: organiza },
    ],
  },
  {
    id: 'colunas',
    tela: 'projeto',
    titulo: 'Colunas do quadro',
    duracao: '1 min',
    quando: organiza,
    passos: [
      { texto: 'Em "Editar colunas", mude o nome e a cor das colunas e crie colunas novas para o seu fluxo.', imagem: 'colunas.webp' },
      { texto: '"Em análise" e "Concluída" são fixas: é por elas que passa a aprovação.' },
    ],
  },
  {
    id: 'cronograma',
    tela: 'projeto',
    titulo: 'Cronograma e fases',
    duracao: '2 min',
    passos: [
      {
        texto: 'O cronograma mostra as tarefas no tempo, agrupadas por fase. Feriados nacionais e pausas da Konvex já ficam de fora.',
        imagem: 'cronograma.webp',
      },
      { texto: 'O líder cria as fases e liga as tarefas que dependem umas das outras.', quando: organiza },
      { texto: 'Quem não organiza o projeto consulta o cronograma, sem mudar.', quando: c => !organiza(c) },
      { texto: 'Use "PDF" para baixar o cronograma do momento, em visão geral ou detalhado.' },
    ],
  },
  {
    id: 'requisitos',
    tela: 'projeto',
    titulo: 'Requisitos',
    duracao: '1 min',
    passos: [
      {
        texto:
          'Os requisitos dizem o que o projeto precisa entregar: RF (funcional), RNF (não funcional), RN (regra de negócio) e AC (critério de aceite).',
      },
      {
        texto: 'Em "Novo requisito", cole vários de uma vez separando por ponto e vírgula. O código (RF01, RF02...) sai sozinho.',
        quando: organiza,
      },
      { texto: 'Cada tarefa pode ser ligada aos requisitos que ela atende.' },
      { texto: 'O botão "PDF" gera o documento dos requisitos para o cliente.' },
    ],
  },
  {
    id: 'capacitacoes',
    tela: 'capacitacoes',
    titulo: 'Inscrição, presença e avaliação',
    duracao: '1 min',
    passos: [
      { texto: 'Abra a capacitação e clique em "Inscrever" para garantir a vaga.' },
      { texto: 'No dia, o instrutor ou a gestão marca quem compareceu.' },
      {
        texto: 'Para fazer a chamada, abra a capacitação e marque a presença de cada inscrito.',
        quando: c => c.pode('capacitacoes.presenca'),
      },
      { texto: 'Só quem compareceu avalia. Sua avaliação ajuda a melhorar as próximas.', imagem: 'capacitacao.webp' },
    ],
  },
  {
    id: 'biblioteca',
    tela: 'biblioteca',
    titulo: 'Itens, sigilo e anexos',
    duracao: '1 min',
    passos: [
      { texto: 'Um item tem título, texto, links, tags e anexos de até 20 MB.', imagem: 'biblioteca.webp' },
      { texto: 'O sigilo escolhe quem vê: todos, só a gestão, só a equipe do projeto ou só a diretoria.' },
      { texto: 'Ligue o item a um projeto de que você participa para ele aparecer na aba Biblioteca do projeto.' },
    ],
  },
  {
    id: 'perfil',
    tela: 'perfil',
    titulo: 'Seu perfil',
    duracao: '1 min',
    passos: [
      { texto: 'Em "Trocar foto", envie uma foto JPEG, PNG ou WebP de até 5 MB.' },
      { texto: 'Sua área e seu cargo aparecem abaixo do nome. Quem muda é a gestão, em Pessoas.', imagem: 'perfil.webp' },
      { texto: 'Conecte o Google Agenda para ver seus compromissos no sistema e levar as reuniões para o Google.' },
      { texto: 'O interruptor de avisos por e-mail decide se os avisos do sininho também chegam no seu e-mail.' },
    ],
  },
]
