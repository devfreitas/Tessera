/** Barra e rodapé únicos das páginas abertas (início, Sobre, Contribuir, Privacidade, Termos e 404). */
import React, { useEffect, useState } from 'react';
import { Menu, X } from 'lucide';
import { Icon } from '../common/Icon';
import { Brand } from '../common/AppNav';
import { SITE, type PageId, pagePath } from '../../content/siteConfig';

/** seções da página inicial que aparecem na barra */
export type SectionId = 'recursos' | 'demonstracao' | 'mundos' | 'como-funciona' | 'perguntas';

type Item = { page: PageId; label: string } | { section: SectionId; label: string };

const NAV: Item[] = [
  { page: 'sobre', label: 'Sobre' },
  { section: 'recursos', label: 'Recursos' },
  { section: 'demonstracao', label: 'Demonstração' },
  { section: 'mundos', label: 'Temas' },
  { section: 'como-funciona', label: 'Como funciona' },
  { section: 'perguntas', label: 'Perguntas' },
  { page: 'contribuir', label: 'Contribuir' },
];

interface LinkProps {
  current?: PageId;
  onOpenPage: (id: PageId) => void;
  onSection: (id: SectionId) => void;
  after?: () => void;
}

const PageLink: React.FC<{ id: PageId; label: string } & Pick<LinkProps, 'current' | 'onOpenPage' | 'after'>> = ({
  id,
  label,
  current,
  onOpenPage,
  after,
}) => (
  <a
    href={pagePath(id)}
    aria-current={current === id ? 'page' : undefined}
    onClick={(e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      after?.();
      onOpenPage(id);
    }}
  >
    {label}
  </a>
);

const renderItem = (item: Item, p: LinkProps) =>
  'page' in item ? (
    <PageLink
      key={item.page}
      id={item.page}
      label={item.label}
      current={p.current}
      onOpenPage={p.onOpenPage}
      after={p.after}
    />
  ) : (
    <button
      key={item.section}
      type="button"
      onClick={() => {
        p.after?.();
        p.onSection(item.section);
      }}
    >
      {item.label}
    </button>
  );

interface SiteNavProps extends Omit<LinkProps, 'after'> {
  isAuthenticated: boolean;
  /** fundo opaco (fora do topo da página inicial) */
  solid: boolean;
  onBrand: () => void;
  onSignIn: () => void;
  onSignUp: () => void;
  onDashboard: () => void;
}

export const SiteNav: React.FC<SiteNavProps> = (p) => {
  const [menu, setMenu] = useState(false);
  useEffect(() => {
    if (!menu) return;
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenu(false);
    };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [menu]);
  const links = NAV.map((item) => renderItem(item, { ...p, after: () => setMenu(false) }));

  return (
    <header className={`tl-top${p.solid || menu ? ' solid' : ''}`}>
      <div className="tl-wrap tl-top-in">
        <Brand onClick={p.onBrand} label="Tessera, início" />
        <nav className="tl-nav" aria-label="Principal">
          {links}
        </nav>
        <div className="tl-auth">
          {p.isAuthenticated ? (
            <button type="button" className="tl-btn fill sm" onClick={p.onDashboard}>
              Minhas campanhas
            </button>
          ) : (
            <>
              <button type="button" className="tl-btn quiet sm" onClick={p.onSignIn}>
                Entrar
              </button>
              <button type="button" className="tl-btn fill sm" onClick={p.onSignUp}>
                Criar conta
              </button>
            </>
          )}
          <button
            type="button"
            className="tl-burger"
            aria-label={menu ? 'Fechar menu' : 'Abrir menu'}
            aria-expanded={menu}
            onClick={() => setMenu((v) => !v)}
          >
            <Icon node={menu ? X : Menu} size="22" />
          </button>
        </div>
      </div>
      {menu && (
        <nav className="tl-drawer" aria-label="Menu">
          {links}
          {!p.isAuthenticated && (
            <button type="button" className="tl-only-sm" onClick={p.onSignIn}>
              Entrar
            </button>
          )}
        </nav>
      )}
    </header>
  );
};

interface SiteFootProps {
  onBrand: () => void;
  onOpenPage: (id: PageId) => void;
  onSection: (id: SectionId) => void;
}

export const SiteFoot: React.FC<SiteFootProps> = ({ onBrand, onOpenPage, onSection }) => (
  <footer className="tl-foot">
    <div className="tl-wrap">
      <div>
        <Brand onClick={onBrand} label="Tessera, início" />
        <p>Mesa virtual de RPG em tempo real. Código aberto, licença MIT.</p>
      </div>
      <nav aria-label="Rodapé">
        <button type="button" onClick={() => onSection('demonstracao')}>
          Demonstração
        </button>
        <PageLink id="sobre" label="Sobre" onOpenPage={onOpenPage} />
        <PageLink id="contribuir" label="Contribuir" onOpenPage={onOpenPage} />
        <PageLink id="privacidade" label="Privacidade" onOpenPage={onOpenPage} />
        <PageLink id="termos" label="Termos de uso" onOpenPage={onOpenPage} />
        {SITE.repoUrl && (
          <a href={SITE.repoUrl} target="_blank" rel="noopener noreferrer">
            GitHub
          </a>
        )}
      </nav>
    </div>
  </footer>
);
