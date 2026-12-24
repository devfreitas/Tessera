import React from 'react';

/** Ornamentos de cada tema no cartão de campanha: emblema no topo e acabamento das bordas. */

const S = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const CORNERS = ['tl', 'tr', 'bl', 'br'] as const;

/** desenha o lado esquerdo e o espelho dele no direito */
const mirrored = (half: React.ReactNode) => <>{half}<g transform="matrix(-1 0 0 1 200 0)">{half}</g></>;
/** folha de louro apontando para `angle` graus */
const leaf = (x: number, y: number, angle: number) => <path key={`${x}-${angle}`} d="M0 0C2.5-3.4 7-3.4 10 0C7 3.4 2.5 3.4 0 0Z" transform={`translate(${x} ${y}) rotate(${angle})`} fill="currentColor" fillOpacity=".75" strokeWidth=".6" />;

const EMBLEMS: Record<string, React.ReactNode> = {
  // coroa de louros em volta de uma gema
  classic: (<>
    {mirrored(<>
      <path d="M90 33C72 33 54 28 40 17" />
      {[[82, 32, 215], [82, 32, 150], [70, 29, 232], [70, 29, 165], [58, 25, 245], [58, 25, 178], [48, 21, 252], [48, 21, 190]].map(([x, y, r]) => leaf(x, y, r))}
      {leaf(40, 17, 222)}
      <path d="M12 22h16" /><circle cx="32" cy="22" r="1.4" fill="currentColor" />
    </>)}
    <path d="M100 8l12 13-12 14-12-14z" />
    <path d="M100 14l6 7-6 8-6-8z" fill="currentColor" />
    <path d="M88 21h24M100 8v6M100 29v6" strokeWidth=".7" />
  </>),
  // escudo com cruz sobre duas espadas cruzadas
  medieval: (<>
    {mirrored(<>
      <path d="M62 4l5 1 45 27-2.500 3.500-46-26z" fill="currentColor" fillOpacity=".22" />
      <path d="M106 36l9-11M115 34l5 4" strokeWidth="2.2" />
      <path d="M8 20h38M20 25h20" /><path d="M50 20l4-3 4 3-4 3z" fill="currentColor" />
    </>)}
    <path d="M85 4h30v17c0 8-7 13-15 17-8-4-15-9-15-17z" style={{ fill: 'var(--t-panel)' }} strokeWidth="1.800" />
    <path d="M89 8h22v13c0 5.500-4.500 9.500-11 12.500-6.500-3-11-7-11-12.500z" strokeWidth=".8" />
    <path d="M97.500 8h5v9h8.500v5h-8.500v11.500h-5V22H89v-5h8.500z" fill="currentColor" strokeWidth=".5" />
  </>),
  // estrela de xerife entre cordas
  western: (<>
    {mirrored(<>
      <path d="M10 20q5-6 10 0t10 0t10 0t10 0t10 0t10 0t10 0" strokeWidth="2" />
      <path d="M10 20q5 6 10 0t10 0t10 0t10 0t10 0t10 0t10 0" strokeOpacity=".5" />
    </>)}
    <path d="M100 3l5 12.200 13.200 1-10 8.500 3.100 12.800-11.300-7-11.300 7 3.100-12.800-10-8.500 13.200-1z" fill="currentColor" fillOpacity=".25" strokeWidth="1.700" />
    {[[100, 3], [118.200, 16.200], [111.300, 37.500], [88.700, 37.500], [81.800, 16.200]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="2" fill="currentColor" />)}
    <circle cx="100" cy="22" r="6.500" /><circle cx="100" cy="22" r="2.400" fill="currentColor" />
  </>),
  // caveira rachada entre galhos com espinhos
  horror: (<>
    {mirrored(<>
      <path d="M82 22C70 22 68 9 54 10c-10 1-13 11-6 14s11-4 6-7-8 2-4 3M54 10C44 6 32 22 8 18" />
      <path d="M68 14l-1-7 5 5M44 11l-6-6-1 8M27 17l-4-7-2 9M37 15l2 7 3-7" strokeWidth=".9" />
    </>)}
    <path fill="currentColor" fillRule="evenodd" stroke="none" d="M100 2C89 2 83 9.500 83 18c0 5 2.500 8 5.500 9.500V33c0 2 1 3 3 3 .5 2.500 3.500 3 8.500 3s8-.5 8.500-3c2 0 3-1 3-3v-5.500c3-1.500 5.500-4.500 5.500-9.500C117 9.500 111 2 100 2zM87.500 16.500c3.500-1.500 9 .5 10 4 .3 4-3 6-6.500 5s-5-5-3.500-9zM112.500 16.500c-3.500-1.500-9 .5-10 4-.3 4 3 6 6.500 5s5-5 3.500-9zM100 24.500l-3 6c1.500 1 2 .5 3-.5 1 1 1.500 1.500 3 .5zM93.500 33h1.300v4.500h-1.300zM97.600 33h1.3v5h-1.3zM101.700 33h1.300v5h-1.3zM105.500 33h1.3v4.500h-1.3z" />
    <path d="M105 2.800l-3 6 3.500 3.500-2 4.500" style={{ stroke: 'var(--t-bg)' }} strokeWidth="1.100" />
  </>),
  // planeta com anel, estrelas e linhas de navegação
  scifi: (<>
    {mirrored(<>
      <path d="M8 20h34l5-5h18" /><path d="M20 25h26" strokeOpacity=".5" />
      <circle cx="68" cy="15" r="2.200" /><circle cx="14" cy="25" r="1.400" fill="currentColor" />
      <path d="M76 26v8M72 30h8" strokeWidth=".9" />
    </>)}
    <circle cx="100" cy="20" r="11" fill="currentColor" fillOpacity=".28" />
    <path d="M92 16c5 2 11 2 17 0M90 23c6 2 13 2 20 0" strokeWidth=".8" />
    <ellipse cx="100" cy="20" rx="23" ry="6" transform="rotate(-16 100 20)" strokeWidth="1.800" />
    <circle cx="121" cy="7" r="1.800" fill="currentColor" /><circle cx="80" cy="34" r="1.200" fill="currentColor" />
  </>),
  // implante ocular com trilhas de circuito
  cyberpunk: (<>
    {mirrored(<>
      <path d="M8 20h26l8-9h24l7 6h7" />
      <path d="M24 28h28l7-6h19" style={{ stroke: 'var(--t-acc2)' }} />
      <circle cx="8" cy="20" r="2" fill="currentColor" /><circle cx="24" cy="28" r="1.800" style={{ fill: 'var(--t-acc2)', stroke: 'none' }} />
      <path d="M46 6h12" strokeWidth="3" style={{ stroke: 'var(--t-acc2)' }} />
    </>)}
    <path d="M80 20l9-13h22l9 13-9 13H89z" fill="currentColor" fillOpacity=".12" strokeWidth="1.700" />
    <path d="M86 20q14-11 28 0-14 11-28 0z" />
    <circle cx="100" cy="20" r="4.200" fill="currentColor" /><path d="M100 7v4M100 29v4" />
  </>),
};

export const ThemeCrest: React.FC<{ theme: string }> = ({ theme }) => (
  <svg className="tc-emblem" viewBox="0 0 200 40" {...S} aria-hidden="true">{EMBLEMS[theme] ?? EMBLEMS.classic}</svg>
);

const corner: Record<string, React.ReactNode> = {
  // teia de aranha
  horror: (<><path d="M1 1h30M1 1v30M1 1l26 14M1 1l20 20M1 1l14 26" strokeWidth=".7" /><path d="M11 1q-1 3-1.200 4.600-2 0-2.700 2.700-1.600.6-1.500 2.800-2 0-4.600-.1M21 1q-2 6-2.500 9.300-4 .5-5.400 5.500-3.200 1-3 5.700-4 0-9.100-.5" strokeWidth=".7" /></>),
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
