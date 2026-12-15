# ERP Konvex: interface

[![CI](https://github.com/Konvex-Jr/FrontendProjetosERP/actions/workflows/ci.yml/badge.svg)](https://github.com/Konvex-Jr/FrontendProjetosERP/actions/workflows/ci.yml)

Interface web do sistema interno da Konvex Jr.: pessoas, projetos, tarefas, agenda, capacitações, Biblioteca e relatórios, no computador e no celular.

A API fica em [BackendProjetosERP](https://github.com/Konvex-Jr/BackendProjetosERP).

![Dashboard com tarefas e agenda](docs/imagens/painel.png)

| Quadro do projeto | Cronograma |
| --- | --- |
| ![Quadro com as etapas do projeto](docs/imagens/quadro.png) | ![Cronograma com fases e prazos](docs/imagens/cronograma.png) |
| **Tema escuro** | **Celular** |
| ![Capacitações no tema escuro](docs/imagens/capacitacoes-escuro.png) | <img src="docs/imagens/celular-tarefas.png" alt="Tarefas no celular" width="220"> |

As imagens usam dados fictícios.

**Tecnologias:** React 18, Vite 7 e Bootstrap 5, em JavaScript. Testes com `node --test` e Playwright.

## Começar

Você precisa de Git, Node.js 20 ou mais novo e da API no ar, com os dados de exemplo ([como subir](https://github.com/Konvex-Jr/BackendProjetosERP#começar)).

```bash
git clone https://github.com/Konvex-Jr/FrontendProjetosERP.git
cd FrontendProjetosERP
npm ci
VITE_API_URL=http://localhost:5001 npm run dev      # http://localhost:5173
```

As contas de exemplo estão no README da API.

## Comandos

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` | Gera o `dist/` de produção |
| `npm test` | Testes das funções puras |
| `npm run lint` e `npm run format:check` | Estilo do código, cobrado no CI |
| `npm run orcamento` | Confere o tamanho do pacote, cobrado no CI |
| `npm run e2e` | Abre todas as telas no navegador, por cargo, no computador e no celular |
| `npm run capturas` | Refaz as imagens desta documentação |

## Organização do código

```
src/
  App.jsx        rotas, com as páginas carregadas sob demanda
  pages/         uma tela por arquivo
  components/    peças reaproveitadas pelas telas
  services/      um arquivo por módulo da API
  lib/           funções puras, com teste
  context/       sessão e dados compartilhados
  ajuda/         textos dos passeios e tutoriais do Dash
  styles/        tema claro e escuro, e o responsivo
test/            testes das funções puras
e2e/             roteiros no navegador
docs/            documentação
```

## Documentação

| Quero | Leia |
| --- | --- |
| Usar o sistema | [Manual de uso](https://github.com/Konvex-Jr/BackendProjetosERP/blob/main/docs/uso/manual.md) |
| Rodar, testar e medir | [Desenvolvimento](docs/desenvolvimento.md) |
| Criar ou mudar uma tela | [Padrões de interface](docs/interface.md) |
| Enviar uma mudança | [Como contribuir](CONTRIBUTING.md) |
| Saber o que mudou | [Histórico de mudanças](https://github.com/Konvex-Jr/BackendProjetosERP/blob/main/CHANGELOG.md), dos dois repositórios |
| Relatar uma falha de segurança | [Segurança](SECURITY.md) |

## Licença

Uso proprietário da Konvex Jr.; o código está publicado só para consulta. Veja a [licença](LICENSE).
