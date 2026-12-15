# Desenvolvimento

Como rodar, testar e medir a interface. Para começar do zero, veja o [README](../README.md#começar).

## Endereço da API

`VITE_API_URL` diz onde está a API, na linha de comando ou num `.env` (`cp .env.example .env`). O Vite grava o valor no pacote durante o build, então mudar o endereço exige outro build.

A API de desenvolvimento só aceita chamadas de `localhost:5173` e `localhost:4173`. Com a 5173 ocupada:

```bash
VITE_API_URL=http://localhost:5001 npx vite --port 4173 --strictPort
```

## Antes do PR

O CI roda nesta ordem: lint, formatação, testes, build e orçamento. Para repetir na sua máquina:

```bash
npm run lint && npm run format:check && npm test && npm run build && npm run orcamento
```

Os testes ficam em `test/*.test.js` e cobrem as funções puras de `src/lib`. Um arquivo de teste fora dessa pasta não roda.

## Orçamento de tamanho

O build falha se passar destes limites, em gzip: 2 KB no `index.html`, 85 KB no JavaScript de entrada e 50 KB no CSS. O JavaScript está perto do limite. Se estourar, o motivo costuma ser um componente importado direto por algo que abre em toda tela: carregue-o com `lazy()`.

## Testes no navegador

Os roteiros de `e2e/` usam o Playwright, que não é dependência do projeto. Instale numa pasta à parte:

```bash
mkdir -p ~/playwright && cd ~/playwright && npm init -y && npm i playwright && npx playwright install chromium
```

Com a API de desenvolvimento no ar, os dados de exemplo carregados e o Vite rodando:

```bash
NODE_PATH=~/playwright/node_modules APP_URL=http://localhost:5173 API_URL=http://localhost:5001 npm run e2e
```

| Comando | O que faz |
| --- | --- |
| `npm run e2e` | Levantamento: quatro cargos, todas as telas, em 1366 px e 375 px. Falha com erro no console, "NaN" ou rolagem horizontal |
| `node e2e/<roteiro>.mjs` | Refaz pela tela o fluxo de uma entrega, como `cronograma-33a` ou `permissoes-31a` |
| `npm run capturas` | Imagens desta documentação. Com `-- --manual`, as do Manual de uso, no repositório do backend ao lado |
| `npm run capturas:ajuda` | Imagens dos tutoriais do Dash |

Os roteiros gravam no banco de desenvolvimento pelo container `konvex-dev-db-1`; se o seu tem outro nome, use `DB_CONTAINER`. Nunca aponte um roteiro para a produção.

## Desempenho

`npm run build && npm run desempenho` mede a tela de login com o Lighthouse, no perfil de celular. Mínimos: 90 em desempenho e 100 em acessibilidade e em boas práticas. A nota de busca não conta: o sistema é interno e pede para não ser indexado.

## Imagem de produção

O `Dockerfile` gera o `dist/` e o serve com nginx. Arquivos com hash no nome ficam um ano no cache; o `index.html` é sempre conferido. Backend e frontend são publicados juntos: veja [Publicação](https://github.com/Konvex-Jr/BackendProjetosERP/blob/main/docs/operacao/publicacao.md).
