import React from 'react';
import { ArrowRightIcon } from './PhosphorIcons';
import { FeedbackForm, type Viewer } from './FeedbackForm';
import { PageId, SITE, pagePath } from '../siteConfig';
import { SiteFoot, SiteNav, type SectionId } from './SiteChrome';

interface ShellProps {
  current?: PageId;
  title: string; lead?: string; children: React.ReactNode;
  isAuthenticated: boolean; onGoSignIn: () => void; onGoSignUp: () => void; onGoDashboard: () => void;
  onOpenPage: (id: PageId) => void; onOpenSection: (id: SectionId) => void; onLanding: () => void;
}

/** moldura das páginas públicas: a mesma barra e o mesmo rodapé da página inicial */
const PageShell: React.FC<ShellProps> = (p) => (
  <div className="tl-page tl-docpage">
    <a className="tl-skip" href="#conteudo">Pular para o conteúdo</a>
    <SiteNav solid current={p.current} isAuthenticated={p.isAuthenticated} onBrand={p.onLanding} onSection={p.onOpenSection}
      onOpenPage={p.onOpenPage} onSignIn={p.onGoSignIn} onSignUp={p.onGoSignUp} onDashboard={p.onGoDashboard} />
    <main id="conteudo" className="tl-wrap tl-doc">
      <div className="tl-doc-head">
        <h1>{p.title}</h1>
        {p.lead && <p>{p.lead}</p>}
      </div>
      {p.children}
    </main>
    <SiteFoot onBrand={p.onLanding} onSection={p.onOpenSection} onOpenPage={p.onOpenPage} />
  </div>
);

const Contact: React.FC = () => SITE.contactEmail
  ? <a href={`mailto:${SITE.contactEmail}`}>{SITE.contactEmail}</a>
  : SITE.repoUrl ? <a href={SITE.repoUrl + '/issues'} target="_blank" rel="noopener noreferrer">a página de issues do projeto</a> : <>o canal de contato do responsável por esta instância</>;

const About: React.FC = () => (
  <>
    <section className="tl-prose">
      <h2>O que é</h2>
      <p>Tessera é uma mesa virtual de RPG que roda no navegador. O Mestre monta cenários, posiciona personagens e controla o que cada jogador enxerga; os jogadores entram por um código de convite, sem instalar nada. Tudo acontece em tempo real.</p>
      <h2>No que acreditamos</h2>
      <ul>
        <li><b>Começar deve ser simples.</b> Criar uma campanha leva um minuto, e entrar numa mesa leva um código.</li>
        <li><b>O Mestre manda na mesa.</b> Peões escondidos ou sob a neblina nem chegam ao navegador dos jogadores: quem decide quais peões cada um recebe é o servidor. A imagem do cenário é enviada inteira e a neblina a cobre na tela.</li>
        <li><b>Sua campanha é sua.</b> Dá para exportar tudo num arquivo e importar de volta, sem ficar preso a uma conta.</li>
        <li><b>Código aberto.</b> O projeto é licenciado sob MIT. Qualquer pessoa pode ler, hospedar a própria mesa e contribuir.</li>
      </ul>
      <h2>O que já existe</h2>
      <p>Tabuleiro com cenários, neblina de guerra, régua e áreas de efeito. Dados com animação e rolagens secretas que o Mestre revela quando quiser. Iniciativa e turnos, condições nos peões, chat com sussurros, documentos (handouts), fichas de personagem, macros de rolagem, seis temas visuais por campanha e exportação/importação de campanhas.</p>
      <h2>Como é feito</h2>
      <p>Front-end em React e TypeScript, servidor Node.js com WebSockets, PostgreSQL para contas e campanhas. O estado do tabuleiro fica separado do banco, em Redis (Upstash) ou em arquivos. A arquitetura está descrita na pasta <code>docs</code> do repositório.</p>
      <h2>Estado do projeto</h2>
      <p>O Tessera está em desenvolvimento ativo e pode mudar. Se algo quebrar ou faltar, conte para nós: o jeito mais rápido é abrir uma issue ou seguir o guia de <a href={pagePath('contribuir')}>como contribuir</a>.</p>
    </section>
  </>
);

const Contribute: React.FC<{ viewer?: Viewer | null }> = ({ viewer }) => (
  <div className="tl-prose">
    <FeedbackForm viewer={viewer} />
    <h2>Formas de ajudar</h2>
    <ul>
      <li><b>Jogue e conte o que achou.</b> Usar numa mesa de verdade é a melhor forma de achar problemas.</li>
      <li><b>Reporte bugs</b> com o passo a passo, o navegador e o que você esperava ver.</li>
      <li><b>Sugira ideias</b> descrevendo o problema que você quer resolver, não só a solução.</li>
      <li><b>Escreva código ou documentação.</b> Correções pequenas e focadas são as mais fáceis de revisar.</li>
    </ul>
    <h2>Rodando o projeto</h2>
    <p>Você precisa de Node.js 20 ou mais e de um PostgreSQL (o repositório traz um <code>docker-compose</code> para isso).</p>
    <pre><code>{`cp .env.example .env
docker compose up -d db
npm install
npx prisma migrate deploy
npm run dev:server   # API e WebSocket
npm run dev          # front-end`}</code></pre>
    <h2>Antes de abrir um Pull Request</h2>
    <pre><code>npm run typecheck && npm run lint && npm test && npm run build</code></pre>
    <p>Mudou o protocolo do WebSocket? Atualize primeiro os tipos em <code>src/shared/types.ts</code>. Toda entrada do cliente deve ser validada no servidor, e lógica pura do servidor precisa de teste. Os detalhes completos estão no arquivo <code>CONTRIBUTING.md</code>.</p>
    <h2>Convivência</h2>
    <p>Esperamos respeito entre todas as pessoas do projeto. As regras estão no <code>CODE_OF_CONDUCT.md</code>.</p>
    <h2>Segurança</h2>
    <p>Achou uma vulnerabilidade? Não abra uma issue pública. Siga as instruções do <code>SECURITY.md</code> para relatar em privado.</p>
    {SITE.repoUrl && <p><a className="tl-btn fill" href={SITE.repoUrl} target="_blank" rel="noopener noreferrer">Abrir o repositório <ArrowRightIcon size={16} className="arr" /></a></p>}
  </div>
);

const Privacy: React.FC = () => (
  <section className="tl-prose">
    <p className="tl-note">Última atualização: {SITE.updated}. Este texto descreve o que o software faz com os seus dados. Quem hospeda uma instância do Tessera é responsável por conferi-lo e adaptá-lo à sua operação.</p>
    <h2>Dados que guardamos</h2>
    <ul>
      <li><b>Conta:</b> nome, e-mail e senha, além do apelido e da foto de perfil, se você os adicionar. A senha é guardada apenas como um hash (scrypt); nós não conseguimos ler a sua senha.</li>
      <li><b>Login:</b> um cookie de sessão, usado só para manter você conectado (dura 30 dias ou até você sair). Não usamos cookies de publicidade nem de análise.</li>
      <li><b>Campanhas:</b> nome, código de convite, tema, quem participa e com qual papel (Mestre ou jogador), o resumo da última sessão e a foto da campanha, quando o Mestre envia uma.</li>
      <li><b>Feedback:</b> o que você escreve no formulário da página Contribuir (mensagem e, se quiser, nome e e-mail) é enviado por e-mail a quem cuida do Tessera e não é gravado no banco de dados.</li>
      <li><b>Conteúdo da mesa:</b> cenários, imagens, peões, documentos, fichas, notas e macros que você cria. Imagens e textos enviados ficam guardados enquanto a campanha existir.</li>
      <li><b>Chat e histórico de dados:</b> ficam apenas na memória do servidor enquanto a mesa está aberta e não são gravados.</li>
    </ul>
    <h2>Quem vê o quê</h2>
    <p>Os participantes de uma campanha veem o seu <b>apelido</b> (ou o nome, se não houver apelido), a sua foto de perfil e o seu papel. O seu <b>e-mail não é exibido</b> a outros participantes. Capítulos da história, perfis de personagens e imagens publicados em Documentos, na mesa, são compartilhados com todos os seus participantes. Documentos e fichas seguem as permissões próprias da mesa; fichas e macros só são entregues ao dono e, no caso das fichas, ao Mestre.</p>
    <h2>Serviços de terceiros</h2>
    <ul>
      <li><b>Hospedagem:</b> a aplicação, o banco de dados e o estado das mesas rodam em provedores de nuvem. Nesta instância: Render (aplicação), Neon (PostgreSQL) e Upstash (estado do tabuleiro).</li>
      <li><b>E-mail:</b> usamos o EmailJS para enviar o pedido de feedback quando o Mestre finaliza uma sessão e para entregar as mensagens do formulário. No primeiro caso, ele recebe o seu e-mail, o seu apelido ou nome, o seu papel, o nome da campanha, a data e a duração da sessão.</li>
      <li><b>Fontes:</b> as páginas carregam fontes do Google Fonts. Ao abri-las, o seu navegador se conecta aos servidores do Google, que recebem o seu endereço IP.</li>
      <li><b>Imagens:</b> a paisagem no fim da página inicial é carregada do Unsplash, que também recebe o seu endereço IP.</li>
    </ul>
    <p>Não vendemos nem cedemos os seus dados para publicidade, e não usamos ferramentas de rastreamento ou análise de uso.</p>
    <h2>Por quanto tempo</h2>
    <p>Mantemos os dados enquanto a conta existir. O Mestre pode excluir uma campanha a qualquer momento, o que apaga a campanha e o estado do tabuleiro. Ainda não há exclusão de conta pela interface: para apagar a sua conta e os seus dados, fale com <Contact />.</p>
    <h2>Seus direitos</h2>
    <p>Pela Lei Geral de Proteção de Dados (LGPD), você pode pedir confirmação de que tratamos seus dados, acesso, correção, portabilidade e eliminação, além de informações sobre com quem os compartilhamos e a revogação de consentimento. Para exercer esses direitos, fale com <Contact />.</p>
    <h2>Menores de idade</h2>
    <p>O Tessera não é voltado a crianças. Menores de 18 anos devem usá-lo com o conhecimento de um responsável.</p>
    <h2>Mudanças</h2>
    <p>Se esta política mudar, a data acima será atualizada. Mudanças relevantes serão avisadas no próprio serviço.</p>
  </section>
);

const Terms: React.FC = () => (
  <section className="tl-prose">
    <p className="tl-note">Última atualização: {SITE.updated}. Ao criar uma conta ou usar o Tessera, você concorda com estes termos. Quem hospeda uma instância é responsável por adaptá-los à sua operação.</p>
    <h2>O serviço</h2>
    <p>O Tessera é uma mesa virtual de RPG oferecida como está, sem garantia de disponibilidade. O serviço pode ficar fora do ar, mudar ou ser encerrado, e recursos podem ser alterados. Recomendamos exportar suas campanhas de tempos em tempos.</p>
    <h2>Sua conta</h2>
    <p>Você é responsável pelo que acontece na sua conta e por manter a senha em segredo. Informe dados verdadeiros e não crie contas para burlar bloqueios.</p>
    <h2>Seu conteúdo</h2>
    <p>O que você cria e envia continua sendo seu. Você nos autoriza apenas a armazenar e exibir esse conteúdo aos participantes da sua campanha para que o serviço funcione. Envie somente imagens e textos que você tem o direito de usar.</p>
    <h2>Uso aceitável</h2>
    <p>Não use o Tessera para:</p>
    <ul>
      <li>violar a lei ou direitos de outras pessoas, incluindo direitos autorais;</li>
      <li>assediar, ameaçar ou discriminar participantes;</li>
      <li>enviar conteúdo ilegal, sexualmente explícito envolvendo menores, ou que exponha dados pessoais de terceiros;</li>
      <li>tentar invadir, sobrecarregar ou explorar falhas do serviço. Se encontrar uma falha, relate em privado, conforme o <code>SECURITY.md</code>.</li>
    </ul>
    <h2>Mestres e campanhas</h2>
    <p>O Mestre administra a campanha e pode remover participantes. Respeitar as regras da mesa e o clima combinado entre as pessoas é responsabilidade de quem joga.</p>
    <h2>Suspensão</h2>
    <p>Podemos suspender ou encerrar contas que violem estes termos ou que coloquem o serviço ou outras pessoas em risco.</p>
    <h2>Limitação de responsabilidade</h2>
    <p>Na medida permitida pela lei, não nos responsabilizamos por perdas decorrentes de indisponibilidade, falhas ou perda de dados. O código-fonte do Tessera é licenciado sob MIT, e essa licença trata do código; estes termos tratam do uso desta instância.</p>
    <h2>Contato</h2>
    <p>Dúvidas sobre estes termos: <Contact />.</p>
  </section>
);

const COPY: Record<PageId, { title: string; lead: string; body?: React.ReactNode }> = {
  sobre: { title: 'Sobre o Tessera', lead: 'Uma mesa de RPG simples de começar, justa com o Mestre e aberta para todo mundo.', body: <About /> },
  contribuir: { title: 'Como contribuir', lead: 'O Tessera é feito por quem joga. Veja como ajudar, de um comentário sobre a última partida a um Pull Request.' },
  privacidade: { title: 'Política de privacidade', lead: 'O que guardamos, para quê, e como você controla.', body: <Privacy /> },
  termos: { title: 'Termos de uso', lead: 'As regras de convivência e de uso do serviço.', body: <Terms /> },
};

export interface PublicPageProps {
  page: PageId; isAuthenticated: boolean; viewer?: Viewer | null;
  onGoSignIn: () => void; onGoSignUp: () => void; onGoDashboard: () => void; onOpenPage: (id: PageId) => void; onOpenSection: (id: SectionId) => void; onLanding: () => void;
}

export const PublicPage: React.FC<PublicPageProps> = ({ page, viewer, ...rest }) => {
  const c = COPY[page];
  return <PageShell {...rest} current={page} title={c.title} lead={c.lead}>{page === 'contribuir' ? <Contribute viewer={viewer} /> : c.body}</PageShell>;
};
