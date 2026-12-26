# Hospedagem gratuita: Render + Neon + Upstash

Combinação que funciona sem custo para grupos pequenos:

| Peça                         | Serviço                                            | Papel                                                                                               |
| ---------------------------- | -------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Aplicação (Node + WebSocket) | [Render](https://render.com)                       | Precisa de um processo contínuo; serverless (ex.: Vercel) **não serve**, pois não mantém WebSocket. |
| Banco (usuários, campanhas)  | [Neon](https://neon.tech)                          | Postgres gratuito sem expiração por inatividade.                                                    |
| Estado do tabuleiro          | [Upstash Redis](https://upstash.com)               | O disco do Render gratuito é apagado a cada reinício/desligamento.                                  |
| Manter acordado (opcional)   | [cron-job.org](https://cron-job.org) / UptimeRobot | Chama `/healthz` a cada 10 min.                                                                     |

> Os limites dos planos gratuitos mudam. Confira nos sites dos serviços antes de depender deles.

## 1. Criar o banco no Neon

1. Crie um projeto no Neon (região próxima do seu serviço no Render).
2. Em **Connect**, copie a connection string **direta** (host _sem_ `-pooler`). Ela deve terminar com `?sslmode=require`.
3. Use essa URL como `DATABASE_URL`. Ela serve ao app e ao `prisma migrate deploy`.
   - Se preferir a URL _pooled_, acrescente `&pgbouncer=true` e configure uma `directUrl` no `schema.prisma` para as migrações.

## 2. Aplicar o schema

**Banco novo e vazio:**

```bash
DATABASE_URL="<url-direta-do-neon>" npx prisma migrate deploy
```

**Migrando dados de um banco existente:** veja o passo a passo abaixo.

## 3. Migrar de outro Postgres (ex.: Render) para o Neon

1. Faça o backup **antes** de o banco antigo expirar:
   ```bash
   pg_dump --no-owner --no-acl -Fc "<URL-ANTIGA>" -f tessera.dump
   ```
2. Restaure no Neon (banco vazio, sem rodar migrações antes):
   ```bash
   pg_restore --no-owner --no-acl -d "<URL-NEON>" tessera.dump
   ```
3. Diga ao Prisma que a migração inicial já está aplicada:
   ```bash
   DATABASE_URL="<URL-NEON>" npx prisma migrate resolve --applied 0_init
   DATABASE_URL="<URL-NEON>" npx prisma migrate status
   ```
4. Confira os dados (`psql "<URL-NEON>" -c 'select count(*) from "User";'`).
5. No Render, troque `DATABASE_URL` e faça o deploy.

Cuidados:

- **`PASSWORD_PEPPER`**: se já estava definido, mantenha **exatamente o mesmo valor**. Trocá-lo invalida todas as senhas.
- **`SESSION_SECRET`**: pode (e deve) ser trocado se vazou. Todos serão deslogados uma vez.
- Nunca versione `.env` nem cole URLs de banco em issues ou commits.

## 4. Upstash (estado do tabuleiro)

Crie um banco Redis no Upstash e defina `UPSTASH_REDIS_REST_URL` e `UPSTASH_REDIS_REST_TOKEN` no Render. Sem isso, o estado vai para o disco e **se perde** quando o serviço dorme ou reinicia.

## 5. Render

1. _New → Blueprint_ apontando para o repositório (usa o `render.yaml`) ou crie um Web Service manualmente.
2. Preencha as variáveis: `DATABASE_URL`, `PASSWORD_PEPPER`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`. O `SESSION_SECRET` é gerado.
3. Faça o deploy e abra `https://SEU-APP.onrender.com/healthz` (deve responder `ok`).

## 6. Evitar que o serviço durma (opcional)

O plano gratuito do Render desliga o serviço após 15 min sem tráfego, e o primeiro acesso depois leva cerca de 1 min.

- No cron-job.org (ou UptimeRobot) crie uma chamada **GET** em `https://SEU-APP.onrender.com/healthz` a cada **10 minutos**.
- O `/healthz` não consulta o banco, então o Neon continua dormindo quando ninguém joga (o que poupa horas de computação gratuitas).
- O Render pode desaprovar esse uso em planos gratuitos. A alternativa estável é um plano pago do web service.
- Reinícios e deploys derrubam as conexões WebSocket; o cliente reconecta sozinho.

## E-mails de feedback

Opcional. As variáveis do EmailJS e os dois modelos estão descritos em [EMAIL.md](EMAIL.md).
