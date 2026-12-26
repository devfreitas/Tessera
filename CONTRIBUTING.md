# Contribuindo com o Tessera

Obrigado pelo interesse! Este guia mostra como rodar o projeto e o que esperamos de um Pull Request.

## Ambiente

Requisitos: Node.js 20+, Docker (ou um PostgreSQL 14+ próprio).

```bash
cp .env.example .env              # preencha SESSION_SECRET: openssl rand -base64 48
docker compose up -d db           # Postgres em localhost:5432
npm install                       # também roda `prisma generate`
npx prisma migrate deploy         # cria as tabelas
npm run dev:server                # API + WebSocket em :3000 (recarrega sozinho)
npm run dev                       # front-end (Vite) em :5173
```

## Antes de abrir o PR

```bash
npm run typecheck && npm run lint && npm test && npm run build
```

O CI roda exatamente isso. `npm run format` aplica o Prettier.

## Regras do projeto

- **TypeScript estrito.** Evite `any`; tipos do protocolo WebSocket ficam em `src/shared/types.ts`, usados por
  servidor e cliente. Mudou uma mensagem? Atualize o tipo primeiro.
- **Nunca confie no cliente.** Toda entrada do WebSocket passa por `server/core/validate.ts`; autorização usa o papel
  vindo do banco (`GM`/`PLAYER`), jamais algo enviado pelo cliente.
- **Banco:** altere `prisma/schema.prisma` e gere a migration com `npm run db:migrate -- --name descricao`.
  Versione a pasta `prisma/migrations/`.
- **Testes:** lógica pura do servidor (dados, validação, visibilidade) deve ter teste em `tests/`.
- **Commits:** mensagens curtas e no imperativo (ex.: `Corrige visibilidade de peões grandes na neblina`).
- **Segurança:** vulnerabilidades vão por canal privado (veja `SECURITY.md`).

## Estrutura

Veja [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).
