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

const Icon: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);

const FEATURES = [
  {
    title: 'Tabuleiro ao vivo',
    text: 'Mova peões, meça distâncias e marque áreas. Todos na mesa veem na hora.',
    icon: <Icon><path d="M3 3h18v18H3z" /><path d="M3 9h18M3 15h18M9 3v18M15 3v18" /></Icon>,
  },
  {
    title: 'Neblina de guerra',
    text: 'Revele o mapa aos poucos e esconda o que os jogadores ainda não devem ver.',
    icon: <Icon><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z" /><circle cx="12" cy="12" r="3" /></Icon>,
  },
  {
    title: 'Dados e segredos',
    text: 'Role à vista de todos ou em segredo, e revele o resultado quando fizer sentido.',
    icon: <Icon><path d="M12 2l9 5v10l-9 5-9-5V7z" /><path d="M12 2v20M3 7l9 5 9-5" /></Icon>,
  },
];

/** marca o elemento com `.in` quando ele entra na tela, para a animação de surgimento */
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
          <div ref={tiltRef} className="tp-tilt tp-rise" style={{ '--i': 4 } as React.CSSProperties}>
            <BoardPreview />
          </div>
        </section>

        <section className="tp-features" aria-label="Recursos">
          {FEATURES.map((f, i) => (
            <article key={f.title} className="tp-feature tp-reveal" style={{ '--i': i } as React.CSSProperties}>
              <div className="ic">{f.icon}</div>
              <h3>{f.title}</h3>
              <p>{f.text}</p>
            </article>
          ))}
        </section>

        <section className="tp-luck-section tp-reveal" aria-label="Teste a sua sorte">
          <span className="tp-eyebrow"><i /> Teste a sorte</span>
          <LuckyDie />
        </section>

        {!isAuthenticated && (
          <section className="tp-closing tp-reveal">
            <h2>Pronto para a primeira sessão?</h2>
            <p>Crie sua conta e chame os jogadores com um código de convite.</p>
            <button type="button" className="tp-btn primary lg" onClick={onGoSignUp}>
              Criar conta <span className="arr">→</span>
            </button>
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
