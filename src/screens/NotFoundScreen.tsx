import React from 'react';
import type { PageId } from '../content/siteConfig';
import { ArrowLeft, Compass } from 'lucide';
import { Icon } from '../components/common/Icon';
import { SiteFoot, type SectionId } from '../components/site/SiteChrome';
import { TesseraLogo } from '../components/common/TesseraLogo';

interface NotFoundScreenProps {
  isAuthenticated: boolean;
  onGoLanding: () => void;
  onGoDashboard: () => void;
  onOpenPage: (id: PageId) => void;
  onOpenSection: (id: SectionId) => void;
}

/** Página 404 própria do Tessera com navegação clara de retorno. */
export const NotFoundScreen: React.FC<NotFoundScreenProps> = ({
  isAuthenticated,
  onGoLanding,
  onGoDashboard,
  onOpenPage,
  onOpenSection,
}) => (
  <div className="tp-landing min-h-screen bg-[#181818] text-[#F0ECE5] font-sans antialiased flex flex-col">
    <a className="tp-skip-link" href="#conteudo-principal">
      Pular para o conteúdo
    </a>

    <header className="w-full max-w-6xl mx-auto px-4 sm:px-6 py-6 flex items-center justify-between gap-4">
      <a
        href="/"
        onClick={(e) => {
          e.preventDefault();
          onGoLanding();
        }}
        aria-label="Tessera, voltar ao início"
        className="rounded-sm p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A36A]"
      >
        <TesseraLogo size="sm" />
      </a>
    </header>

    <main id="conteudo-principal" className="flex-1 flex items-center justify-center px-4 sm:px-6 py-16">
      <section
        aria-labelledby="not-found-title"
        className="w-full max-w-xl rounded-sm p-8 sm:p-12 bg-[#1F1F1F] border border-[#313131] text-center flex flex-col items-center gap-6"
      >
        <div className="w-12 h-12 rounded-sm bg-[#272727] border border-[#313131] text-[#C5A36A] flex items-center justify-center">
          <Icon node={Compass} size="24" />
        </div>

        <span className="font-mono text-xs font-semibold uppercase tracking-widest px-3 py-1 rounded-sm bg-[#272727] border border-[#313131] text-[#C5A36A]">
          Erro 404
        </span>

        <h1
          id="not-found-title"
          className="text-3xl sm:text-4xl font-bold tracking-tight text-[#F0ECE5] [text-wrap:balance]"
        >
          Esta rota não aparece no mapa
        </h1>

        <p className="text-base text-[#9B9B9B] max-w-md [text-wrap:pretty]">
          O endereço que você abriu não existe ou foi movido. Volte para a página inicial para abrir uma mesa ou entrar
          em uma campanha.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onGoLanding}
            className="inline-flex items-center justify-center gap-2 py-2 px-3 rounded-sm bg-[#C5A36A] border border-[#C5A36A] text-[#131209] text-base font-semibold hover:bg-[#D4B47D] active:scale-[0.98] transition-[background-color,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A36A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#1F1F1F]"
          >
            <Icon node={ArrowLeft} size="18" />
            <span>Voltar ao início</span>
          </button>

          {isAuthenticated && (
            <button
              type="button"
              onClick={onGoDashboard}
              className="inline-flex items-center justify-center py-2 px-3 rounded-sm bg-[#272727] border border-[#313131] text-[#F0ECE5] text-base font-semibold hover:border-[#C5A36A] active:scale-[0.98] transition-[border-color,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A36A]"
            >
              Minhas campanhas
            </button>
          )}
        </div>
      </section>
    </main>

    <SiteFoot onBrand={onGoLanding} onOpenPage={onOpenPage} onSection={onOpenSection} />
  </div>
);
