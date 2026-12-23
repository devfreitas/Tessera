import React, { useEffect, useState } from 'react';
import { ArrowRight, BookOpen, CloudFog, Dices, ListOrdered, MessagesSquare, Move } from 'lucide';
import { Icon } from './Icon';
import { SiteFoot, SiteNav } from './SiteChrome';
import { DemoShow } from './DemoShow';
import { LuckyDie } from './LuckyDie';
import { ThemeCrest } from './CardOrnament';
import { themeStyle } from './themeStyle';
import { THEMES } from '../shared/themes';
import { SITE, type PageId } from '../siteConfig';
import { reducedMotion } from '../motion';
import './landing.css';
import './landing-page.css';

interface LandingScreenProps {
  onOpenPage: (id: PageId) => void;
  isAuthenticated: boolean;
  userName?: string;
  onGoSignIn: () => void;
  onGoSignUp: () => void;
  onGoDashboard: () => void;
}

const FEATURES = [
  { icon: Move, title: 'Tabuleiro ao vivo', text: 'Mova peões, meça distâncias e marque áreas de efeito. A mesa inteira vê na mesma hora.' },
  { icon: CloudFog, title: 'Névoa de guerra', text: 'Abra o mapa aos poucos. Peões escondidos ou sob a névoa não são enviados aos jogadores.' },
  { icon: Dices, title: 'Dados e segredos', text: 'Role à vista de todos ou em segredo, e revele o resultado quando a cena pedir.' },
  { icon: ListOrdered, title: 'Iniciativa e condições', text: 'Ordem de turnos com destaque de quem joga agora e condições marcadas nos peões.' },
  { icon: MessagesSquare, title: 'Chat, cartas e fichas', text: 'Sussurre ao Mestre, entregue documentos só a quem deve ver e role macros direto da ficha.' },
  { icon: BookOpen, title: 'História e personagens', text: 'O Mestre escreve os capítulos. Cada jogador apresenta o personagem e publica imagens.' },
];

const STEPS = [
  { title: 'Crie a campanha', text: 'Dê um nome, escolha o tema e o tamanho da grade. Envie a foto que vai representar a mesa.' },
  { title: 'Chame o grupo', text: 'Cada jogador cria uma conta e entra com o código de convite. Não há nada para instalar.' },
  { title: 'Jogue e registre', text: 'Conduza a sessão ao vivo. Depois, escreva o resumo e o capítulo para a próxima começar de onde parou.' },
];

const PRINCIPLES = [
  { title: 'Começar é simples', text: 'Uma conta, um código e a mesa está aberta.' },
  { title: 'O Mestre manda na mesa', text: 'É o servidor que decide quais peões cada jogador recebe.' },
  { title: 'Sua campanha vai com você', text: 'Exporte cenários, peões, documentos e fichas em um arquivo e importe quando quiser.' },
  { title: 'Código aberto', text: 'Licença MIT: leia, hospede a sua própria mesa e contribua.' },
];

const RADAR = ['música e ambiência por cena', 'visão dinâmica dos personagens', 'fichas por sistema de RPG', 'instalar como aplicativo'];

/** o mesmo conteúdo está no JSON-LD do index.html: mantenha os dois iguais */
const FAQ = [
  { q: 'Preciso instalar alguma coisa?', a: 'Não. O Tessera roda no navegador do computador ou do celular. Para o Mestre montar cenários, uma tela maior é mais confortável.' },
  { q: 'Os jogadores precisam de conta?', a: 'Sim, com nome, e-mail e senha. Depois é só entrar na campanha com o código de convite.' },
  { q: 'O que os jogadores não conseguem ver?', a: 'Peões escondidos ou sob a névoa não são enviados para eles. Já a imagem do cenário é enviada inteira e a névoa só a cobre na tela, então não guarde segredos dentro da própria imagem.' },
  { q: 'Posso levar minha campanha comigo?', a: 'O Mestre exporta cenários, peões, documentos e fichas em um arquivo e o importa para criar uma cópia. A história, os personagens e a galeria ainda não entram nesse arquivo.' },
  { q: 'Quais são os limites de cada campanha?', a: 'Até 10 cenários, 60 peões por cenário e mapas de até 60 por 60 casas.' },
  { q: 'Funciona com qual sistema de RPG?', a: 'Com qualquer um que use grade e dados. As fichas são editáveis e as macros aceitam rolagens como 1d20+5 ou 4d6kl3.' },
  { q: 'O que significa ser código aberto?', a: 'O código está disponível sob licença MIT: você pode ler, modificar e hospedar a sua própria instância.' },
];

export const LandingScreen: React.FC<LandingScreenProps> = ({ isAuthenticated, userName, onGoSignIn, onGoSignUp, onGoDashboard, onOpenPage }) => {
  const [solid, setSolid] = useState(false);
  const [world, setWorld] = useState('medieval');
  const firstName = userName;
  const current = THEMES.find((t) => t.id === world) ?? THEMES[0];

  useEffect(() => {
    const onScroll = () => setSolid(window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const goTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
  const toTop = () => window.scrollTo({ top: 0, behavior: 'smooth' });
  return (
    <div className="tl-page">
      <a className="tl-skip" href="#conteudo">Pular para o conteúdo</a>

      <SiteNav isAuthenticated={isAuthenticated} solid={solid} onBrand={toTop} onSection={goTo} onOpenPage={onOpenPage}
        onSignIn={onGoSignIn} onSignUp={onGoSignUp} onDashboard={onGoDashboard} />

      <main id="conteudo">
        <section className="tl-hero" aria-label="Apresentação">
          <img className="tl-hero-art" src="/cenas/tessera-hero.jpg" alt="Cinco aventureiros no alto de um rochedo diante de um castelo sob a lua cheia" width={1672} height={941} />
          <span className="tl-arc" aria-hidden="true" />
          <div className="tl-wrap tl-hero-copy">
            {isAuthenticated && firstName && <p className="tl-hello">Boas-vindas de volta, {firstName}.</p>}
            <h1>Tessera</h1>
            <p className="tl-motto">Seu mundo. Suas histórias.</p>
            <p className="tl-lede">Um RPG online para criar, jogar e compartilhar campanhas inesquecíveis.</p>
            <div className="tl-cta">
              <button type="button" className="tl-btn fill" onClick={isAuthenticated ? onGoDashboard : onGoSignUp}>
                {isAuthenticated ? 'Abrir minhas campanhas' : 'Comece agora'} <Icon node={ArrowRight} size="17" />
              </button>
              <button type="button" className="tl-under" onClick={() => goTo('o-tessera')}>Saiba mais</button>
            </div>
          </div>
          <div className="tl-wrap tl-divider" aria-hidden="true"><i /><b /><i /></div>
        </section>

        <section className="tl-sec tl-about" id="o-tessera" aria-labelledby="t-about">
          <div className="tl-wrap">
            <h2 id="t-about">Uma mesa de RPG inteira no navegador</h2>
            <div className="tl-about-copy">
              <p>O Mestre monta o cenário, decide o que fica oculto e conduz a sessão. Os jogadores entram com um código de convite e acompanham a mesma mesa em tempo real.</p>
              <p className="tl-etym"><em>Tessera</em>, em latim, era a pecinha de um mosaico, um dado e também a ficha que servia de senha. Uma campanha tem um pouco de cada: peças pequenas que, juntas, formam um mundo.</p>
            </div>
          </div>
        </section>

        <section className="tl-sec alt" id="recursos" aria-labelledby="t-feat">
          <div className="tl-wrap">
            <h2 id="t-feat">O que vem na mesa</h2>
            <ul className="tl-features">
              {FEATURES.map((f) => (
                <li key={f.title}>
                  <Icon node={f.icon} size="26" />
                  <h3>{f.title}</h3>
                  <p>{f.text}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="tl-sec" id="demonstracao" aria-labelledby="t-demo">
          <div className="tl-wrap">
            <div className="tl-head">
              <h2 id="t-demo">Veja a mesa funcionando</h2>
              <p>Uma sessão de exemplo roda sozinha: peões se movem, a régua mede, a névoa se abre e os dados caem.</p>
            </div>
            <div className="tl-demo"><DemoShow /></div>
          </div>
        </section>

        <section className="tl-sec alt" id="mundos" aria-labelledby="t-worlds">
          <div className="tl-wrap">
            <div className="tl-head">
              <h2 id="t-worlds">Cada campanha tem o seu mundo</h2>
              <p>O tema muda o cartão, a página da campanha e o tabuleiro. Dá para trocar quando quiser.</p>
            </div>
            <div className="tl-worlds" style={themeStyle(current.id)}>
              <figure className="tl-world">
                <img src={`/temas/${current.id}.jpg`} alt={`Cenário do tema ${current.label}`} loading="lazy" width={960} height={720} />
                <figcaption><ThemeCrest theme={current.id} /><b>{current.label}</b><span>{current.tagline}</span></figcaption>
              </figure>
              <div className="tl-world-list" role="group" aria-label="Escolher tema">
                {THEMES.map((t) => (
                  <button key={t.id} type="button" aria-pressed={t.id === current.id} onClick={() => setWorld(t.id)} style={themeStyle(t.id)}>
                    <img src={`/temas/${t.id}.jpg`} alt="" loading="lazy" />
                    <span>{t.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="tl-quote" aria-label="Lema">
          <p>A história acontece na mesa.<br />O tabuleiro só abre caminho.</p>
          <div className="tl-divider static" aria-hidden="true"><i /><b /><i /></div>
        </section>

        <section className="tl-sec alt" id="como-funciona" aria-labelledby="t-steps">
          <div className="tl-wrap">
            <h2 id="t-steps">Da ideia à primeira rolagem</h2>
            <ol className="tl-steps">
              {STEPS.map((s, i) => (
                <li key={s.title}>
                  <span aria-hidden="true">{['I', 'II', 'III'][i]}</span>
                  <h3>{s.title}</h3>
                  <p>{s.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="tl-sec" id="projeto" aria-labelledby="t-proj">
          <div className="tl-wrap tl-project">
            <div>
              <h2 id="t-proj">Feito para a mesa, aberto para quem quiser</h2>
              <p className="tl-radar">Em estudo, sem data nem promessa: {RADAR.join(', ')}.</p>
              <div className="tl-cta">
                <button type="button" className="tl-btn line" onClick={() => onOpenPage('contribuir')}>Como contribuir</button>
                {SITE.repoUrl && <a className="tl-under" href={SITE.repoUrl} target="_blank" rel="noopener noreferrer">Código no GitHub</a>}
              </div>
            </div>
            <dl>
              {PRINCIPLES.map((p) => (
                <div key={p.title}><dt>{p.title}</dt><dd>{p.text}</dd></div>
              ))}
            </dl>
          </div>
        </section>

        <section className="tl-sec alt" id="perguntas" aria-labelledby="t-faq">
          <div className="tl-wrap tl-faq">
            <div className="tl-faq-side">
              <h2 id="t-faq">Perguntas frequentes</h2>
              <div className="tl-die"><LuckyDie /></div>
            </div>
            <div className="tl-faq-list">
              {FAQ.map((f) => (
                <details key={f.q}>
                  <summary>{f.q}<span aria-hidden="true" /></summary>
                  <p>{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="tl-close" aria-labelledby="t-close">
          <div className="tl-wrap">
            <h2 id="t-close">{isAuthenticated ? 'A próxima sessão está esperando' : 'Sua próxima sessão começa aqui'}</h2>
            <p>{isAuthenticated ? 'Abra uma campanha e continue de onde o grupo parou.' : 'Crie a conta, monte o primeiro cenário e mande o código para o grupo.'}</p>
            <div className="tl-cta">
              {isAuthenticated ? (
                <button type="button" className="tl-btn fill" onClick={onGoDashboard}>Ir para minhas campanhas <Icon node={ArrowRight} size="17" /></button>
              ) : (
                <>
                  <button type="button" className="tl-btn fill" onClick={onGoSignUp}>Criar conta <Icon node={ArrowRight} size="17" /></button>
                  <button type="button" className="tl-btn line" onClick={onGoSignIn}>Já tenho conta</button>
                </>
              )}
            </div>
          </div>
        </section>
      </main>

      <SiteFoot onBrand={toTop} onSection={goTo} onOpenPage={onOpenPage} />
    </div>
  );
};
