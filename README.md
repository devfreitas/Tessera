# Tessera

Mesa de RPG online: contas, campanhas privadas por código e um tabuleiro colaborativo em tempo real
(peões, neblina de guerra, cenários, iniciativa, rolagem de dados animada, anotações do Mestre).

> **Por que "Tessera"?** Em latim, *tessera* é tanto o **dado de jogo** dos romanos quanto a **ficha de acesso** e a
> peça de um **mosaico**: jogadores reunidos em tempo real compõem uma história maior. O Tessera nasceu como extensão
> do Cenaculum, a "sala de reunião" onde clubes se organizam; o Tessera é a mesa virtual onde o jogo acontece.

## Funcionalidades

- Cadastro e login (senhas com scrypt, sessão por cookie `HttpOnly`).
- Campanhas privadas: o criador é **Mestre (GM)**; jogadores entram por código. O papel vale por campanha.
- Tabuleiro em tempo real: peões com HP/PE/condições, neblina, régua, áreas de efeito, *ping*, desfazer.
- Vários cenários por campanha, com notas, quadro de avisos (*handout*) e importação de peões entre cenários.
- Iniciativa, histórico de rolagens (incluindo rolagens secretas do Mestre) e relatório da sessão em CSV.
- Dados: `2d6+3`, `2d20kh1`, `4d6kl3` com animação.
- Rolagens secretas do Mestre, que ele pode **revelar** aos jogadores na hora ou após 5 s, 15 s, 30 s ou 1 min (com contagem regressiva e opção de cancelar).

## Stack

React 18 · TypeScript · Vite · Tailwind CSS · Express · `ws` · PostgreSQL + Prisma · Upstash Redis (opcional).

## Começando

Requisitos: Node.js 20+ e Docker (ou um PostgreSQL próprio).

```bash
git clone <url-do-repositorio> tessera && cd tessera
cp .env.example .env              # defina SESSION_SECRET: openssl rand -base64 48
docker compose up -d db           # PostgreSQL local
npm install
npx prisma migrate deploy         # cria as tabelas
npm run dev:server                # API + WebSocket em http://localhost:3000
npm run dev                       # front-end em http://localhost:5173
```

Produção local: `npm run build && npm start` (o Express serve `dist/` e o WebSocket em `/ws`).

### Scripts

| Comando | O que faz |
|---|---|
| `npm run typecheck` | TypeScript (cliente, servidor e configs) |
| `npm run lint` / `npm run format` | ESLint / Prettier |
| `npm test` | Vitest (dados, validação, visibilidade, controle de fluxo) |
| `npm run build` | Typecheck + build do cliente (Vite) e do servidor (esbuild → `build/server.js`) |
| `npm run db:migrate` | Cria/aplica migrations em desenvolvimento |

## Configuração

Veja [`.env.example`](.env.example). `DATABASE_URL` e `SESSION_SECRET` são obrigatórios. Sem Upstash, o estado do
tabuleiro vai para arquivos em `DATA_DIR`, o que serve para desenvolvimento ou uma única instância com disco
persistente.

## Deploy

O repositório inclui um [`render.yaml`](render.yaml) (Render). O serviço aplica `prisma migrate deploy` ao subir.
Configure `DATABASE_URL`, `PASSWORD_PEPPER` e, para persistir o tabuleiro entre deploys, as credenciais do Upstash.
O Render gera o `SESSION_SECRET`.

Guia completo para hospedar de graça (Render + Neon + Upstash, migração de banco e como evitar que o serviço durma): [docs/HOSTING.md](docs/HOSTING.md).

## Estrutura (tudo em TypeScript)

- `server/`: backend. `index.ts` (Express + WS), `auth.ts` e `campaigns.ts` (contas e campanhas), `room.ts`, `net.ts`, `handlers.ts` (mensagens do tabuleiro), `dice.ts`, `store.ts`, `validate.ts`, `config.ts`, `db.ts`.
- `src/shared/`: `types.ts` define o protocolo WebSocket (`ClientMsg`/`ServerMsg`) usado por servidor **e** cliente; `constants.ts`.
- `src/board/`: tabuleiro. `view.ts`, `tools.ts` (régua/áreas/neblina), `scenes.ts`, `menu.ts`, `notes.ts`, `session.ts`, `dice-ui.ts`, `dice-fx.ts`, `net.ts`; `board.html` (marcação) e `board.css` (tema).
- `src/main.tsx`: portal React (entrar, criar conta, painel) que carrega o tabuleiro.

## Modelo de acesso

- Toda conta autenticada pode criar campanhas; o criador recebe o papel `GM`.
- O ingresso é feito exclusivamente por código.
- Campanhas são privadas por padrão.
- Os papéis `GM` e `PLAYER` pertencem à associação usuário/campanha, não à conta global.
- A mesma conta pode ser GM em uma campanha e Player em outra.
- A sessão web usa cookie `HttpOnly`, `SameSite=Lax` e `Secure` em produção. O token não é exposto ao JavaScript do navegador.

## Observação sobre o tabuleiro

O estado de jogo fica por campanha no Redis/arquivos. O WebSocket valida o cookie da conta e a associação à campanha; o papel GM vem de `campaign_members`. Tokens ocultos/em neblina são filtrados no servidor; a imagem do cenário, porém, chega inteira ao navegador do jogador (a neblina a esconde só visualmente).

## Documentação

- [Arquitetura](docs/ARCHITECTURE.md): módulos, protocolo, modelo de segurança e limitações.
- [Como contribuir](CONTRIBUTING.md) · [Segurança](SECURITY.md) · [Código de Conduta](CODE_OF_CONDUCT.md)
- [Hospedagem gratuita (Render + Neon + Upstash)](docs/HOSTING.md)
- [Créditos de mídia](docs/ASSETS.md)

## Limitações conhecidas

- O servidor mantém as salas em memória: roda em **uma instância**.
- A imagem do cenário chega inteira aos jogadores; a neblina a esconde só visualmente.
- Sem verificação de e-mail nem recuperação de senha (ainda).

## Licença

[MIT](LICENSE)
