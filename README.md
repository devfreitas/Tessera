# Tessera

Mesa de RPG online: contas, campanhas privadas por código e um tabuleiro colaborativo em tempo real
(peões, neblina de guerra, cenários, iniciativa, rolagem de dados animada, anotações do Mestre).

> **Por que "Tessera"?** Em latim, _tessera_ é tanto o **dado de jogo** dos romanos quanto a **ficha de acesso** e a
> peça de um **mosaico**: jogadores reunidos em tempo real compõem uma história maior. O Tessera nasceu como extensão
> do Cenaculum, a "sala de reunião" onde clubes se organizam; o Tessera é a mesa virtual onde o jogo acontece.

## Funcionalidades

- Cadastro e login (senhas com scrypt, sessão por cookie `HttpOnly`).
- Campanhas privadas: o criador é **Mestre (GM)**; jogadores entram por código. O papel vale por campanha.
- Tabuleiro em tempo real: peões com HP/PE/condições, seleção múltipla (arraste o fundo; Shift/Ctrl+clique soma) para mover grupos, neblina animada, régua e áreas de efeito (cada uma "Para mim" ou "Para todos"), névoa com borda suave que vaza para as casas vizinhas, personagens recém-criados ficam numa bandeja visível só ao criador até serem enviados ao mapa (sob névoa, ninguém os vê), configurações por campanha para ligar/desligar ferramentas na mesa; áreas de efeito (círculo, cone, linha, quadrado, com contagem de alvos), _ping_, desfazer. O mapa tem três tamanhos (Pequena 21×12, Média 32×24, Grande 48×36), escolhidos por cenário pelo mestre; o padrão da campanha é definido ao criá-la. Mapas grandes têm zoom, arraste e minimapa. Portais entre cenários: o mestre marca uma casa (botão “Portais”) com destino e casa de chegada; quando um peão para nela, o mestre confirma e leva o personagem (ou o grupo) ao outro cenário, como o interior de uma casa. Modo desempenho (botão com raio ao lado do zoom; liga sozinho em mapas com mais de 1000 casas): névoa em canvas único e sem auras animadas, para manter a fluidez. A Iniciativa pode ser minimizada por quem não quer vê-la. Condições com ícone colorido, aura animada no peão e duração em rodadas (o mestre escolhe; some sozinha ao avançar a rodada). Um botão na barra superior mostra quem está online na mesa. Os dados rolam em 3D com física (three + cannon-es, carregados só na primeira rolagem; o servidor sorteia e a face de cima mostra o valor). Sem WebGL, aparecem só os números. Dados, Chat, Documentos e Relatório abrem como gavetas à direita (uma por vez), Notas à esquerda; o mapa abre espaço para elas e `Esc` fecha a mais recente.
- Vários cenários por campanha, com notas, quadro de avisos (_handout_) e importação de peões entre cenários.
- Iniciativa, histórico de rolagens (incluindo rolagens secretas do Mestre) e relatório da sessão em CSV.
- Dados: `2d6+3`, `2d20kh1`, `4d6kl3` com animação.
- Rolagens secretas do Mestre, que ele pode **revelar** aos jogadores na hora ou após 5 s, 15 s, 30 s ou 1 min (com contagem regressiva e opção de cancelar).
- **Iniciativa e turnos:** barra no topo do tabuleiro com a ordem de combate, rodada e turno atual destacado no mapa (anel pulsante). O Mestre usa “Rolar todos”, “Começar/Próximo” e edita o valor clicando no card; o jogador é avisado quando chega a vez do seu personagem.
- **Condições nos tokens:** 12 condições (Envenenado, Em chamas, Atordoado…) ativadas pelo menu do token (botão direito), com ícone sobre o peão e nome no cartão.
- **Chat da mesa:** mensagens públicas e sussurros (o Mestre sussurra para qualquer jogador conectado; jogadores só sussurram para o Mestre). `/r 2d6+3` rola dados direto no chat. O histórico recente fica só na memória do servidor.
- **Documentos (handouts):** o Mestre cria textos ou imagens e escolhe quem vê (todos, jogadores específicos ou rascunho). Quem recebe é avisado, e o documento aparece na lista “Documentos”.
- **Status e resumo da sessão:** o painel de entrada mostra se a sessão está ao vivo, quem está conectado um resumo da última sessão, que o Mestre escreve ali mesmo, e quando e por quanto tempo a mesa jogou pela última vez (sessões com menos de 1 minuto não contam).
- **Macros de rolagem:** atalhos pessoais (ex.: “Ataque de espada” = `1d20+5`) no painel de Dados. Clique rola; `−`/`+` ajustam o bônus fixo; o lápis edita nome e fórmula. Ficam salvas por jogador, na campanha, e o nome da macro aparece no histórico de rolagens.
- **Demonstração e páginas do projeto:** seção Demonstração da página inicial (mesa que roda só no navegador), `/sobre`, `/contribuir`, `/privacidade` e `/termos`.
- **Landing renovada:** aviso no topo, preview do hero que alterna entre os seis temas, seis cartões de recursos, “como funciona”, manifesto, ideias “no radar” (sem promessa) e perguntas frequentes. Há também `public/llms.txt` e `robots.txt`.
- **Painel de entrada:** ao clicar numa campanha abre um resumo (tema, seu papel, código e quem está na mesa) com o botão “Entrar agora”.
- **Foto do personagem ajustável:** ao escolher uma imagem, a pessoa arrasta e dá zoom para enquadrar o rosto antes de usar.
- **Fichas de personagem:** modelo genérico e editável por peão (atributos, perícias, inventário e anotações), com rolagem direta de d20 + modificador. Só o Mestre e o dono do peão recebem a ficha. Abra pelo menu do peão, em “Ficha…”.
- **Exportar / importar campanha:** o Mestre baixa a campanha em um arquivo `.tessera.json` (cenários, peões, névoa, imagens, documentos e fichas) e qualquer pessoa pode importá-lo na tela inicial para criar uma cópia. Jogadores, donos de peões e chat não vão no arquivo.
- **Temas por campanha** (Clássico, Medieval, Cyberpunk, Terror, Ficção científica, Faroeste), escolhidos ao criar a campanha e trocáveis pelo Mestre em tempo real. Para criar um tema, veja `src/shared/themes.ts` e `src/board/styles/themes.css`.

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

| Comando                           | O que faz                                                                       |
| --------------------------------- | ------------------------------------------------------------------------------- |
| `npm run typecheck`               | TypeScript (cliente, servidor e configs)                                        |
| `npm run lint` / `npm run format` | ESLint / Prettier                                                               |
| `npm test`                        | Vitest (dados, validação, visibilidade, controle de fluxo)                      |
| `npm run build`                   | Typecheck + build do cliente (Vite) e do servidor (esbuild → `build/server.js`) |
| `npm run db:migrate`              | Cria/aplica migrations em desenvolvimento                                       |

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

```
server/            backend (index.ts liga o Express e o WebSocket)
  core/            configuração, banco, armazenamento e validação
  accounts/        cadastro, login e sessões
  campaigns/       campanhas, exportação/importação e registro de sessões
  table/           mensagens do tabuleiro em tempo real
  email/           e-mails de feedback
src/
  app/             navegação entre telas, chamadas à API e ações de campanha
  screens/         uma tela por arquivo
  components/      common/, campaign/ e site/
  content/         textos do site para editar à mão
  styles/          CSS do site e da área logada
  board/           tabuleiro: map/, dice/, documents/, table/, ui/, styles/
  shared/          tipos e regras usados por cliente e servidor
```

Para trocar textos, imagens, temas ou e-mails, veja [docs/ONDE-EDITAR.md](docs/ONDE-EDITAR.md).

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

- [Onde editar](docs/ONDE-EDITAR.md): textos, imagens, temas, estilos e e-mails.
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

## Páginas públicas: link do repositório e contato

As páginas Sobre, Contribuir e Privacidade mostram o link do repositório e um e-mail de contato **se** você os definir no build:

```bash
VITE_REPO_URL=https://github.com/<sua-conta>/tessera
VITE_CONTACT_EMAIL=contato@exemplo.com
```

Na Render, cadastre as duas em _Environment_ antes do deploy (variáveis `VITE_*` são lidas na hora do build). Vazias, os links somem. Revise os textos de privacidade e termos para a sua instância (provedores, contato) antes de divulgar.
