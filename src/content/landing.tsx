/**
 * TEXTOS DA PÁGINA INICIAL. Pode editar à vontade: a montagem da página fica em src/screens/LandingScreen.tsx.
 * Os nomes do menu do topo ficam em src/components/site/SiteChrome.tsx.
 */
import { BookOpen, CloudFog, Dices, ListOrdered, MessagesSquare, Move } from 'lucide';

export const HERO = {
  title: 'Tessera',
  motto: 'Seu mundo. Suas histórias.',
  lede: 'Um RPG online para criar, jogar e compartilhar campanhas inesquecíveis.',
  imageAlt: 'Cinco aventureiros no alto de um rochedo diante de um castelo sob a lua cheia',
  welcome: (name: string) => `Boas-vindas de volta, ${name}.`,
  startButton: 'Comece agora',
  dashboardButton: 'Abrir minhas campanhas',
  moreLink: 'Saiba mais',
};

export const ABOUT = {
  title: 'Uma mesa de RPG inteira no navegador',
  intro:
    'O Mestre monta o cenário, decide o que fica oculto e conduz a sessão. Os jogadores entram com um código de convite e acompanham a mesma mesa em tempo real.',
  etymology: (
    <>
      <em>Tessera</em>, em latim, era a pecinha de um mosaico, um dado e também a ficha que servia de senha. Uma
      campanha tem um pouco de cada: peças pequenas que, juntas, formam um mundo.
    </>
  ),
};

export const SECTIONS = {
  features: 'O que vem na mesa',
  demo: {
    title: 'Veja a mesa funcionando',
    lead: 'Uma sessão de exemplo roda sozinha: peões se movem, a régua mede, a névoa se abre e os dados caem.',
  },
  worlds: {
    title: 'Cada campanha tem o seu mundo',
    lead: 'O tema muda o cartão, a página da campanha e o tabuleiro. Dá para trocar quando quiser.',
  },
  steps: 'Da ideia à primeira rolagem',
  faq: 'Perguntas frequentes',
};

export const QUOTE = (
  <>
    A história acontece na mesa.
    <br />O tabuleiro só abre caminho.
  </>
);

export const PROJECT = {
  title: 'Feito para a mesa, aberto para quem quiser',
  radarLead: 'Em estudo, sem data nem promessa:',
  contributeButton: 'Como contribuir',
  repoLink: 'Código no GitHub',
};

export const CLOSING = {
  guest: {
    title: 'Sua próxima sessão começa aqui',
    text: 'Crie a conta, monte o primeiro cenário e mande o código para o grupo.',
    primary: 'Criar conta',
    secondary: 'Já tenho conta',
  },
  member: {
    title: 'A próxima sessão está esperando',
    text: 'Abra uma campanha e continue de onde o grupo parou.',
    primary: 'Ir para minhas campanhas',
  },
};

export const FEATURES = [
  {
    icon: Move,
    title: 'Tabuleiro ao vivo',
    text: 'Mova peões, meça distâncias e marque áreas de efeito. A mesa inteira vê na mesma hora.',
  },
  {
    icon: CloudFog,
    title: 'Névoa de guerra',
    text: 'Abra o mapa aos poucos. Peões escondidos ou sob a névoa não são enviados aos jogadores.',
  },
  {
    icon: Dices,
    title: 'Dados e segredos',
    text: 'Role à vista de todos ou em segredo, e revele o resultado quando a cena pedir.',
  },
  {
    icon: ListOrdered,
    title: 'Iniciativa e condições',
    text: 'Ordem de turnos com destaque de quem joga agora e condições marcadas nos peões.',
  },
  {
    icon: MessagesSquare,
    title: 'Chat, cartas e fichas',
    text: 'Sussurre ao Mestre, entregue documentos só a quem deve ver e role macros direto da ficha.',
  },
  {
    icon: BookOpen,
    title: 'História e personagens',
    text: 'O Mestre escreve os capítulos. Cada jogador apresenta o personagem e publica imagens.',
  },
];

export const STEPS = [
  {
    title: 'Crie a campanha',
    text: 'Dê um nome, escolha o tema e o tamanho da grade. Envie a foto que vai representar a mesa.',
  },
  {
    title: 'Chame o grupo',
    text: 'Cada jogador cria uma conta e entra com o código de convite. Não há nada para instalar.',
  },
  {
    title: 'Jogue e registre',
    text: 'Conduza a sessão ao vivo. Depois, escreva o resumo e o capítulo para a próxima começar de onde parou.',
  },
];

export const PRINCIPLES = [
  { title: 'Começar é simples', text: 'Uma conta, um código e a mesa está aberta.' },
  { title: 'O Mestre manda na mesa', text: 'É o servidor que decide quais peões cada jogador recebe.' },
  {
    title: 'Sua campanha vai com você',
    text: 'Exporte cenários, peões, documentos e fichas em um arquivo e importe quando quiser.',
  },
  { title: 'Código aberto', text: 'Licença MIT: leia, hospede a sua própria mesa e contribua.' },
];

export const RADAR = [
  'música e ambiência por cena',
  'visão dinâmica dos personagens',
  'fichas por sistema de RPG',
  'instalar como aplicativo',
];
