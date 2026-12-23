import React from 'react';
import { SITE, type PageId, pagePath } from '../siteConfig';
import { TesseraLogo } from './TesseraLogo';

interface Props {
  onOpenPage: (id: PageId) => void;
  onOpenDemo: () => void;
  variant?: 'landing' | 'portal';
}

const link = (id: PageId, label: string, open: Props['onOpenPage'], className?: string) => (
  <a
    href={pagePath(id)}
    className={className}
    onClick={(e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      open(id);
    }}
  >
    {label}
  </a>
);

/** rodapé compartilhado pela landing e pelas páginas públicas */
export const SiteFooter: React.FC<Props> = ({ onOpenPage, onOpenDemo, variant = 'portal' }) => {
  if (variant === 'landing') {
    const linkClass =
      'text-sm text-[#A8A39B] hover:text-[#F0ECE5] transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] rounded-sm px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A36A]';

    return (
      <footer className="bg-[#131209] border-t border-[#313131]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          <div className="space-y-3">
            <TesseraLogo size="sm" />
            <p className="text-sm text-[#9B9B9B] max-w-xs [text-wrap:pretty]">
              Mesa virtual de RPG em tempo real. Código aberto sob licença MIT, sem rastreadores e sem assinatura.
            </p>
          </div>
          <nav aria-label="Produto" className="flex flex-col items-start gap-2">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#C5A36A] mb-1">Produto</h4>
            <a
              href="/#demonstracao"
              className={linkClass}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey) return;
                e.preventDefault();
                onOpenDemo();
              }}
            >
              Demonstração
            </a>
            {link('sobre', 'Sobre', onOpenPage, linkClass)}
          </nav>
          <nav aria-label="Projeto" className="flex flex-col items-start gap-2">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#C5A36A] mb-1">Projeto</h4>
            {link('contribuir', 'Como contribuir', onOpenPage, linkClass)}
            {SITE.repoUrl && (
              <a
                href={SITE.repoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={linkClass}
              >
                Código no GitHub
              </a>
            )}
          </nav>
          <nav aria-label="Legal" className="flex flex-col items-start gap-2">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#C5A36A] mb-1">Legal</h4>
            {link('privacidade', 'Política de privacidade', onOpenPage, linkClass)}
            {link('termos', 'Termos de uso', onOpenPage, linkClass)}
          </nav>
        </div>
      </footer>
    );
  }

  return (
    <footer className="tp-sitefoot">
      <div className="brand">
        <TesseraLogo size="sm" />
        <p>Mesa virtual de RPG em tempo real. Código aberto, licença MIT.</p>
      </div>
      <nav aria-label="Produto">
        <h4>Produto</h4>
        <a
          href="/#demonstracao"
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey) return;
            e.preventDefault();
            onOpenDemo();
          }}
        >
          Demonstração
        </a>
        {link('sobre', 'Sobre', onOpenPage)}
      </nav>
      <nav aria-label="Projeto">
        <h4>Projeto</h4>
        {link('contribuir', 'Como contribuir', onOpenPage)}
        {SITE.repoUrl && (
          <a href={SITE.repoUrl} target="_blank" rel="noopener noreferrer">
            Código no GitHub
          </a>
        )}
      </nav>
      <nav aria-label="Legal">
        <h4>Legal</h4>
        {link('privacidade', 'Política de privacidade', onOpenPage)}
        {link('termos', 'Termos de uso', onOpenPage)}
      </nav>
    </footer>
  );
};
