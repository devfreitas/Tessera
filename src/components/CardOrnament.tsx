import React from 'react';

export type OrnamentStyle = 'none' | 'classic' | 'gothic';

/** Corner flourish (traço fino dourado, inspirado em capas de livro encadernadas). */
const Corner: React.FC<{ cls: string }> = ({ cls }) => (
  <svg className={`orn-corner ${cls}`} viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" aria-hidden="true">
    <path d="M3 3h30M3 3v30" />
    <path d="M10 10h12v12H10z" />
    <path d="M10 16h6M16 10v6" />
    <path d="M30 10c8 0 8 8 3 8M10 30c0 8 8 8 8 3" />
    <path d="M42 3c6 0 8 4 5 6M3 42c0 6 4 8 6 5" />
    <circle cx="36" cy="14" r="1.3" fill="currentColor" /><circle cx="14" cy="36" r="1.3" fill="currentColor" />
  </svg>
);

/** Ornamento de topo gótico: caveira ao centro, volutas e folhas dos lados. */
const Crest: React.FC = () => (
  <svg className="orn-crest" viewBox="0 0 300 56" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="150" cy="28" r="22" /><circle cx="150" cy="28" r="18.5" strokeDasharray="1 3.2" />
    <path d="M138 30c0-10 5-15 12-15s12 5 12 15c0 5-2 7-5 8v5h-14v-5c-3-1-5-3-5-8z" fill="currentColor" fillOpacity=".12" />
    <ellipse cx="144" cy="29" rx="3.4" ry="4" fill="currentColor" /><ellipse cx="156" cy="29" rx="3.4" ry="4" fill="currentColor" />
    <path d="M150 33l-2 4h4zM144 43v-4M148 43v-4M152 43v-4M156 43v-4" />
    <path d="M128 28c-10 0-14-10-26-10-8 0-12 6-8 10s10 2 10-3-8-7-14-2c-8 6-14 6-30 2" />
    <path d="M172 28c10 0 14-10 26-10 8 0 12 6 8 10s-10 2-10-3 8-7 14-2c8 6 14 6 30 2" />
    <path d="M104 18c-2-8 4-14 12-13-1 8-6 12-12 13zM196 18c2-8-4-14-12-13 1 8 6 12 12 13z" fill="currentColor" fillOpacity=".16" />
    <path d="M60 22c4-8 12-9 16-5-4 5-10 6-16 5zM240 22c-4-8-12-9-16-5 4 5 10 6 16 5z" fill="currentColor" fillOpacity=".16" />
    <path d="M24 30c6-4 12-4 16 0M276 30c-6-4-12-4-16 0" />
  </svg>
);

export const CardOrnament: React.FC<{ variant: OrnamentStyle }> = ({ variant }) => {
  if (variant === 'classic') return (<><span className="orn-rule" aria-hidden="true" /><Corner cls="tl" /><Corner cls="tr" /><Corner cls="bl" /><Corner cls="br" /></>);
  if (variant === 'gothic') return <Crest />;
  return null;
};
