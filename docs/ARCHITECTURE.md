# Arquitetura

O Tessera é um monólito Node.js que serve a API REST, o WebSocket do tabuleiro e o front-end compilado.

```mermaid
flowchart LR
  B[Navegador<br/>React + tabuleiro DOM] -- "REST /api (cookie HttpOnly)" --> S
  B -- "WebSocket /ws?sala=CÓDIGO" --> S
  subgraph S[Servidor Node + Express]
    A[accounts / campaigns] --> PG[(PostgreSQL<br/>Prisma)]
    W[index.ts → table/handlers.ts<br/>room.ts / net.ts] --> ST[(Store<br/>Upstash Redis ou arquivos)]
    W -. valida papel e membro .-> PG
  end
```

## Duas fontes de verdade

| Dado                                                               | Onde                                               | Por quê                                                       |
| ------------------------------------------------------------------ | -------------------------------------------------- | ------------------------------------------------------------- |
| Contas, sessões, campanhas, membros e papéis (`GM`/`PLAYER`)       | PostgreSQL (Prisma)                                | Relacional, precisa de integridade e autorização              |
| Estado do tabuleiro: cenários, peões, neblina, iniciativa, imagens | `Store` (Upstash Redis, ou arquivos em `DATA_DIR`) | Documento JSON por campanha, gravado com _debounce_ de 800 ms |

A sala em memória (`Room`) é identificada pelo **id da campanha**. Ela carrega do `Store` na primeira conexão e é
gravada e descartada quando o último jogador sai.

## Back-end (`server/`)

| Arquivo                                         | Responsabilidade                                                                                                                                                                                                                                                                                            |
| ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `index.ts`                                      | Express, Helmet/CSP, arquivos estáticos, upgrade do WebSocket, autenticação da conexão, desligamento limpo                                                                                                                                                                                                  |
| `core/config.ts`, `core/db.ts`, `core/store.ts` | Constantes, cliente Prisma e armazenamento chave→texto                                                                                                                                                                                                                                                      |
| `core/validate.ts`                              | Saneamento de entrada (`clamp`, `clean`, `okColor`, `okImg`)                                                                                                                                                                                                                                                |
| `accounts/auth.ts`                              | Cadastro/login/logout, scrypt, sessões (cookie → hash HMAC no banco), rate limits, limpeza de sessões                                                                                                                                                                                                       |
| `campaigns/campaigns.ts`                        | CRUD de campanhas, entrada por código, remoção de membros, exclusão (limpa o estado do tabuleiro)                                                                                                                                                                                                           |
| `campaigns/transfer.ts`, `transferRoutes.ts`    | Exportar (`GET /api/campaigns/:id/export`, só Mestre) e importar (`POST /api/campaigns/import`). `sanitizeImport` reconstrói tudo (novos ids, donos e destinatários zerados, limites de contagem e imagens). A importação tem limite de corpo próprio (25 MB) e é registrada antes do `express.json` global |
| `campaigns/sessionLog.ts`                       | Data e duração da última sessão                                                                                                                                                                                                                                                                             |
| `table/handlers.ts`                             | Um `case` por mensagem do cliente: valida, aplica na sala e retransmite                                                                                                                                                                                                                                     |
| `table/room.ts`                                 | Estado da sala em memória, persistência, desfazer, `kickUser` e `purgeCampaignState`                                                                                                                                                                                                                        |
| `table/net.ts`                                  | Envio/broadcast, **filtragem de visibilidade** (peões ocultos ou sob neblina), controle de fluxo por conexão                                                                                                                                                                                                |
| `table/reveal.ts`                               | Revelar rolagem secreta, agora ou agendada (máx. 5 min); só o Mestre                                                                                                                                                                                                                                        |
| `table/social.ts`                               | Chat (com sussurros), jogadores online e handouts                                                                                                                                                                                                                                                           |
| `table/sheet.ts`                                | Fichas de personagem. Ficam em `room.sheets`, separadas dos peões, e só vão ao Mestre e ao dono                                                                                                                                                                                                             |
| `table/macros.ts`                               | Macros de rolagem por jogador, validadas com o rolador de dados; só vão ao dono                                                                                                                                                                                                                             |
| `table/dice.ts`                                 | Interpretador de expressões (`2d6+3`, `2d20kh1`, `4d6kl3`) com `crypto.randomInt`                                                                                                                                                                                                                           |
| `table/resize.ts`                               | Troca de tamanho do mapa                                                                                                                                                                                                                                                                                    |
| `email/mail.ts`, `sessionMail.ts`               | Envio pelo EmailJS e pedido de feedback ao finalizar a sessão                                                                                                                                                                                                                                               |
| `email/feedback.ts`, `ratePage.ts`              | Formulário de feedback e página das estrelas (`/avaliar`)                                                                                                                                                                                                                                                   |

## Front-end (`src/`)

- `main.tsx`: carrega o `App` e os estilos. **A ordem dos `import` de CSS importa.**
- `app/`: `App.tsx` (qual tela aparece), `useCampaigns.ts` (ações sobre campanhas), `api.ts`, `routes.ts`, `types.ts` e
  `GameScreen.tsx`, que injeta `board/board.html` e chama `startBoard()`.
- `screens/`: uma tela por arquivo. `components/`: peças reaproveitadas (`common/`, `campaign/`, `site/`).
- `content/`: textos do site separados da montagem das telas.
- `styles/`: CSS do site (`tl-`), da área logada (`tc-`) e das janelas e do login (`tp-`).
- `board/`: o tabuleiro é **DOM imperativo em TypeScript** (`map/`, `dice/`, `documents/`, `table/`, `ui/`), com estado em
  `state.ts`. É a maior dívida técnica conhecida: uma migração para componentes React é bem-vinda, mas deve vir com
  testes.
- `shared/types.ts`: **o protocolo WebSocket** (`ClientMsg` / `ServerMsg`), compartilhado por cliente e servidor.

## Segurança em camadas

1. **Autenticação:** cookie `HttpOnly` + `SameSite=Lax` (+ `Secure` em produção); só o hash HMAC do token fica no banco.
2. **Autorização:** o papel vem de `campaign_members`; o WebSocket confere sessão e participação antes de aceitar.
3. **Servidor autoritativo:** o cliente nunca decide visibilidade. Peões ocultos/sob neblina nem são enviados.
4. **Entrada:** tudo do WebSocket é validado e limitado (`core/validate.ts`, limites em `core/config.ts`, 3 MB por mensagem,
   60 mensagens/s por conexão).
5. **HTTP:** Helmet com CSP restritiva, rate limit em login, cadastro e entrada por código.
6. **Saída:** textos de usuário são escapados com `esc()` antes de qualquer `innerHTML`.

## Decisões e limitações

- **Instância única:** as salas vivem na memória do processo; escalar horizontalmente exigiria _pub/sub_ (ex.: Redis).
- A imagem do cenário chega inteira aos jogadores (neblina é só visual).
- `CampaignVisibility` tem um único valor (`PRIVATE`) de propósito, reservando espaço para campanhas públicas.

## Painel de entrada, status e resumo

`GET /api/campaigns/:id/status` (só participantes) devolve `{ live, online[] }` a partir da sala em memória; a data e a duração da última sessão (`lastSessionAt`, `lastSessionSecs`) são gravadas por `server/campaigns/sessionLog.ts` ao finalizar a sessão (ou quando a mesa fecha com ela aberta); o resumo da última sessão fica no banco (`campaigns.recap`, `recapAt`) e vem na listagem de campanhas. `PATCH /api/campaigns/:id` aceita `recap` (só o Mestre, até 1000 caracteres).

## Páginas públicas

`/sobre`, `/contribuir`, `/privacidade` e `/termos` são telas do SPA (`screens/PublicPages.tsx`, com os textos em `content/publicPages.tsx`); a demonstração é uma seção da página inicial (`components/site/DemoShow.tsx`). Todas são acessíveis com ou sem login e com histórico do navegador. A demo é puramente local: não abre WebSocket nem chama a API.
