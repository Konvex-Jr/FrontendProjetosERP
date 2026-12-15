# Padrões de interface

O que toda tela nova segue, para o sistema parecer uma coisa só.

## Tela nova

1. Item no registro de módulos da API (`source/modulos/registro.ts`), que monta o menu de cada cargo.
2. Página em `src/pages/`, com entrada em `src/paginas.js` e rota em `App.jsx`.
3. Funções da API em `src/services/<módulo>.js`. Cálculo vai para `src/lib/`, com teste.
4. Ícone em `src/components/Icon.jsx`.
5. Conferência em 375 px e nos temas claro e escuro, com o levantamento no navegador.

## Dados

- **Carregar:** `useCarregar(carregar, deps, { chave })`. A `chave` guarda a última resposta e abre a tela na hora. Ela precisa conter todo valor de `deps` e toda permissão que muda o que a tela grava.
- **Troca de conta:** dado guardado fora do componente precisa ser apagado quando outra pessoa entra na mesma aba (`src/lib/memoriasDaAba.js`).
- **Menu:** tela de lista exporta `dadosDaTela`, e o menu busca os dados antes do clique.

## Permissões

A API decide e a tela obedece. Use `pode('...')` para ações gerais e os campos `podeAlterar`, `podeGerir` e `pode` que vêm em cada item. Não repita a regra na interface.

## Texto

- Pouco texto. A explicação mora nos passeios e tutoriais do Dash (`src/ajuda/conteudo.js`).
- Botão diz a ação: "Enviar link", não "OK".
- Não separe textos com ponto médio nem repita o que já está na tela.
- Erro mostra `error.message`: a API já diz qual campo corrigir.

## Componentes

| Preciso de | Uso |
| --- | --- |
| Lista com busca, filtro e ordenação | `Table` |
| Formulário numa janela | `FormModal` |
| Data ou hora | `CampoData` e `CampoHora`, sempre em dd/mm/aaaa |
| Ações de um item | `ActionMenu` |
| Avisar, confirmar ou mostrar erro | `src/lib/alerts.js` |
| Espera no carregamento | `Esqueleto` |
| Página sem acesso ou inexistente | `TelaAviso` |
| PDF | Componente `*Impressao` com `useImprimirAoMontar` |

## Cores e estilos

As cores são variáveis em `src/styles/theme.css`, com os valores do tema escuro no mesmo arquivo. Não escreva cor fixa no componente.

| Variável | Uso |
| --- | --- |
| `--t` | Marinho: estrutura e botão principal de formulário |
| `--ac` | Laranja: a ação de destaque da tela. Nunca em texto pequeno |
| `--tx`, `--mu` | Texto e texto de apoio |
| `--bg`, `--c`, `--ln` | Fundo, cartão e linha |
| `--ok`, `--wa`, `--er` | Certo, atenção e erro |

As regras de celular ficam só em `src/styles/responsive.css`. A fonte é a Inter, servida pelo próprio sistema.
