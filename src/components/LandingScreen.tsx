import { SiteFooter } from './SiteFooter';
import type { PageId } from '../siteConfig';
import React, { useEffect, useRef, useState } from 'react';
import { THEMES } from '../shared/themes';
import { BoardPreview } from './BoardPreview';
import { FogBackground } from './FogBackground';
import { LuckyDie } from './LuckyDie';
import { DemoShow } from './DemoShow';
import { TesseraLogo } from './TesseraLogo';
import './portal.css';

interface LandingScreenProps {
  onOpenPage: (id: PageId) => void;
  isAuthenticated: boolean;
  userName?: string;
  onGoSignIn: () => void;
  onGoSignUp: () => void;
  onGoDashboard: () => void;
}

const FEATURES = [
  {
    title: 'Tabuleiro ao vivo',
    text: 'Mova peões, meça distâncias e marque áreas. Todos na mesa veem na hora.',
    art: (
      <svg viewBox="0 0 200 110" aria-hidden="true">
        <defs><pattern id="fa-g" width="22" height="22" patternUnits="userSpaceOnUse"><path d="M22 0H0V22" fill="none" stroke="rgba(197,163,106,.22)" /></pattern></defs>
        <rect width="200" height="110" fill="url(#fa-g)" />
        <path className="fa-path" d="M32 78Q80 78 100 52T160 34" fill="none" stroke="#D3B47E" strokeWidth="1.6" strokeDasharray="4 5" />
        <circle className="fa-token" cx="32" cy="78" r="10" fill="#C5A36A" stroke="#F1DDB0" strokeWidth="1.6" />
        <circle cx="160" cy="34" r="10" fill="none" stroke="#D3B47E" strokeWidth="1.4" opacity=".55" />
      </svg>
    ),
  },
  {
    title: 'Neblina de guerra',
    text: 'Revele o mapa aos poucos e esconda o que os jogadores ainda não devem ver.',
    art: (
      <svg viewBox="0 0 200 110" aria-hidden="true">
        <defs>
          <pattern id="fb-g" width="22" height="22" patternUnits="userSpaceOnUse"><path d="M22 0H0V22" fill="none" stroke="rgba(197,163,106,.22)" /></pattern>
          <mask id="fb-m"><rect width="200" height="110" fill="#fff" /><circle className="fa-hole" cx="128" cy="56" r="44" fill="#000" /></mask>
        </defs>
        <rect width="200" height="110" fill="url(#fb-g)" />
        <circle cx="128" cy="56" r="10" fill="#B5473D" stroke="#E58F84" strokeWidth="1.6" />
        <rect width="200" height="110" fill="#0C0C10" fillOpacity=".92" mask="url(#fb-m)" />
      </svg>
    ),
  },
  {
    title: 'Dados e segredos',
    text: 'Role à vista de todos ou em segredo, e revele o resultado quando fizer sentido.',
    art: (
      <svg viewBox="0 0 200 110" aria-hidden="true">
        <g transform="translate(100 55)">
          <g className="fa-die">
            <polygon points="0,-38 34,-19 34,19 0,38 -34,19 -34,-19" fill="rgba(197,163,106,.14)" stroke="#D3B47E" strokeWidth="2" strokeLinejoin="round" />
            <path d="M0 -38L34 19H-34ZM0 38L-34 -19H34Z" fill="none" stroke="#D3B47E" strokeOpacity=".4" />
          </g>
          <text className="fa-q" y="9" textAnchor="middle" fontSize="26" fontWeight="700" fill="#F7F2E9" fontFamily="serif">?</text>
          <text className="fa-n" y="9" textAnchor="middle" fontSize="26" fontWeight="700" fill="#F0D79C" fontFamily="serif">17</text>
        </g>
      </svg>
    ),
  },
  {
    title: 'Iniciativa e condições',
    text: 'Ordem de turnos com destaque de quem joga agora e condições marcadas nos peões.',
    art: (
      <svg viewBox="0 0 200 110" aria-hidden="true">
        {[0, 1, 2, 3].map((i) => (
          <g key={i} transform={`translate(${34 + i * 44} 52)`}>
            <circle r="16" fill="rgba(197,163,106,.1)" stroke="rgba(197,163,106,.4)" />
            <text y="5" textAnchor="middle" fontSize="13" fontWeight="700" fill="#F0ECE5" fontFamily="Inter, sans-serif">{[18, 15, 12, 9][i]}</text>
            <circle className={`fa-turn t${i}`} r="21" fill="none" stroke="#F0D79C" strokeWidth="2" />
          </g>
        ))}
        <g fill="#B5473D"><circle cx="78" cy="88" r="3.5" /><circle cx="90" cy="88" r="3.5" fill="#5C7FA3" /></g>
      </svg>
    ),
  },
  {
    title: 'Chat e documentos',
    text: 'Converse na mesa, sussurre ao Mestre e entregue cartas e mapas só a quem deve ver.',
    art: (
      <svg viewBox="0 0 200 110" aria-hidden="true">
        <rect className="fa-msg m1" x="14" y="16" width="92" height="22" rx="9" fill="rgba(197,163,106,.14)" stroke="rgba(197,163,106,.4)" />
        <rect className="fa-msg m2" x="94" y="46" width="92" height="22" rx="9" fill="rgba(92,127,163,.2)" stroke="rgba(169,195,222,.45)" />
        <g className="fa-msg m3"><rect x="14" y="76" width="64" height="24" rx="5" fill="#2a2620" stroke="#D3B47E" /><path d="M24 86h44M24 92h30" stroke="#D3B47E" strokeOpacity=".6" strokeWidth="2" strokeLinecap="round" /></g>
        <path d="M24 27h56M104 57h56" stroke="#F0ECE5" strokeOpacity=".45" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    title: 'Fichas e macros',
    text: 'Atributos, perícias e inventário por personagem, com rolagens salvas em um clique.',
    art: (
      <svg viewBox="0 0 200 110" aria-hidden="true">
        {['FOR', 'DES', 'INT'].map((a, i) => (
          <g key={a} transform={`translate(${16 + i * 58} 14)`}>
            <rect width="50" height="44" rx="9" fill="rgba(197,163,106,.1)" stroke="rgba(197,163,106,.38)" />
            <text x="25" y="16" textAnchor="middle" fontSize="9" fill="#99969A" fontFamily="Inter, sans-serif" letterSpacing="1">{a}</text>
            <text x="25" y="36" textAnchor="middle" fontSize="17" fontWeight="600" fill="#F0ECE5" fontFamily="serif">{['+2', '+3', '+4'][i]}</text>
          </g>
        ))}
        <g className="fa-macro" transform="translate(16 70)"><rect width="168" height="28" rx="9" fill="rgba(197,163,106,.16)" stroke="#D3B47E" /><text x="14" y="18.5" fontSize="11.5" fontWeight="600" fill="#F0ECE5" fontFamily="Inter, sans-serif">Espada longa</text><text x="154" y="18.5" textAnchor="end" fontSize="11" fill="#F0D79C" fontFamily="monospace">1d20+5</text></g>
      </svg>
    ),
  },
];

const STEPS = [
  { n: '1', title: 'Crie a campanha', text: 'Escolha o nome e o estilo visual: clássico, medieval, cyberpunk, terror, ficção científica ou faroeste.' },
  { n: '2', title: 'Chame o grupo', text: 'Cada jogador entra com o código de convite da campanha. Basta ter uma conta.' },
  { n: '3', title: 'Jogue em tempo real', text: 'Monte o cenário, abra a névoa, role os dados e conduza a sessão. Todos veem a mesma mesa.' },
];

const PRINCIPLES = [
  { title: 'Começar é simples', text: 'Uma conta, um código e pronto. Nada para instalar.' },
  { title: 'O Mestre manda na mesa', text: 'O que está escondido ou sob a névoa nem chega ao navegador dos jogadores.' },
  { title: 'Sua campanha é sua', text: 'Exporte tudo em um arquivo e importe quando quiser, sem ficar preso.' },
  { title: 'Código aberto', text: 'Licença MIT: leia, hospede a sua mesa e contribua.' },
];

const RADAR = ['Música e ambiência por cena', 'Visão dinâmica dos personagens', 'Fichas por sistema de RPG', 'Instalar como app (PWA)'];

const FAQ = [
  { q: 'Preciso instalar algo?', a: 'Não. O Tessera roda no navegador. O tabuleiro é mais confortável em telas maiores, mas também abre no celular.' },
  { q: 'Quanto custa?', a: 'O Tessera é código aberto, sob a licença MIT, e hoje não há nenhuma cobrança. Se preferir, você pode hospedar a sua própria mesa.' },
  { q: 'Os jogadores precisam de conta?', a: 'Sim. Cada pessoa cria uma conta com nome, e-mail e senha e entra na campanha com o código de convite.' },
  { q: 'O Mestre consegue esconder coisas dos jogadores?', a: 'Sim. Peões escondidos e áreas sob a névoa ficam só no servidor: o navegador dos jogadores nunca recebe essas informações.' },
  { q: 'Posso levar minha campanha comigo?', a: 'Pode. O Mestre exporta cenários, peões, imagens, documentos e fichas em um arquivo e o importa para criar uma cópia.' },
  { q: 'Quais são os limites?', a: 'Cada campanha tem até 10 cenários e 60 peões por cenário.' },
];


/** inclina o palco 3D de acordo com o ponteiro (desligado com reduced-motion) */
function useTilt<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      el.style.setProperty('--ry', `${(x * 7).toFixed(2)}deg`);
      el.style.setProperty('--rx', `${(-y * 6).toFixed(2)}deg`);
    };
    const reset = () => { el.style.setProperty('--ry', '0deg'); el.style.setProperty('--rx', '0deg'); };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', reset);
    return () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', reset); };
  }, []);
  return ref;
}

function useRevealOnScroll<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const targets = root.querySelectorAll<HTMLElement>('.tp-reveal');
    if (!('IntersectionObserver' in window)) { targets.forEach(t => t.classList.add('in')); return; }
    const io = new IntersectionObserver(entries => entries.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    }), { threshold: 0.15 });
    targets.forEach(t => io.observe(t));
    return () => io.disconnect();
  }, []);
  return ref;
}

export const LandingScreen: React.FC<LandingScreenProps> = ({ isAuthenticated, userName, onGoSignIn, onGoSignUp, onGoDashboard, onOpenPage }) => {
  const pageRef = useRevealOnScroll<HTMLDivElement>();
  const tiltRef = useTilt<HTMLDivElement>();
  const firstName = userName?.split(/\s+/)[0];

  // barra de navegação: vidro ao rolar, seção ativa e menu móvel
  const [scrolled, setScrolled] = useState(false);
  const [menu, setMenu] = useState(false);
  const [active, setActive] = useState('');
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    const ids = ['apresentacao', 'recursos', 'como-funciona', 'demonstracao', 'faq'];
    const io = new IntersectionObserver((es) => { es.forEach((e) => { if (e.isIntersecting) setActive(e.target.id); }); }, { rootMargin: '-45% 0px -50% 0px' });
    ids.forEach((id) => { const el = document.getElementById(id); if (el) io.observe(el); });
    return () => { window.removeEventListener('scroll', onScroll); io.disconnect(); };
  }, []);
  useEffect(() => {
    if (!menu) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenu(false); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [menu]);
  const goTo = (id: string) => { setMenu(false); document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  const goPage = (id: PageId) => { setMenu(false); onOpenPage(id); };

  // o preview do hero troca de tema sozinho; ao escolher um, para de girar
  const [themeIdx, setThemeIdx] = useState(2);
  const [auto, setAuto] = useState(true);
  useEffect(() => {
    if (!auto || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const t = setInterval(() => setThemeIdx((i) => (i + 1) % THEMES.length), 4200);
    return () => clearInterval(t);
  }, [auto]);
  const th = THEMES[themeIdx];
  const previewVars = { '--pv-bg': th.swatch[0], '--pv-acc': th.swatch[2], '--pv-acc2': th.swatch[3] } as React.CSSProperties;

  return (
    <div ref={pageRef} className="tessera-portal tp-root tp-land">
      <FogBackground />

      <header className={`tp-topbar${scrolled ? ' scrolled' : ''}${menu ? ' open' : ''}`}>
        <div className="tp-topbar-in">
          <a href="/" onClick={e => { e.preventDefault(); setMenu(false); window.scrollTo({ top: 0, behavior: 'smooth' }); }} aria-label="Tessera — início">
            <TesseraLogo size="sm" />
          </a>
          <nav className="tp-nav-links" aria-label="Principal">
            <button type="button" className={active === 'apresentacao' ? 'cur' : ''} onClick={() => goTo('apresentacao')}>O Tessera</button>
            <button type="button" className={active === 'recursos' ? 'cur' : ''} onClick={() => goTo('recursos')}>Recursos</button>
            <button type="button" className={active === 'como-funciona' ? 'cur' : ''} onClick={() => goTo('como-funciona')}>Como funciona</button>
            <button type="button" className={active === 'demonstracao' ? 'cur' : ''} onClick={() => goTo('demonstracao')}>Demonstração</button>
            <button type="button" className={active === 'faq' ? 'cur' : ''} onClick={() => goTo('faq')}>Perguntas</button>
            <button type="button" onClick={() => onOpenPage('sobre')}>Sobre</button>
          </nav>
          <div className="actions">
            {isAuthenticated ? (
              <button type="button" className="tp-btn primary sm" onClick={onGoDashboard}>Minhas campanhas <span className="arr">→</span></button>
            ) : (
              <>
                <button type="button" className="tp-btn ghost sm" onClick={onGoSignIn}>Entrar</button>
                <button type="button" className="tp-btn primary sm hide-sm" onClick={onGoSignUp}>Criar conta</button>
              </>
            )}
            <button type="button" className="tp-burger" aria-label={menu ? 'Fechar menu' : 'Abrir menu'} aria-expanded={menu} aria-controls="tp-mobile-menu" onClick={() => setMenu((m) => !m)}>
              <span /><span /><span />
            </button>
          </div>
        </div>
        {menu && (
          <div id="tp-mobile-menu" className="tp-mobile-menu">
            <button type="button" onClick={() => goTo('apresentacao')}>O Tessera</button>
            <button type="button" onClick={() => goTo('recursos')}>Recursos</button>
            <button type="button" onClick={() => goTo('como-funciona')}>Como funciona</button>
            <button type="button" onClick={() => goTo('demonstracao')}>Demonstração</button>
            <button type="button" onClick={() => goTo('faq')}>Perguntas</button>
            <button type="button" onClick={() => goPage('sobre')}>Sobre</button>
            {!isAuthenticated && <button type="button" className="tp-btn primary" onClick={() => { setMenu(false); onGoSignUp(); }}>Criar conta</button>}
          </div>
        )}
      </header>

      <main>
        <section className="tp-hero">
          <div className="tp-hero-copy">
            {isAuthenticated && firstName && (
              <span className="tp-eyebrow tp-rise" style={{ '--i': 0 } as React.CSSProperties}><i /> Olá, {firstName}</span>
            )}
            <button type="button" className="tp-news tp-rise" style={{ '--i': 0 } as React.CSSProperties} onClick={() => goTo('demonstracao')}>
              <span className="tag">Novo</span>
              <span className="txt">Seis temas por campanha, fichas e macros de rolagem</span>
              <span className="go">Ver a demonstração <span aria-hidden="true">→</span></span>
            </button>
            <h1 className="tp-title tp-rise" style={{ '--i': 1 } as React.CSSProperties}>
              Sua mesa de RPG, <em>em tempo real</em>.
            </h1>
            <p className="tp-sub tp-rise" style={{ '--i': 2 } as React.CSSProperties}>
              Tabuleiro compartilhado, neblina de guerra e dados, direto no navegador. Para Mestres e jogadores.
            </p>
            <div className="tp-cta tp-rise" style={{ '--i': 3 } as React.CSSProperties}>
              {isAuthenticated ? (
                <>
                  <button type="button" className="tp-btn primary lg" onClick={onGoDashboard}>
                    Ir para minhas campanhas <span className="arr">→</span>
                  </button>
                  <button type="button" className="tp-btn ghost lg" onClick={() => goTo('demonstracao')}>Ver a demonstração</button>
                </>
              ) : (
                <>
                  <button type="button" className="tp-btn primary lg" onClick={onGoSignUp}>
                    Começar agora <span className="arr">→</span>
                  </button>
                  <button type="button" className="tp-btn ghost lg" onClick={() => goTo('demonstracao')}>Experimentar a demonstração</button>
                </>
              )}
            </div>
            <ul className="tp-points tp-rise" style={{ '--i': 4 } as React.CSSProperties}>
              <li>Sem instalar nada</li>
              <li>Convite por código</li>
              <li>Código aberto</li>
            </ul>
          </div>


        </section>

        <section className="tp-about tp-sec" aria-label="O Tessera" id="apresentacao">
          <div className="tp-section-head tp-reveal">
            <span className="tp-eyebrow"><i /> O Tessera</span>
            <h2>Um mundo inteiro <em>sobre a mesa</em>.</h2>
            <p className="tp-about-lede">Uma mesa virtual de RPG para reunir o grupo, preparar cenários e conduzir aventuras diretamente no navegador.</p>
            <svg className="tp-flourish" viewBox="0 0 240 18" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" aria-hidden="true"><path d="M4 9h88M148 9h88"/><path d="M100 9l8-6 12 6-12 6z" fill="currentColor" fillOpacity=".3"/><path d="M92 9c4 0 5-4 8-4M148 9c-4 0-5-4-8-4M92 9c4 0 5 4 8 4M148 9c-4 0-5 4-8 4"/><circle cx="120" cy="9" r="1.4" fill="currentColor"/></svg>
          </div>
          <div className="tp-about-grid">
            <div ref={tiltRef} className="tp-tilt tp-about-visual tp-reveal">
              <div className="tp-visual-inner still" style={previewVars}>
                <BoardPreview />
                <span className="tp-chip c-online"><i /> 3 na mesa</span>
                <span className="tp-chip c-crit">d20 · <b>20</b> crítico!</span>
              </div>
              <div className="tp-themes" role="group" aria-label="Estilo visual da campanha">
                {THEMES.map((t, i) => (
                  <button key={t.id} type="button" aria-pressed={i === themeIdx} className={i === themeIdx ? 'sel' : ''} title={t.label}
                    onClick={() => { setThemeIdx(i); setAuto(false); }}>
                    <i style={{ background: `linear-gradient(135deg, ${t.swatch[2]}, ${t.swatch[3]})` }} /><span>{t.label}</span>
                  </button>
                ))}
              </div>
            </div>
            <div className="tp-about-copy tp-reveal">
              <h3>Feito para deixar a história no centro.</h3>
              <p>O Mestre monta o cenário, controla o que fica oculto e conduz a sessão. Os jogadores entram com um código de convite e acompanham a mesma mesa em tempo real.</p>
              <ul className="tp-about-points">
                <li><b>Começar é simples</b><span>Uma conta, um código e pronto. Nada para instalar.</span></li>
                <li><b>O Mestre conduz a mesa</b><span>Informações ocultas e áreas sob a névoa são protegidas no servidor.</span></li>
                <li><b>Campanhas sob seu controle</b><span>Exporte e importe seus dados para levar suas aventuras com você.</span></li>
                <li><b>Código aberto</b><span>Licença MIT: explore, hospede e contribua.</span></li>
              </ul>
              <button type="button" className="tp-btn ghost" onClick={() => onOpenPage('sobre')}>Conhecer o projeto <span className="arr">→</span></button>
            </div>
          </div>
          <div className="tp-name tp-reveal">
            <svg className="co tl" viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" aria-hidden="true"><path d="M2 2h20M2 2v20"/><path d="M8 8h9v9H8z"/><path d="M26 8c6 0 6 6 2 6M8 26c0 6 6 6 6 2"/><circle cx="24" cy="24" r="1.2" fill="currentColor"/></svg><svg className="co tr" viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" aria-hidden="true"><path d="M2 2h20M2 2v20"/><path d="M8 8h9v9H8z"/><path d="M26 8c6 0 6 6 2 6M8 26c0 6 6 6 6 2"/><circle cx="24" cy="24" r="1.2" fill="currentColor"/></svg><svg className="co bl" viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" aria-hidden="true"><path d="M2 2h20M2 2v20"/><path d="M8 8h9v9H8z"/><path d="M26 8c6 0 6 6 2 6M8 26c0 6 6 6 6 2"/><circle cx="24" cy="24" r="1.2" fill="currentColor"/></svg><svg className="co br" viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" aria-hidden="true"><path d="M2 2h20M2 2v20"/><path d="M8 8h9v9H8z"/><path d="M26 8c6 0 6 6 2 6M8 26c0 6 6 6 6 2"/><circle cx="24" cy="24" r="1.2" fill="currentColor"/></svg>
            <span className="tp-eyebrow"><i /> O nome</span>
            <h3>Por que <em>Tessera</em>?</h3>
            <p className="lede">Em latim, <i>tessera</i> é a pequena peça de pedra, vidro ou cerâmica que forma um mosaico. Também era o nome do dado de seis faces e da ficha que servia de senha e prova de pertencimento. Uma mesa de RPG é um pouco de cada: peças pequenas que juntas formam uma imagem maior.</p>
            <div className="tp-name-grid">
              <div>
                <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" aria-hidden="true"><path d="M4 4h10v10H4zM18 4h10v10H18zM4 18h10v10H4z"/><path d="M18 18h10v10H18z" fill="currentColor" fillOpacity=".25"/></svg>
                <b>A peça do mosaico</b><span>Cada cena, personagem e rolagem é uma peça. A história que o grupo conta é o desenho que elas formam.</span>
              </div>
              <div>
                <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" aria-hidden="true"><path d="M16 3l11 6v14l-11 6-11-6V9z"/><path d="M16 3v26M5 9l22 14M27 9L5 23" opacity=".5"/></svg>
                <b>O dado</b><span>Os romanos jogavam com tesserae. O acaso continua sendo o tempero de toda boa aventura.</span>
              </div>
              <div>
                <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" aria-hidden="true"><circle cx="11" cy="16" r="6"/><path d="M17 16h12M25 16v5M21 16v3"/></svg>
                <b>A ficha de entrada</b><span>A tessera também era a senha que abria portas. Aqui, o código de convite faz esse papel.</span>
              </div>
            </div>
          </div>
        </section>

        <div className="tp-band slate">
        <section className="tp-features" aria-label="Recursos" id="recursos">
          <div className="tp-section-head tp-reveal">
            <span className="tp-eyebrow"><i /> Tudo na mesa</span>
            <h2>Menos preparo, mais <em>aventura</em>.</h2>
          </div>
          <div className="tp-feature-grid">
            {FEATURES.map((f, i) => (
              <article
                key={f.title}
                className="tp-feature tp-reveal"
                style={{ '--i': i } as React.CSSProperties}
                onPointerMove={(e) => {
                  const r = e.currentTarget.getBoundingClientRect();
                  e.currentTarget.style.setProperty('--px', `${e.clientX - r.left}px`);
                  e.currentTarget.style.setProperty('--py', `${e.clientY - r.top}px`);
                }}
              >
                <div className="art">{f.art}</div>
                <h3>{f.title}</h3>
                <p>{f.text}</p>
              </article>
            ))}
          </div>
        </section>
        </div>

        <div className="tp-band paper">
        <section className="tp-sec" aria-label="Como funciona" id="como-funciona">
          <div className="tp-section-head tp-reveal">
            <span className="tp-eyebrow"><i /> Como funciona</span>
            <h2>Da ideia à mesa em <em>três passos</em>.</h2>
          </div>
          <ol className="tp-steps">
            {STEPS.map((st, i) => (
              <li key={st.n} className="tp-step tp-reveal" style={{ '--i': i } as React.CSSProperties}>
                <span className="n">{st.n}</span>
                <h3>{st.title}</h3>
                <p>{st.text}</p>
              </li>
            ))}
          </ol>
        </section>
        </div>

        <section className="tp-sec" aria-label="No que acreditamos">
          <div className="tp-manifesto tp-reveal">
            <div className="copy">
              <span className="tp-eyebrow"><i /> Feito por quem joga</span>
              <h2>Uma mesa justa com o Mestre e <em>aberta para todos</em>.</h2>
              <p>O Tessera nasceu para tirar o atrito da mesa virtual: menos configuração, mais história. É código aberto e continua em evolução.</p>
              <button type="button" className="tp-btn ghost" onClick={() => onOpenPage('sobre')}>Conhecer o projeto <span className="arr">→</span></button>
            </div>
            <ul className="principles">
              {PRINCIPLES.map((p) => (<li key={p.title}><b>{p.title}</b><span>{p.text}</span></li>))}
            </ul>
          </div>
          <div className="tp-radar tp-reveal">
            <span className="lbl">No radar</span>
            {RADAR.map((r) => (<span key={r} className="pill">{r}</span>))}
            <small>Ideias em estudo, sem data nem promessa.</small>
          </div>
        </section>

        <section className="tp-luck-section tp-reveal" aria-label="Teste a sua sorte">
          <span className="tp-eyebrow"><i /> Teste a sorte</span>
          <LuckyDie />
        </section>

        <section className="tp-demo-section tp-sec" aria-label="Demonstração" id="demonstracao">
          <div className="tp-section-head tp-reveal">
            <span className="tp-eyebrow"><i /> Demonstração</span>
            <h2>Veja a mesa <em>funcionando</em>.</h2>
            <p className="tp-about-lede">Uma sessão acontecendo sozinha: peões que se movem, distâncias medidas, névoa que se abre, áreas de efeito, dados e conversa. É só assistir.</p>
          </div>
          <div className="tp-demo-embed tp-reveal">
            <DemoShow />
          </div>
          <div className="tp-demo-foot tp-reveal">
            <span>Movimentação na grade</span><span>Régua de distância</span><span>Neblina de guerra</span><span>Áreas de efeito</span><span>Rolagens de dados</span><span>Temas por campanha</span>
          </div>
        </section>

        <div className="tp-band paper">
        <section className="tp-sec tp-faq-sec" aria-label="Perguntas frequentes" id="faq">
          <div className="tp-section-head tp-reveal">
            <span className="tp-eyebrow"><i /> Perguntas frequentes</span>
            <h2>O que as pessoas <em>perguntam</em>.</h2>
          </div>
          <div className="tp-faq tp-reveal">
            {FAQ.map((f) => (
              <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>
            ))}
            <p className="more">Dúvidas sobre dados e conta? Leia a <a href="/privacidade" onClick={(e) => { e.preventDefault(); onOpenPage('privacidade'); }}>política de privacidade</a>.</p>
          </div>
        </section>
        </div>

        {!isAuthenticated && (
          <section className="tp-closing tp-reveal">
            <div className="panel">
              <span className="gem g1" /><span className="gem g2" /><span className="gem g3" />
              <h2>Pronto para a <em>primeira sessão</em>?</h2>
              <p>Crie sua conta, monte o tabuleiro e chame os jogadores com um código de convite.</p>
              <div className="tp-cta">
                <button type="button" className="tp-btn primary lg" onClick={onGoSignUp}>
                  Criar conta <span className="arr">→</span>
                </button>
                <button type="button" className="tp-btn ghost lg" onClick={onGoSignIn}>Já tenho conta</button>
              </div>
            </div>
          </section>
        )}
      </main>

      <SiteFooter onOpenDemo={() => goTo('demonstracao')} onOpenPage={onOpenPage} />
    </div>
  );
};
