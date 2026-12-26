import React, { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide';
import { Icon } from '../components/common/Icon';
import { SiteFoot, SiteNav } from '../components/site/SiteChrome';
import { DemoShow } from '../components/site/DemoShow';
import { LuckyDie } from '../components/site/LuckyDie';
import { ThemeCrest } from '../components/campaign/CardOrnament';
import { themeStyle } from '../components/campaign/themeStyle';
import { THEMES } from '../shared/themes';
import { SITE, type PageId } from '../content/siteConfig';
import { ABOUT, CLOSING, FEATURES, HERO, PRINCIPLES, PROJECT, QUOTE, RADAR, SECTIONS, STEPS } from '../content/landing';
import { FAQ } from '../content/faq';

interface LandingScreenProps {
  onOpenPage: (id: PageId) => void;
  isAuthenticated: boolean;
  userName?: string;
  onGoSignIn: () => void;
  onGoSignUp: () => void;
  onGoDashboard: () => void;
}

export const LandingScreen: React.FC<LandingScreenProps> = ({
  isAuthenticated,
  userName,
  onGoSignIn,
  onGoSignUp,
  onGoDashboard,
  onOpenPage,
}) => {
  const [solid, setSolid] = useState(false);
  const [world, setWorld] = useState('medieval');
  const firstName = userName;
  const current = THEMES.find((t) => t.id === world) ?? THEMES[0];
  const closing = isAuthenticated ? CLOSING.member : CLOSING.guest;

  useEffect(() => {
    const onScroll = () => setSolid(window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const goTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const toTop = () => window.scrollTo({ top: 0, behavior: 'smooth' });
  return (
    <div className="tl-page">
      <a className="tl-skip" href="#conteudo">
        Pular para o conteúdo
      </a>

      <SiteNav
        isAuthenticated={isAuthenticated}
        solid={solid}
        onBrand={toTop}
        onSection={goTo}
        onOpenPage={onOpenPage}
        onSignIn={onGoSignIn}
        onSignUp={onGoSignUp}
        onDashboard={onGoDashboard}
      />

      <main id="conteudo">
        <section className="tl-hero" aria-label="Apresentação">
          <img className="tl-hero-art" src="/cenas/tessera-hero.jpg" alt={HERO.imageAlt} width={1672} height={941} />
          <span className="tl-arc" aria-hidden="true" />
          <div className="tl-wrap tl-hero-copy">
            {isAuthenticated && firstName && <p className="tl-hello">{HERO.welcome(firstName)}</p>}
            <h1>{HERO.title}</h1>
            <p className="tl-motto">{HERO.motto}</p>
            <p className="tl-lede">{HERO.lede}</p>
            <div className="tl-cta">
              <button type="button" className="tl-btn fill" onClick={isAuthenticated ? onGoDashboard : onGoSignUp}>
                {isAuthenticated ? HERO.dashboardButton : HERO.startButton} <Icon node={ArrowRight} size="17" />
              </button>
              <button type="button" className="tl-under" onClick={() => goTo('o-tessera')}>
                {HERO.moreLink}
              </button>
            </div>
          </div>
          <div className="tl-wrap tl-divider" aria-hidden="true">
            <i />
            <b />
            <i />
          </div>
        </section>

        <section className="tl-sec tl-about" id="o-tessera" aria-labelledby="t-about">
          <div className="tl-wrap">
            <h2 id="t-about">{ABOUT.title}</h2>
            <div className="tl-about-copy">
              <p>{ABOUT.intro}</p>
              <p className="tl-etym">{ABOUT.etymology}</p>
            </div>
          </div>
        </section>

        <section className="tl-sec alt" id="recursos" aria-labelledby="t-feat">
          <div className="tl-wrap">
            <h2 id="t-feat">{SECTIONS.features}</h2>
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
              <h2 id="t-demo">{SECTIONS.demo.title}</h2>
              <p>{SECTIONS.demo.lead}</p>
            </div>
            <div className="tl-demo">
              <DemoShow />
            </div>
          </div>
        </section>

        <section className="tl-sec alt" id="mundos" aria-labelledby="t-worlds">
          <div className="tl-wrap">
            <div className="tl-head">
              <h2 id="t-worlds">{SECTIONS.worlds.title}</h2>
              <p>{SECTIONS.worlds.lead}</p>
            </div>
            <div className="tl-worlds" style={themeStyle(current.id)}>
              <figure className="tl-world">
                <img
                  src={`/temas/${current.id}.jpg`}
                  alt={`Cenário do tema ${current.label}`}
                  loading="lazy"
                  width={960}
                  height={720}
                />
                <figcaption>
                  <ThemeCrest theme={current.id} />
                  <b>{current.label}</b>
                  <span>{current.tagline}</span>
                </figcaption>
              </figure>
              <div className="tl-world-list" role="group" aria-label="Escolher tema">
                {THEMES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    aria-pressed={t.id === current.id}
                    onClick={() => setWorld(t.id)}
                    style={themeStyle(t.id)}
                  >
                    <img src={`/temas/${t.id}.jpg`} alt="" loading="lazy" />
                    <span>{t.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="tl-quote" aria-label="Lema">
          <p>{QUOTE}</p>
          <div className="tl-divider static" aria-hidden="true">
            <i />
            <b />
            <i />
          </div>
        </section>

        <section className="tl-sec alt" id="como-funciona" aria-labelledby="t-steps">
          <div className="tl-wrap">
            <h2 id="t-steps">{SECTIONS.steps}</h2>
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
              <h2 id="t-proj">{PROJECT.title}</h2>
              <p className="tl-radar">
                {PROJECT.radarLead} {RADAR.join(', ')}.
              </p>
              <div className="tl-cta">
                <button type="button" className="tl-btn line" onClick={() => onOpenPage('contribuir')}>
                  {PROJECT.contributeButton}
                </button>
                {SITE.repoUrl && (
                  <a className="tl-under" href={SITE.repoUrl} target="_blank" rel="noopener noreferrer">
                    {PROJECT.repoLink}
                  </a>
                )}
              </div>
            </div>
            <dl>
              {PRINCIPLES.map((p) => (
                <div key={p.title}>
                  <dt>{p.title}</dt>
                  <dd>{p.text}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className="tl-sec alt" id="perguntas" aria-labelledby="t-faq">
          <div className="tl-wrap tl-faq">
            <div className="tl-faq-side">
              <h2 id="t-faq">{SECTIONS.faq}</h2>
              <div className="tl-die">
                <LuckyDie />
              </div>
            </div>
            <div className="tl-faq-list">
              {FAQ.map((f) => (
                <details key={f.q}>
                  <summary>
                    {f.q}
                    <span aria-hidden="true" />
                  </summary>
                  <p>{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="tl-close" aria-labelledby="t-close">
          <div className="tl-wrap">
            <h2 id="t-close">{closing.title}</h2>
            <p>{closing.text}</p>
            <div className="tl-cta">
              {isAuthenticated ? (
                <button type="button" className="tl-btn fill" onClick={onGoDashboard}>
                  {CLOSING.member.primary} <Icon node={ArrowRight} size="17" />
                </button>
              ) : (
                <>
                  <button type="button" className="tl-btn fill" onClick={onGoSignUp}>
                    {CLOSING.guest.primary} <Icon node={ArrowRight} size="17" />
                  </button>
                  <button type="button" className="tl-btn line" onClick={onGoSignIn}>
                    {CLOSING.guest.secondary}
                  </button>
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
