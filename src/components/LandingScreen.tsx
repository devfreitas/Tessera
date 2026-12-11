import React, { useEffect, useRef } from 'react';
import { BoardPreview } from './BoardPreview';
import { FogBackground } from './FogBackground';
import { LuckyDie } from './LuckyDie';
import { TesseraLogo } from './TesseraLogo';
import './portal.css';

interface LandingScreenProps {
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

export const LandingScreen: React.FC<LandingScreenProps> = ({ isAuthenticated, userName, onGoSignIn, onGoSignUp, onGoDashboard }) => {
  const pageRef = useRevealOnScroll<HTMLDivElement>();
  const tiltRef = useTilt<HTMLDivElement>();
  const firstName = userName?.split(/\s+/)[0];

  return (
    <div ref={pageRef} className="tessera-portal tp-root">
      <FogBackground />

      <header className="tp-nav">
        <a href="/" onClick={e => { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }); }} aria-label="Tessera — início">
          <TesseraLogo size="sm" />
        </a>
        <div className="actions">
          {isAuthenticated ? (
            <button type="button" className="tp-btn primary sm" onClick={onGoDashboard}>
              Minhas campanhas <span className="arr">→</span>
            </button>
          ) : (
            <>
              <button type="button" className="tp-btn ghost sm" onClick={onGoSignIn}>Entrar</button>
              <button type="button" className="tp-btn primary sm hide-sm" onClick={onGoSignUp}>Criar conta</button>
            </>
          )}
        </div>
      </header>

      <main>
        <section className="tp-hero">
          <div className="tp-hero-copy">
            <span className="tp-eyebrow tp-rise" style={{ '--i': 0 } as React.CSSProperties}>
              <i /> {isAuthenticated && firstName ? `Olá, ${firstName}` : 'Mesa virtual de RPG'}
            </span>
            <h1 className="tp-title tp-rise" style={{ '--i': 1 } as React.CSSProperties}>
              Sua mesa de RPG, <em>em tempo real</em>.
            </h1>
            <p className="tp-sub tp-rise" style={{ '--i': 2 } as React.CSSProperties}>
              Tabuleiro compartilhado, neblina de guerra e dados, direto no navegador. Para Mestres e jogadores.
            </p>
            <div className="tp-cta tp-rise" style={{ '--i': 3 } as React.CSSProperties}>
              {isAuthenticated ? (
                <button type="button" className="tp-btn primary lg" onClick={onGoDashboard}>
                  Ir para minhas campanhas <span className="arr">→</span>
                </button>
              ) : (
                <>
                  <button type="button" className="tp-btn primary lg" onClick={onGoSignUp}>
                    Começar agora <span className="arr">→</span>
                  </button>
                  <button type="button" className="tp-btn ghost lg" onClick={onGoSignIn}>Entrar</button>
                </>
              )}
            </div>
            <ul className="tp-points tp-rise" style={{ '--i': 4 } as React.CSSProperties}>
              <li>Sem instalar nada</li>
              <li>Convite por código</li>
              <li>Código aberto</li>
            </ul>
          </div>

          <div ref={tiltRef} className="tp-tilt tp-hero-visual tp-rise" style={{ '--i': 3 } as React.CSSProperties}>
            <div className="tp-visual-inner">
              <BoardPreview />
              <span className="tp-chip c-online"><i /> 3 na mesa</span>
              <span className="tp-chip c-fog">Mestre abriu a névoa</span>
              <span className="tp-chip c-crit">d20 · <b>20</b> crítico!</span>
            </div>
          </div>
        </section>

        <section className="tp-features" aria-label="Recursos">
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

        <section className="tp-luck-section tp-reveal" aria-label="Teste a sua sorte">
          <span className="tp-eyebrow"><i /> Teste a sorte</span>
          <LuckyDie />
        </section>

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

      <footer className="tp-footer">
        <TesseraLogo size="sm" />
        <span>Código aberto · Licença MIT</span>
      </footer>
    </div>
  );
};
