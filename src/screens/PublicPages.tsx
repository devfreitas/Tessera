import React from 'react';
import { FeedbackForm, type Viewer } from '../components/site/FeedbackForm';
import type { PageId } from '../content/siteConfig';
import { About, ContributeText, PAGE_HEADINGS, Privacy, Terms } from '../content/publicPages';
import { SiteFoot, SiteNav, type SectionId } from '../components/site/SiteChrome';

interface ShellProps {
  current?: PageId;
  title: string;
  lead?: string;
  children: React.ReactNode;
  isAuthenticated: boolean;
  onGoSignIn: () => void;
  onGoSignUp: () => void;
  onGoDashboard: () => void;
  onOpenPage: (id: PageId) => void;
  onOpenSection: (id: SectionId) => void;
  onLanding: () => void;
}

/** moldura das páginas públicas: a mesma barra e o mesmo rodapé da página inicial */
const PageShell: React.FC<ShellProps> = (p) => (
  <div className="tl-page tl-docpage">
    <a className="tl-skip" href="#conteudo">
      Pular para o conteúdo
    </a>
    <SiteNav
      solid
      current={p.current}
      isAuthenticated={p.isAuthenticated}
      onBrand={p.onLanding}
      onSection={p.onOpenSection}
      onOpenPage={p.onOpenPage}
      onSignIn={p.onGoSignIn}
      onSignUp={p.onGoSignUp}
      onDashboard={p.onGoDashboard}
    />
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

const Contribute: React.FC<{ viewer?: Viewer | null }> = ({ viewer }) => (
  <div className="tl-prose">
    <FeedbackForm viewer={viewer} />
    <ContributeText />
  </div>
);

const BODY: Record<PageId, React.FC<{ viewer?: Viewer | null }>> = {
  sobre: About,
  contribuir: Contribute,
  privacidade: Privacy,
  termos: Terms,
};

export interface PublicPageProps {
  page: PageId;
  isAuthenticated: boolean;
  viewer?: Viewer | null;
  onGoSignIn: () => void;
  onGoSignUp: () => void;
  onGoDashboard: () => void;
  onOpenPage: (id: PageId) => void;
  onOpenSection: (id: SectionId) => void;
  onLanding: () => void;
}

export const PublicPage: React.FC<PublicPageProps> = ({ page, viewer, ...rest }) => {
  const heading = PAGE_HEADINGS[page];
  const Body = BODY[page];
  return (
    <PageShell {...rest} current={page} title={heading.title} lead={heading.lead}>
      <Body viewer={viewer} />
    </PageShell>
  );
};
