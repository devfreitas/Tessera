<p align="center">
  <img src="public/tessera-mark.svg" alt="TESSERA Logo" width="120" />
</p>

<h1 align="center">TESSERA</h1>

Do latim ***tessera***, o termo designava originalmente cada pequena peça lapidada que compunha um mosaico romano e também a ficha ou selo pessoal que garantia acesso e reconhecimento entre aliados.

É exatamente essa dualidade entre **peças táticas sobre um tabuleiro** e **selos privados de entrada** que o **Tessera** traz para as mesas virtuais de RPG (VTT). Um ambiente web leve, atmosférico e livre de instalações pesadas, projetado com estética de grimório editorial para Mestres e grupos conduzirem suas campanhas diretamente pelo navegador.

Ao reunir tabuleiro tático, névoa de guerra, medição de alcances, controle de turnos e gestão de crônicas por selos de convite em um único lugar, o TESSERA elimina configurações complexas de servidor e interfaces poluídas que quebram a imersão da sessão.

## Funcionalidades

- **Códice de Crônicas:** Criação, administração e organização de campanhas privadas separadas entre mesas que você mestra e aventuras em que participa.
- **Acesso por Selo de Convite:** Cada campanha possui um código exclusivo (e regenerável pelo Mestre) para entrada imediata dos jogadores via link ou código.
- **Tabuleiro Tático & Cartografia:** Grade ajustável em metros ou quadrados, zoom fluido, movimentação de tokens e marcações de *ping* em tempo real.
- **Régua & Áreas de Efeito:** Medição instantânea de deslocamento, cones, linhas e explosões diretamente sobre o mapa.
- **Névoa de Guerra & Regência:** Controle de visibilidade de salas, camadas ocultas e tokens reservados ao Mestre.
- **Ordem de Iniciativa & Dados:** Acompanhamento integrado de turnos, pontos de vida, condições e rolagens compartilhadas na mesa.
- **Estética de Grimório:** Interface autoral escura em tons de couro envelhecido, filetes em latão (`#C5A36A`) e tipografia *Cormorant Garamond*.

## Stack Tecnológica

- **Frontend:** [React](https://react.dev/) + [TypeScript](https://www.typescriptlang.org/)
- **Bundler & Dev Server:** [Vite](https://vite.dev/)
- **Estilização:** [Tailwind CSS](https://tailwindcss.com/) + sistema visual customizado (`ts-grimoire`)
- **Canvas & Tabuleiro:** HTML5 / SVG / TypeScript modular (`src/board`)
- **Autenticação & API:** Sessões HTTP com cookies (`credentials: 'include'`) e endpoints REST (`/api/auth`, `/api/campaigns`)

## Pré-requisitos

- [Node.js](https://nodejs.org/) (LTS recomendado)
- [npm](https://www.npmjs.com/)
- Servidor backend/API do TESSERA em execução (ou proxy configurado no Vite para `/api`)

## Como Rodar o Projeto

1. **Clone o repositório:**
   ```bash
   git clone https://github.com/devfreitas/tessera.git
   cd tessera

2. **Instale as dependências:**

```Bash
npm install
```

3. **Configure as variáveis de ambiente (se aplicável):**

```Bash
cp .env.example .env
```

4. **Inicie o servidor de desenvolvimento:**

```Bash
npm run dev
```

5. **Gere o build de produção:**

```Bash
npm run build
```

## Estrutura de Pastas
```Plaintext
├── public/                 # Ativos estáticos públicos (tessera-mark.svg, favicons)
├── src/
│   ├── board/              # Núcleo do tabuleiro tático (board.html, board.css, lógica da mesa)
│   ├── components/         # Telas e identidade visual do portal
│   │   ├── LandingScreen.tsx   # Vitrine pública com demonstração animada da mesa
│   │   ├── AuthScreen.tsx      # Entrada e cadastro no Códice (/entrar, /criar-conta)
│   │   ├── HomeScreen.tsx      # Arquivo de Crônicas e gestão de campanhas (/cronicas)
│   │   └── TesseraLogo.tsx     # Emblema geométrico e tipografia da marca
│   ├── index.css           # Tokens visuais, resets de isolamento e estilos do grimório
│   └── main.tsx            # Roteamento principal e integração Portal ↔ Tabuleiro
├── index.html
├── package.json
└── tsconfig.json
```

### Fluxo de Navegação
- / — Página inicial pública com prévia cinematográfica do tabuleiro em tempo real.

- /entrar e /criar-conta — Autenticação de Portador com preservação automática de códigos de convite (?sala=CODIGO).

- /cronicas — Painel pessoal para criar campanhas, gerenciar membros, regenerar selos e abrir mesas.

- /?sala=CODIGO — Sessão ativa do tabuleiro tático.

## Como Contribuir
Contribuições são muito bem-vindas! Para colaborar com o projeto:

1. **Faça um Fork do repositório**

2. **Crie uma branch para sua feature ou correção:**

```Bash
git checkout -b feat/minha-feature
```

3. **Faça suas alterações seguindo o padrão de código do projeto e valide com o build e typecheck:**

```Bash
npx tsc --noEmit
npm run build
```

4. **Faça o commit das suas alterações:**

```Bash
git commit -m "feat: minha nova funcionalidade"
```

5. **Envie para o seu fork (git push origin feat/minha-feature) e abra um Pull Request.**

## Issues e Sugestões
Encontrou algum bug, comportamento inesperado ou tem uma ideia para melhorar o TESSERA?

- **Bugs:** Abra uma Issue descrevendo o problema, os passos para reproduzir, o comportamento esperado e, se possível, capturas de tela ou logs.

- **Sugestões:** Abra uma Issue com a proposta de melhoria ou nova funcionalidade para discutirmos antes da implementação.

## Licença
Este projeto está sob a licença especificada no arquivo [LICENSE](LICENSE)