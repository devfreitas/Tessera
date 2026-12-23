import React from 'react';

/** Ornamentos de cada tema no cartão de campanha: emblema no topo e acabamento das bordas. */

const S = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const CORNERS = ['tl', 'tr', 'bl', 'br'] as const;

const EMBLEMS: Record<string, React.ReactNode> = {
  classic: (<>
    <path d="M22 16h40M98 16h40" />
    <path d="M80 4l12 12-12 12-12-12z" />
    <path d="M80 11l5 5-5 5-5-5z" fill="currentColor" />
    <circle cx="62" cy="16" r="1.6" fill="currentColor" /><circle cx="98" cy="16" r="1.6" fill="currentColor" />
  </>),
  medieval: (<>
    <path d="M22 16h40M98 16h40" />
    <path d="M70 3h20v14c0 6-5 10-10 13-5-3-10-7-10-13z" fill="currentColor" fillOpacity=".16" />
    <path d="M80 8v17M74 14h12" />
  </>),
  western: (<>
    <path d="M22 16h40M98 16h40" strokeDasharray="3 4" />
    <path d="M80 3l3.6 9 9.8.5-7.5 6.2 2.6 9.4-8.5-5.3-8.5 5.3 2.6-9.4-7.5-6.2 9.8-.5z" fill="currentColor" fillOpacity=".2" />
  </>),
  horror: (<>
    <path d="M72 17c0-8 3.5-12 8-12s8 4 8 12c0 3-1.4 5-3.4 6v5h-9.2v-5c-2-1-3.4-3-3.4-6z" fill="currentColor" fillOpacity=".12" />
    <ellipse cx="76.5" cy="16" rx="2.4" ry="3" fill="currentColor" /><ellipse cx="83.5" cy="16" rx="2.4" ry="3" fill="currentColor" />
    <path d="M78 28v-3M82 28v-3" />
    <path d="M66 17c-7 0-9-7-17-7-5 0-8 4-5 7s7 1 6-2-5-4-9-1c-6 4-11 4-19 2" />
    <path d="M94 17c7 0 9-7 17-7 5 0 8 4 5 7s-7 1-6-2 5-4 9-1c6 4 11 4 19 2" />
  </>),
  scifi: (<>
    <path d="M30 16h30M100 16h30" />
    <path d="M36 12v8M124 12v8" strokeOpacity=".5" />
    <circle cx="70" cy="16" r="2.4" fill="currentColor" fillOpacity=".45" />
    <circle cx="80" cy="16" r="3.4" fill="currentColor" />
    <circle cx="90" cy="16" r="2.4" fill="currentColor" fillOpacity=".45" />
  </>),
  cyberpunk: (<>
    <path d="M24 16h34l8-8h28l8 8h34" />
    <path d="M70 18h20l-4 6H74z" fill="currentColor" fillOpacity=".3" />
    <path d="M40 22h10M110 22h10" strokeWidth="3" style={{ stroke: 'var(--t-acc2)' }} />
  </>),
};

export const ThemeCrest: React.FC<{ theme: string }> = ({ theme }) => (
  <svg className="tc-emblem" viewBox="0 0 160 32" {...S} aria-hidden="true">{EMBLEMS[theme] ?? EMBLEMS.classic}</svg>
);

const corner: Record<string, React.ReactNode> = {
  classic: (<>
    <path d="M2 2h22M2 2v22" /><path d="M7 7h8v8H7z" /><path d="M7 11h4M11 7v4" />
    <path d="M20 7c6 0 6 6 2 6M7 20c0 6 6 6 6 2" />
  </>),
  scifi: (<><path d="M2 20V2h18" /><path d="M7 7h8M7 7v8" strokeOpacity=".55" /><path d="M25 2v3M29 2v2" /></>),
  cyberpunk: (<><path d="M2 22V9l7-7h13" strokeWidth="2" /><path d="M2 27v3h3" strokeOpacity=".6" /></>),
};

export const ThemeFrame: React.FC<{ theme: string }> = ({ theme }) => (
  <>
    <span className="tc-rule" aria-hidden="true" />
    {corner[theme] && CORNERS.map((c) => (
      <svg key={c} className={`tc-corner ${c}`} viewBox="0 0 32 32" {...S} aria-hidden="true">{corner[theme]}</svg>
    ))}
    {(theme === 'medieval' || theme === 'western') && CORNERS.map((c) => <i key={c} className={`tc-rivet ${c}`} aria-hidden="true" />)}
  </>
);
