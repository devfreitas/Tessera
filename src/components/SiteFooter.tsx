import React from 'react';
import { SITE, type PageId, pagePath } from '../siteConfig';
import { TesseraLogo } from './TesseraLogo';

interface Props { onOpenPage: (id: PageId) => void; onOpenDemo: () => void }

const link = (id: PageId, label: string, open: Props['onOpenPage']) => (
  <a href={pagePath(id)} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); open(id); }}>{label}</a>
);

/** rodapé compartilhado pela landing e pelas páginas públicas */
export const SiteFooter: React.FC<Props> = ({ onOpenPage, onOpenDemo }) => (
  <footer className="tp-sitefoot">
    <div className="brand">
      <TesseraLogo size="sm" />
      <p>Mesa virtual de RPG em tempo real. Código aberto, licença MIT.</p>
    </div>
    <nav aria-label="Produto"><h4>Produto</h4><a href="/#demonstracao" onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); onOpenDemo(); }}>Demonstração</a>{link('sobre', 'Sobre', onOpenPage)}</nav>
    <nav aria-label="Projeto"><h4>Projeto</h4>{link('contribuir', 'Como contribuir', onOpenPage)}
      {SITE.repoUrl && <a href={SITE.repoUrl} target="_blank" rel="noopener noreferrer">Código no GitHub</a>}</nav>
    <nav aria-label="Legal"><h4>Legal</h4>{link('privacidade', 'Política de privacidade', onOpenPage)}{link('termos', 'Termos de uso', onOpenPage)}</nav>
  </footer>
);
