import React from 'react';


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

const S = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

/** Medieval: escudo heráldico no topo, rebites de ferro nos cantos. */
const Heraldry: React.FC = () => (
  <>
    <svg className="orn-top" viewBox="0 0 120 44" {...S} aria-hidden="true">
      <path d="M2 22h38M80 22h38" /><path d="M40 22l4-4M80 22l-4-4" />
      <path d="M48 4h24v18c0 8-6 14-12 17-6-3-12-9-12-17z" fill="currentColor" fillOpacity=".14" />
      <path d="M60 8v28M51 17h18" />
    </svg>
    {['tl', 'tr', 'bl', 'br'].map((c) => <i key={c} className={`orn-rivet ${c}`} />)}
  </>
);

/** Cyberpunk: cantos chanfrados com colchetes neon. */
const NeonBrackets: React.FC = () => (
  <>
    {['tl', 'tr', 'bl', 'br'].map((c) => (
      <svg key={c} className={`orn-corner neon ${c}`} viewBox="0 0 40 40" {...S} strokeWidth={2} aria-hidden="true"><path d="M2 26V10l8-8h16" /><path d="M2 34v4h4" strokeOpacity=".6" /></svg>
    ))}
    <span className="orn-tag" aria-hidden="true">// DISCONNECTED \\</span>
  </>
);

/** Ficção científica: colchetes de HUD com marcas de escala. */
const Hud: React.FC = () => (
  <>
    {['tl', 'tr', 'bl', 'br'].map((c) => (
      <svg key={c} className={`orn-corner hud ${c}`} viewBox="0 0 44 44" {...S} aria-hidden="true"><path d="M2 28V2h26" /><path d="M8 8h10M8 8v10" strokeOpacity=".55" /><path d="M34 2v4M40 2v2" /></svg>
    ))}
    <span className="orn-dots" aria-hidden="true"><i /><i /><i /></span>
  </>
);

/** Faroeste: estrela de xerife no topo, borda de couro costurado. */
const SheriffStar: React.FC = () => (
  <>
    <svg className="orn-top" viewBox="0 0 120 44" {...S} aria-hidden="true">
      <path d="M2 22h40M78 22h40" strokeDasharray="3 4" />
      <path d="M60 4l4.2 10.6 11.4.6-8.8 7.2 3 11-9.8-6.2-9.8 6.2 3-11-8.8-7.2 11.4-.6z" fill="currentColor" fillOpacity=".18" />
      <circle cx="60" cy="4" r="1.6" fill="currentColor" /><circle cx="73" cy="14" r="1.6" fill="currentColor" /><circle cx="47" cy="14" r="1.6" fill="currentColor" />
    </svg>
    {['tl', 'tr', 'bl', 'br'].map((c) => <i key={c} className={`orn-rivet ${c}`} />)}
  </>
);

export const CardOrnament: React.FC<{ theme?: string }> = ({ theme }) => {
  switch (theme) {
    case 'medieval': return <><span className="orn-rule" aria-hidden="true" /><Heraldry /></>;
    case 'cyberpunk': return <NeonBrackets />;
    case 'horror': return <><span className="orn-rule" aria-hidden="true" /><Crest /></>;
    case 'scifi': return <Hud />;
    case 'western': return <><span className="orn-rule stitch" aria-hidden="true" /><SheriffStar /></>;
    default: return <><span className="orn-rule" aria-hidden="true" /><Corner cls="tl" /><Corner cls="tr" /><Corner cls="bl" /><Corner cls="br" /></>;
  }
};
