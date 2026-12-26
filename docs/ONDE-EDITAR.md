# Onde editar

Guia para trocar textos, imagens, cores e e-mails à mão.

**Para achar qualquer frase:** no VS Code, aperte `Ctrl+Shift+F` e cole um trecho do que aparece na tela.

## Textos do site

| O que                                                      | Arquivo                                 |
| ---------------------------------------------------------- | --------------------------------------- |
| Página inicial (topo, apresentação, recursos, passos etc.) | `src/content/landing.tsx`               |
| Perguntas frequentes                                       | `src/content/faq.ts` **e** `index.html` |
| Sobre, Contribuir, Privacidade e Termos                    | `src/content/publicPages.tsx`           |
| Data de "Última atualização" das páginas                   | `src/content/siteConfig.ts`             |
| Menu do topo e rodapé do site                              | `src/components/site/SiteChrome.tsx`    |
| Formulário de feedback                                     | `src/components/site/FeedbackForm.tsx`  |
| Demonstração animada                                       | `src/components/site/DemoShow.tsx`      |
| Título da aba, descrição para o Google e prévia de link    | `index.html`                            |
| Resumo para assistentes de IA                              | `public/llms.txt`                       |

## Textos da área logada

| O que                              | Arquivo                                              |
| ---------------------------------- | ---------------------------------------------------- |
| Entrar e criar conta               | `src/screens/AuthScreen.tsx`                         |
| Lista de campanhas                 | `src/screens/HomeScreen.tsx`                         |
| Criar, entrar e gerenciar campanha | `src/components/campaign/` (arquivos `...Modal.tsx`) |
| Página da campanha                 | `src/screens/CampaignDetailScreen.tsx`               |
| Página Documentos                  | `src/screens/DocumentsScreen.tsx`                    |
| Barra do topo                      | `src/components/common/AppNav.tsx`                   |
| Janela de perfil                   | `src/components/common/ProfileDialog.tsx`            |
| Animação "Abrindo a mesa"          | `src/components/common/BoardOpening.tsx`             |
| Página não encontrada              | `src/screens/NotFoundScreen.tsx`                     |
| Mensagens de erro do servidor      | `server/accounts/auth.ts`, `server/campaigns/`       |

## Tabuleiro

| O que                                  | Onde                                          |
| -------------------------------------- | --------------------------------------------- |
| Botões, títulos e dicas fixas          | `src/board/board.html`                        |
| Avisos e textos que aparecem em jogo   | `src/board/` (`map/`, `dice/`, `table/`, ...) |
| Nomes das condições e tamanhos de mapa | `src/shared/constants.ts`                     |

No `board.html`, mude só o texto visível. Os `id`, `class` e `data-...` são usados pelo código.

## Temas, imagens e logo

| O que                       | Onde                                                          |
| --------------------------- | ------------------------------------------------------------- |
| Nome, frase e cores do tema | `src/shared/themes.ts`                                        |
| Cores do tabuleiro por tema | `src/board/styles/themes.css`                                 |
| Enfeites dos cards          | `src/components/campaign/CardOrnament.tsx`                    |
| Imagem de cada tema         | `public/temas/<tema>.jpg`                                     |
| Imagens de fundo            | `public/cenas/` (veja [ASSETS.md](ASSETS.md))                 |
| Logo e ícone da aba         | `src/components/common/TesseraLogo.tsx`, `public/favicon.svg` |

Os ícones vêm da biblioteca [lucide](https://lucide.dev/icons/): importe o nome de `lucide` e use `<Icon node={Nome} />`.

## E-mails

| O que                                           | Onde                                               |
| ----------------------------------------------- | -------------------------------------------------- |
| Visual e texto dos dois e-mails                 | painel do EmailJS (modelo pronto em `docs/email/`) |
| Dados enviados no fim da sessão                 | `server/email/sessionMail.ts`                      |
| Dados enviados pelo formulário                  | `server/email/feedback.ts`                         |
| Página que abre ao clicar numa estrela          | `server/email/ratePage.ts`                         |
| Nomes das notas (Péssimo, Ruim, Ok, Bom, Épico) | `src/shared/feedback.ts`                           |

## Estilos

| Área                                          | Arquivo                        |
| --------------------------------------------- | ------------------------------ |
| Barra, botões e campos da área logada (`tc-`) | `src/styles/app-shell.css`     |
| Site público (`tl-`)                          | `src/styles/public.css`        |
| Animação de abertura                          | `src/styles/board-opening.css` |
| Base e Tailwind                               | `src/styles/base.css`          |
| Login, cadastro e peças `tp-`                 | `src/styles/portal.css`        |
| Campanhas e Documentos                        | `src/styles/campaigns.css`     |
| Demonstração e página 404                     | `src/styles/demo.css`          |
| Janelas de campanha                           | `src/styles/modals.css`        |
| Tabuleiro                                     | `src/board/styles/`            |

A ordem dos `import` em `src/main.tsx` importa: um arquivo de baixo vence os de cima. Há vários `!important`
(principalmente em `portal.css`); se uma mudança não aparecer, procure o mesmo seletor nos outros arquivos.

## Cuidados

- **Não mude identificadores**, só os nomes que aparecem. `id: 'medieval'`, `poison` ou `awful` são gravados no
  banco ou usados nos links dos e-mails.
- **Perguntas frequentes** ficam em dois lugares. `npm test` avisa se estiverem diferentes.
- **Limites citados nos textos** (10 cenários, 60 peões, mapas 60 por 60) vêm de `server/core/config.ts` e
  `src/shared/constants.ts`. Mudou o limite, mude o texto.
- **Aspas:** se a frase tiver apóstrofo (`'`), envolva o texto em aspas duplas (`"..."`).
- **Nunca** envie o `.env` nem a pasta `data/` para o Git.

## Depois de editar

```bash
npm run format      # arruma a formatação
npm run typecheck   # aponta erros de digitação no código
npm test            # confere regras e o FAQ
npm run build       # o mesmo que o deploy faz
```

Para ver ao vivo: `npm run dev:server` em um terminal e `npm run dev` em outro.
