import React, { useEffect, useRef, useState } from 'react';
import { PageId } from '../siteConfig';
import { ArrowRightIcon, SpeakerHighIcon, SpeakerSlashIcon } from './PhosphorIcons';
import { TesseraLogo } from './TesseraLogo';

interface ScrollRevealProps {
  children: React.ReactNode;
  className?: string;
  delayMs?: number;
}

export const ScrollReveal: React.FC<ScrollRevealProps> = ({
  children,
  className = '',
  delayMs = 0,
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!('IntersectionObserver' in window)) {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delayMs}ms` }}
      className={`transition-[transform,opacity] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-opacity motion-reduce:translate-y-0 ${
        visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'
      } ${className}`}
    >
      {children}
    </div>
  );
};

interface TaglineRevealProps {
  lines: string[];
}

export const TaglineReveal: React.FC<TaglineRevealProps> = ({ lines }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const wordRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const [activeCount, setActiveCount] = useState(0);

  const allWords = lines.flatMap((line, lineIdx) =>
    line.split(' ').map((word, wordIdx, arr) => ({
      word,
      isLastInLine: wordIdx === arr.length - 1,
      lineIdx,
    })),
  );

  useEffect(() => {
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setActiveCount(allWords.length);
      return;
    }

    let rafId = 0;

    const updateWords = () => {
      rafId = 0;
      const triggerY = window.innerHeight * 0.72;
      let count = 0;
      for (let i = 0; i < wordRefs.current.length; i += 1) {
        const el = wordRefs.current[i];
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= triggerY) {
          count = i + 1;
        }
      }
      setActiveCount((prev) => (count > prev ? count : prev));
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateWords);
      }
    };

    updateWords();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [allWords.length]);

  let globalIndex = 0;

  return (
    <div ref={containerRef} className="max-w-[740px] mx-auto text-center">
      <p className="ts-serif text-4xl sm:text-5xl md:text-6xl font-medium tracking-tight leading-tight text-[#F7F2E9] [text-wrap:balance]">
        {lines.map((line, lineIdx) => {
          const words = line.split(' ');
          return (
            <React.Fragment key={lineIdx}>
              {words.map((word, wordIdx) => {
                const currentIndex = globalIndex;
                globalIndex += 1;
                const isActive = currentIndex < activeCount;
                return (
                  <React.Fragment key={`${lineIdx}-${wordIdx}`}>
                    <span
                      ref={(el) => {
                        wordRefs.current[currentIndex] = el;
                      }}
                      className={`inline-block transition-opacity duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                        isActive ? 'opacity-100' : 'opacity-25'
                      }`}
                    >
                      {word}
                    </span>
                    {wordIdx < words.length - 1 ? ' ' : ''}
                  </React.Fragment>
                );
              })}
              {lineIdx < lines.length - 1 && <br />}
            </React.Fragment>
          );
        })}
      </p>
    </div>
  );
};

interface FloatingNavProps {
  isAuthenticated: boolean;
  audioOn: boolean;
  onToggleAudio: () => void;
  onOpenPage: (id: PageId) => void;
  onGoSignIn: () => void;
  onGoSignUp: () => void;
  onGoDashboard: () => void;
  withClick: (fn: () => void) => () => void;
}

const NAV_LINKS = [
  { href: '#recursos', label: 'Recursos' },
  { href: '#como-funciona', label: 'Como funciona' },
  { href: '#duvidas', label: 'Dúvidas' },
];

export const FloatingNav: React.FC<FloatingNavProps> = ({
  isAuthenticated,
  audioOn,
  onToggleAudio,
  onOpenPage,
  onGoSignIn,
  onGoSignUp,
  onGoDashboard,
  withClick,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  const closeAndRun = (fn: () => void) => () => {
    setMenuOpen(false);
    withClick(fn)();
  };

  return (
    <>
      <header className="fixed top-4 left-0 right-0 z-50 px-4 pointer-events-none">
        <nav
          aria-label="Navegação principal"
          className="pointer-events-auto mx-auto w-fit max-w-full flex items-center gap-3 sm:gap-6 px-4 py-2 rounded-full bg-[#17181D]/80 backdrop-blur-md border border-[rgba(197,163,106,0.28)] shadow-[0_12px_36px_-12px_rgba(0,0,0,0.75)]"
        >
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              setMenuOpen(false);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            aria-label="Tessera, voltar ao topo"
            className="flex items-center shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4B47D]"
          >
            <TesseraLogo size="sm" />
          </a>

          <div className="hidden md:flex items-center gap-6">
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="text-sm font-medium text-[#99969A] hover:text-[#F0ECE5] transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] rounded-md px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4B47D]"
              >
                {item.label}
              </a>
            ))}
            <button
              type="button"
              onClick={withClick(() => onOpenPage('demo'))}
              className="text-sm font-medium text-[#C5A36A] hover:text-[#D4B47D] transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] rounded-md px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4B47D]"
            >
              Demo
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleAudio}
              aria-pressed={audioOn}
              aria-label={audioOn ? 'Desativar som tátil' : 'Ativar som tátil'}
              title={audioOn ? 'Som tátil ativo' : 'Ativar som tátil'}
              className="tp-sound-btn"
            >
              {audioOn ? <SpeakerHighIcon size={15} /> : <SpeakerSlashIcon size={15} />}
              <span className="hide-sm">{audioOn ? 'Som' : 'Mudo'}</span>
            </button>

            {isAuthenticated ? (
              <button
                type="button"
                onClick={withClick(onGoDashboard)}
                className="tp-btn primary sm"
              >
                <span>Minhas crônicas</span>
                <span className="arr">→</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={withClick(onGoSignIn)}
                  className="tp-btn ghost sm hide-sm"
                >
                  Entrar
                </button>
                <button
                  type="button"
                  onClick={withClick(onGoSignUp)}
                  className="tp-btn primary sm"
                >
                  <span>Abrir mesa</span>
                  <span className="arr">→</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-expanded={menuOpen}
              aria-controls="mobile-nav-panel"
              aria-label={menuOpen ? 'Fechar menu' : 'Abrir menu'}
              className="md:hidden inline-flex items-center justify-center w-8 h-8 rounded-full bg-[#272727] text-[#F5F5F5] hover:bg-[#313131] active:scale-[0.98] transition-[background-color,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5F5F5]"
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <line
                  x1="2"
                  y1="5"
                  x2="14"
                  y2="5"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  className={`origin-center transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    menuOpen ? 'translate-y-[3px] rotate-45' : ''
                  }`}
                />
                <line
                  x1="2"
                  y1="11"
                  x2="14"
                  y2="11"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  className={`origin-center transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    menuOpen ? '-translate-y-[3px] -rotate-45' : ''
                  }`}
                />
              </svg>
            </button>
          </div>
        </nav>
      </header>

      {/* Painel móvel em altura total */}
      <div
        id="mobile-nav-panel"
        aria-hidden={!menuOpen}
        className={`fixed inset-0 z-40 h-[100dvh] bg-[#181818]/95 backdrop-blur-xl md:hidden flex flex-col justify-between p-6 pt-24 transition-opacity duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          menuOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      >
        <div className="flex flex-col gap-4">
          {NAV_LINKS.map((item, idx) => (
            <a
              key={item.href}
              href={item.href}
              onClick={() => setMenuOpen(false)}
              style={{ transitionDelay: menuOpen ? `${Math.min(idx * 60, 360)}ms` : '0ms' }}
              className={`text-2xl font-semibold text-[#F5F5F5] py-2 transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:translate-y-0 ${
                menuOpen ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'
              }`}
            >
              {item.label}
            </a>
          ))}
          <button
            type="button"
            onClick={closeAndRun(() => onOpenPage('demo'))}
            style={{ transitionDelay: menuOpen ? '180ms' : '0ms' }}
            className={`text-left text-2xl font-semibold text-[#F5F5F5] py-2 transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:translate-y-0 ${
              menuOpen ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'
            }`}
          >
            Testar a demo
          </button>
          <button
            type="button"
            onClick={closeAndRun(() => onOpenPage('sobre'))}
            style={{ transitionDelay: menuOpen ? '240ms' : '0ms' }}
            className={`text-left text-2xl font-semibold text-[#B5B5B5] py-2 transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:translate-y-0 ${
              menuOpen ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'
            }`}
          >
            Sobre o projeto
          </button>
        </div>

        <div
          style={{ transitionDelay: menuOpen ? '300ms' : '0ms' }}
          className={`flex flex-col gap-3 transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:translate-y-0 ${
            menuOpen ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'
          }`}
        >
          {isAuthenticated ? (
            <button
              type="button"
              onClick={closeAndRun(onGoDashboard)}
              className="w-full inline-flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-[#C5A36A] text-[#131209] text-base font-semibold active:scale-[0.98]"
            >
              <span>Abrir minhas crônicas</span>
              <ArrowRightIcon size={18} />
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={closeAndRun(onGoSignUp)}
                className="w-full inline-flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-[#C5A36A] text-[#131209] text-base font-semibold active:scale-[0.98]"
              >
                <span>Abrir primeira crônica</span>
                <ArrowRightIcon size={18} />
              </button>
              <button
                type="button"
                onClick={closeAndRun(onGoSignIn)}
                className="w-full inline-flex items-center justify-center py-2 px-3 rounded-lg bg-[#272727] text-[#F0ECE5] text-base font-semibold border border-[#313131] active:scale-[0.98]"
              >
                Já tenho conta
              </button>
            </>
          )}
        </div>
      </div>
    </>
  );
};
