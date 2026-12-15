# Arquitetura

O Tessera é um monólito Node.js que serve a API REST, o WebSocket do tabuleiro e o front-end compilado.

```mermaid
flowchart LR
  B[Navegador<br/>React + tabuleiro DOM] -- "REST /api (cookie HttpOnly)" --> S
  B -- "WebSocket /ws?sala=CÓDIGO" --> S
  subgraph S[Servidor Node + Express]
    A[auth.ts / campaigns.ts] --> PG[(PostgreSQL<br/>Prisma)]
    W[index.ts → handlers.ts<br/>room.ts / net.ts] --> ST[(Store<br/>Upstash Redis ou arquivos)]
    W -. valida papel e membro .-> PG
  end
```

## Duas fontes de verdade

| Dado | Onde | Por quê |
|---|---|---|
| Contas, sessões, campanhas, membros e papéis (`GM`/`PLAYER`) | PostgreSQL (Prisma) | Relacional, precisa de integridade e autorização |
| Estado do tabuleiro: cenários, peões, neblina, iniciativa, imagens | `Store` (Upstash Redis, ou arquivos em `DATA_DIR`) | Documento JSON por campanha, gravado com *debounce* de 800 ms |

A sala em memória (`Room`) é identificada pelo **id da campanha**. Ela carrega do `Store` na primeira conexão e é
gravada e descartada quando o último jogador sai.

## Back-end (`server/`)

| Arquivo | Responsabilidade |
|---|---|
| `index.ts` | Express, Helmet/CSP, arquivos estáticos, upgrade do WebSocket, autenticação da conexão, desligamento limpo |
| `auth.ts` | Cadastro/login/logout, scrypt, sessões (cookie → hash HMAC no banco), rate limits, limpeza de sessões |
| `campaigns.ts` | CRUD de campanhas, entrada por código, remoção de membros, exclusão (limpa o estado do tabuleiro) |
| `room.ts` | Estado da sala em memória, persistência, desfazer, `kickUser` e `purgeCampaignState` |
| `net.ts` | Envio/broadcast, **filtragem de visibilidade** (peões ocultos ou sob neblina), controle de fluxo por conexão |
| `handlers.ts` | Um `case` por mensagem do cliente: valida, aplica na sala e retransmite |
| `validate.ts` | Saneamento de entrada (`clamp`, `clean`, `okColor`, `okImg`) |
| `reveal.ts` | Revelar rolagem secreta: agora ou agendada (máx. 5 min), cancelamento; só o Mestre pode, e os jogadores só recebem o resultado ao revelar |
| `social.ts` | Chat (com sussurros), jogadores online e handouts: validação, visibilidade por jogador e envio. |
| `sheet.ts` | Fichas de personagem: `sanitizeSheet` e handlers `sheetGet`/`sheetSave`. Ficam em `room.sheets`, separadas dos peões (chave = `gid`), e só vão ao Mestre e ao dono. |
| `macros.ts` | Macros de rolagem por jogador (`macrosSave`), validadas com o mesmo rolador de dados. Ficam em `room.macros` (chave = `pidHash`) e só vão ao dono. Regras puras (validação de fórmula, ajuste de bônus) em `src/shared/macro.ts`. |
| `transfer.ts` / `transferRoutes.ts` | Exportar (`GET /api/campaigns/:id/export`, só Mestre) e importar (`POST /api/campaigns/import`). `sanitizeImport` reconstrói tudo: novos ids, dono dos peões zerado, destinatários de documentos zerados, limites de contagem e imagens. A rota de importação tem limite de corpo próprio (25 MB) e é registrada antes do `express.json` global. |
| `dice.ts` | Interpretador de expressões de dados (`2d6+3`, `2d20kh1`, `4d6kl3`) com `crypto.randomInt` |
| `store.ts`, `config.ts`, `db.ts` | Armazenamento chave→texto, constantes e cliente Prisma |

## Front-end (`src/`)

- `main.tsx` + `components/`: portal em React (landing, login/cadastro, painel de campanhas). Ao entrar numa partida,
  injeta `board/board.html` e chama `startBoard()`.
- `board/`: o tabuleiro é **DOM imperativo em TypeScript** (um módulo por assunto: `view`, `tools`, `scenes`,
  `notes`, `dice-fx`, `net`…), com estado em `state.ts`. É a maior dívida técnica conhecida: uma migração para
  componentes React é bem-vinda, mas deve vir com testes.
- `shared/types.ts`: **o protocolo WebSocket** (`ClientMsg` / `ServerMsg`), compartilhado por cliente e servidor.

## Segurança em camadas

1. **Autenticação:** cookie `HttpOnly` + `SameSite=Lax` (+ `Secure` em produção); só o hash HMAC do token fica no banco.
2. **Autorização:** o papel vem de `campaign_members`; o WebSocket confere sessão e participação antes de aceitar.
3. **Servidor autoritativo:** o cliente nunca decide visibilidade. Peões ocultos/sob neblina nem são enviados.
4. **Entrada:** tudo do WebSocket é validado e limitado (`validate.ts`, limites em `config.ts`, 3 MB por mensagem,
   60 mensagens/s por conexão).
5. **HTTP:** Helmet com CSP restritiva, rate limit em login, cadastro e entrada por código.
6. **Saída:** textos de usuário são escapados com `esc()` antes de qualquer `innerHTML`.

## Decisões e limitações

- **Instância única:** as salas vivem na memória do processo; escalar horizontalmente exigiria *pub/sub* (ex.: Redis).
- A imagem do cenário chega inteira aos jogadores (neblina é só visual).
- `CampaignVisibility` tem um único valor (`PRIVATE`) de propósito, reservando espaço para campanhas públicas.

## Painel de entrada, status e resumo

`GET /api/campaigns/:id/status` (só participantes) devolve `{ live, online[] }` a partir da sala em memória; a data e a duração da última sessão (`lastSessionAt`, `lastSessionSecs`) são gravadas por `server/sessionLog.ts` ao finalizar a sessão (ou quando a mesa fecha com ela aberta); o resumo da última sessão fica no banco (`campaigns.recap`, `recapAt`) e vem na listagem de campanhas. `PATCH /api/campaigns/:id` aceita `recap` (só o Mestre, até 1000 caracteres).

## Páginas públicas

`/sobre`, `/contribuir`, `/privacidade` e `/termos` são telas do SPA (`PublicPages.tsx`); a demonstração é uma seção da landing (`DemoPage.tsx`), acessíveis com ou sem login e com histórico do navegador. A demo é puramente local: não abre WebSocket nem chama a API.
